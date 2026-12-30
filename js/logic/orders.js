/* ================================================================
   Mossoqen - Miss Egypt
   File: js/logic/orders.js
   الوصف: إدارة الطلبات (إنشاء - تأكيد - إلغاء)
   مع الخصم المؤقت عند الإنشاء والنهائي عند التأكيد
   ================================================================ */

// ─── إنشاء طلب جديد ───
function createOrder({ marketerId, customerId, addressId, paymentSchedule, shippingMethod, items, couponCode, notes }) {
  if (!items || !items.length) throw new Error('السلة فارغة');

  // 1. التحقق من توفر المخزون
  for (const it of items) {
    const v = DB.variants.find(x => x.id === it.variantId);
    if (!v) throw new Error('الصنف غير موجود');

    // حساب المتاح مع استبعاد حجز السلة الخاص بهذا المسوق
    const otherCartReserved = (DB.cartReservations || [])
      .filter(r => r.variantId === it.variantId && r.marketerId !== marketerId && r.expiresAt > now())
      .reduce((sum, r) => sum + r.qty, 0);

    const avail = (v.stockQuantity || 0)
      - (v.reservedQuantity || 0)
      - (v.tempDeduction || 0)
      - otherCartReserved;

    if (avail < it.qty) {
      const variantName = v.variantName || 'صنف';
      throw new Error(`الكمية المتاحة من "${variantName}" هي ${avail} فقط. يرجى تعديل السلة.`);
    }
  }

  // 2. بناء عناصر الطلب
  let subtotal = 0;
  const orderItems = [];
  const marketer = DB.users.find(u => u.id === marketerId);

  for (const it of items) {
    const variant = DB.variants.find(v => v.id === it.variantId);
    const product = DB.products.find(p => p.id === variant.productId);
    if (!variant || !product) throw new Error('خطأ في بيانات الصنف');

    // إلغاء حجز السلة وتطبيق الخصم المؤقت
    Inventory.releaseCart(marketerId, it.variantId, it.qty);
    Inventory.tempDeduct(it.variantId, it.qty);

    const unitPrice = (product.basePrice || 0) + (variant.priceModifier || 0);
    const lineTotal = round2(unitPrice * it.qty);
    subtotal += lineTotal;

    // حساب العمولة الأساسية (قطعة واحدة كمرجع)
    const baselineComm = Commission.calcPerUnit(marketer, variant, product, 1, it.customCommission);

    orderItems.push({
      id: uuid(),
      variantId: it.variantId,
      quantity: it.qty,
      unitPrice,
      customCommission: it.customCommission ?? null,
      commissionPerUnit: baselineComm,
      lineTotal,
      deliveredQuantity: 0,
      returnedQuantity: 0,
      cancelledQuantity: 0,
      status: 'pending',
    });
  }

  subtotal = round2(subtotal);

  // 3. حساب الخصم (كوبون)
  let discountAmount = 0;
  if (couponCode && DB.coupons) {
    const coupon = DB.coupons.find(c => c.code === couponCode && c.isActive);
    if (coupon) {
      discountAmount = coupon.discountType === 'percentage'
        ? round2(subtotal * coupon.discountValue / 100)
        : round2(Math.min(coupon.discountValue, subtotal));
    }
  }

  // 4. حساب الضريبة والشحن والإجمالي
  const taxable = round2(subtotal - discountAmount);
  const taxAmount = round2(taxable * (DB.settings.vatPercent || 0) / 100);
  const shippingCost = round2(DB.settings.fixedShippingRate || 30);
  const totalAmount = round2(taxable + taxAmount + shippingCost);

  // 5. إنشاء الطلب
  const order = {
    id: uuid(),
    marketerId,
    customerId,
    addressId,
    status: 'pending',
    paymentStatus: 'unpaid',
    paymentSchedule: paymentSchedule || 'cod',
    shippingMethod: shippingMethod || 'standard',
    subtotal,
    discountAmount,
    shippingCost,
    taxAmount,
    totalAmount,
    paidAmount: 0,
    notes: notes || '',
    createdAt: now(),
    confirmedAt: null,
    cancelledAt: null,
    lastPaymentAt: null,
    expiresAt: (() => {
      const d = new Date();
      d.setHours(d.getHours() + (paymentSchedule === 'upfront' ? 24 : 48));
      return d.toISOString();
    })(),
  };

  DB.orders.push(order);

  // 6. حفظ عناصر الطلب
  orderItems.forEach(oi => {
    oi.orderId = order.id;
    DB.orderItems.push(oi);
  });

  audit('CreateOrder', 'order', order.id, { total: totalAmount, items: items.length });
  return order;
}

