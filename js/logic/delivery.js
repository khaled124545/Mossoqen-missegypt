/* ================================================================
   Mossoqen - Miss Egypt
   File: js/logic/delivery.js
   الوصف: معالجة التسليم (كامل أو جزئي) مع حساب العمولة
   على القطع المُسلّمة فعلياً فقط
   ================================================================ */

// ─── حسابات الشحن ───
const DeliveryCalc = {
  calc({ order, deliverySubtotal, deliveryQty, totalOrderQty, shippingMethod, fixedRate }) {
    let shippingCost = 0;
    if (shippingMethod === 'free') {
      shippingCost = 0;
    } else if (shippingMethod === 'fixed') {
      // نسبة من الشحن الثابت حسب كمية التسليم من إجمالي الطلب
      shippingCost = round2((fixedRate || 30) * (deliveryQty / totalOrderQty));
    } else {
      shippingCost = round2((fixedRate || 30) * (deliveryQty / totalOrderQty));
    }

    const deliveryTotal = round2(deliverySubtotal + shippingCost);
    return { deliverySubtotal, shippingCost, deliveryTotal };
  },
};

// ─── معالجة التسليم ───
function processDelivery({ orderId, items: deliverItems, notes }) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');
  if (order.status === 'cancelled') throw new Error('لا يمكن تسليم طلب ملغي');

  const orderItems = DB.orderItems.filter(oi => oi.orderId === orderId);
  const totalOrderQty = orderItems.reduce((s, oi) => s + oi.quantity, 0);

  if (!DB.deliveries) DB.deliveries = [];
  if (!DB.commissions) DB.commissions = [];

  for (const d of deliverItems) {
    const oi = orderItems.find(x => x.id === d.orderItemId);
    if (!oi) throw new Error('عنصر غير موجود في الطلب');

    const remaining = oi.quantity - oi.deliveredQuantity - oi.cancelledQuantity;
    if (d.qty <= 0 || d.qty > remaining) {
      throw new Error(`كمية التسليم غير صحيحة (المتبقي: ${remaining})`);
    }

    // خصم من المحجوز
    Inventory.deliver(oi.variantId, d.qty);

    // تحديث حالة العنصر
    oi.deliveredQuantity += d.qty;
    oi.status = oi.deliveredQuantity === oi.quantity ? 'delivered' : 'partially_delivered';

    // حساب الشحن لهذه الشحنة
    const deliverySubtotal = round2(oi.unitPrice * d.qty);
    const fin = DeliveryCalc.calc({
      order,
      deliverySubtotal,
      deliveryQty: d.qty,
      totalOrderQty,
      shippingMethod: order.shippingMethod,
      fixedRate: DB.settings.fixedShippingRate,
    });

    const delivery = {
      id: uuid(),
      orderItemId: oi.id,
      orderId: order.id,
      quantity: d.qty,
      ...fin,
      deliveredAt: now(),
      deliveredBy: STATE.userId,
      notes: notes || '',
    };
    DB.deliveries.push(delivery);

    // ─── حساب العمولة على القطع المُسلّمة فعلياً ───
    const marketer = DB.users.find(u => u.id === order.marketerId);
    const variant = DB.variants.find(v => v.id === oi.variantId);
    const product = DB.products.find(p => p.id === variant.productId);

    // الشريحة تُحسب بناءً على d.qty (القطع المُسلّمة في هذه الشحنة فقط)
    const rate = Commission.calcPerUnit(marketer, variant, product, d.qty, oi.customCommission);
    const commAmt = Commission.forDelivery(rate, d.qty);

    // فترة الحجز
    const holdingDays = (marketer && marketer.holdingPeriodDays)
      ? marketer.holdingPeriodDays
      : (DB.settings.holdingPeriodDays || 0);

    const comm = {
      id: uuid(),
      orderItemId: oi.id,
      orderId: order.id,
      deliveryId: delivery.id,
      marketerId: order.marketerId,
      amount: commAmt,
      ratePerUnit: rate,
      deliveredQty: d.qty,
      status: order.paymentSchedule === 'upfront' ? 'realized' : 'pending',
      holdingUntil: Commission.holdingUntil(now(), holdingDays),
      realizedAt: order.paymentSchedule === 'upfront' ? now() : null,
      paidAt: null,
    };
    DB.commissions.push(comm);

    // تسجيل في الدفتر
    if (typeof Ledger !== 'undefined' && Ledger.commission) {
      Ledger.commission({
        orderItemId: oi.id,
        deliveryId: delivery.id,
        amount: commAmt,
        marketerId: order.marketerId,
      });
    }
  }

  // إعادة حساب حالة الطلب
  recalcOrderStatus(orderId);

  audit('DeliverItems', 'order', orderId, { itemCount: deliverItems.length });
  return { success: true };
}

// ─── معالجة الإرجاع ───
function processReturn({ orderId, orderItemId, qty, reason, restoreStock }) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');

  const oi = DB.orderItems.find(x => x.id === orderItemId);
  if (!oi) throw new Error('العنصر غير موجود');

  if (qty <= 0 || qty > oi.deliveredQuantity) {
    throw new Error(`كمية الإرجاع غير صحيحة (المُسلّم: ${oi.deliveredQuantity})`);
  }

  // إرجاع للمخزون
  Inventory.restore(oi.variantId, qty, restoreStock);

  // تحديث العنصر
  oi.deliveredQuantity -= qty;
  oi.returnedQuantity += qty;
  oi.status = oi.deliveredQuantity === 0 ? 'returned' : 'partially_delivered';

  // خصم العمولة المرتبطة
  const relatedCommissions = DB.commissions.filter(c => c.orderItemId === orderItemId);
  let remainingReturn = qty;
  for (const comm of relatedCommissions) {
    if (remainingReturn <= 0) break;
    const returnAmt = round2(comm.ratePerUnit * Math.min(remainingReturn, comm.deliveredQty));
    comm.amount = round2(comm.amount - returnAmt);
    remainingReturn -= Math.min(remainingReturn, comm.deliveredQty);
  }

  if (!DB.returns) DB.returns = [];
  DB.returns.push({
    id: uuid(),
    orderId,
    orderItemId,
    quantity: qty,
    reason: reason || '',
    restoreStock: !!restoreStock,
    returnedAt: now(),
    returnedBy: STATE.userId,
  });

  recalcOrderStatus(orderId);
  audit('ReturnItems', 'order', orderId, { qty, reason });
  return { success: true };
}