// ─── تأكيد الطلب (بواسطة الأدمن) ───
function confirmOrder(orderId) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');
  if (order.status !== 'pending') throw new Error('الطلب ليس في حالة انتظار');

  const items = DB.orderItems.filter(oi => oi.orderId === orderId);

  for (const oi of items) {
    // تحويل الخصم المؤقت إلى خصم نهائي + حجز للتسليم
    Inventory.finalizeDeduction(oi.variantId, oi.quantity);
    oi.status = 'confirmed';
  }

  order.status = 'confirmed';
  order.confirmedAt = now();

  if (!DB.orderStatusHistory) DB.orderStatusHistory = [];
  DB.orderStatusHistory.push({
    id: uuid(),
    orderId,
    previousStatus: 'pending',
    newStatus: 'confirmed',
    changedBy: STATE.userId,
    changedAt: now(),
    reason: '',
  });

  audit('ConfirmOrder', 'order', orderId);
  return order;
}

// ─── إلغاء الطلب ───
function cancelOrder(orderId, reason) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');
  if (order.status === 'cancelled') throw new Error('الطلب ملغي بالفعل');

  const prevStatus = order.status;
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);

  for (const oi of items) {
    const toRelease = oi.quantity - oi.deliveredQuantity - oi.cancelledQuantity;
    if (toRelease > 0) {
      if (prevStatus === 'pending') {
        // إلغاء الخصم المؤقت (الطلب لم يُؤكد بعد)
        Inventory.releaseTempDeduction(oi.variantId, toRelease);
      } else {
        // إلغاء الحجز (الطلب مؤكد)
        Inventory.release(oi.variantId, toRelease);
      }
    }
    oi.cancelledQuantity += toRelease;
    if (oi.deliveredQuantity === 0) oi.status = 'cancelled';
  }

  order.status = 'cancelled';
  order.cancelledAt = now();

  if (!DB.orderStatusHistory) DB.orderStatusHistory = [];
  DB.orderStatusHistory.push({
    id: uuid(),
    orderId,
    previousStatus: prevStatus,
    newStatus: 'cancelled',
    changedBy: STATE.userId,
    changedAt: now(),
    reason: reason || 'إلغاء',
  });

  audit('CancelOrder', 'order', orderId);
  return order;
}

// ─── إعادة حساب حالة الطلب ───
function recalcOrderStatus(orderId) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) return;
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);

  const allDelivered = items.every(oi => oi.deliveredQuantity >= oi.quantity);
  const allCancelled = items.every(oi => oi.cancelledQuantity >= oi.quantity);
  const someDelivered = items.some(oi => oi.deliveredQuantity > 0);

  if (allDelivered) order.status = 'delivered';
  else if (allCancelled) order.status = 'cancelled';
  else if (someDelivered) order.status = 'partially_delivered';
}

// ─── الحصول على تفاصيل الطلب ───
function getOrderDetails(orderId) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) return null;
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);
  const deliveries = DB.deliveries.filter(d => items.some(oi => oi.id === d.orderItemId));
  const commissions = DB.commissions.filter(c => items.some(oi => oi.id === c.orderItemId));
  return { order, items, deliveries, commissions };
}
