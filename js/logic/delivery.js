// ---------- Delivery Financials ----------
const DeliveryCalc = {
  calc({ order, deliverySubtotal, deliveryQty, totalOrderQty, shippingMethod, fixedRate }) {
    let discount = 0, tax = 0;
    if (order.paymentSchedule === 'per_delivery' && order.subtotal > 0) {
      discount = round2((deliverySubtotal / order.subtotal) * order.discountAmount);
      tax = round2((deliverySubtotal / order.subtotal) * order.taxAmount);
    }
    let shipping;
    if (shippingMethod === 'proportional') {
      shipping = totalOrderQty > 0 ? round2((order.shippingCost / totalOrderQty) * deliveryQty) : 0;
    } else if (shippingMethod === 'fixed') {
      shipping = round2(fixedRate ?? DB.settings.fixedShippingRate);
    } else {
      shipping = round2(order.shippingCost);
    }
    return { subtotal: round2(deliverySubtotal), discountAmount: discount, taxAmount: tax, shippingCost: shipping, totalAmount: round2(deliverySubtotal - discount + tax + shipping) };
  },
};

function processDelivery({ orderId, items: deliverItems, notes }) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');
  const orderItems = DB.orderItems.filter(oi => oi.orderId === orderId);
  const totalOrderQty = orderItems.reduce((s, oi) => s + oi.quantity, 0);

  for (const d of deliverItems) {
    const oi = orderItems.find(x => x.id === d.orderItemId);
    if (!oi) throw new Error('عنصر غير موجود');
    const remaining = oi.quantity - oi.deliveredQuantity;
    if (d.qty <= 0 || d.qty > remaining) throw new Error(`كمية غير صحيحة للصنف: ${d.qty}`);
    Inventory.deliver(oi.variantId, d.qty);
    oi.deliveredQuantity += d.qty;
    oi.status = oi.deliveredQuantity === oi.quantity ? 'delivered' : 'partially_delivered';

    const deliverySubtotal = round2(oi.unitPrice * d.qty);
    const fin = DeliveryCalc.calc({
      order, deliverySubtotal, deliveryQty: d.qty, totalOrderQty,
      shippingMethod: order.shippingMethod, fixedRate: DB.settings.fixedShippingRate,
    });
    const delivery = {
      id: uuid(), orderItemId: oi.id, quantity: d.qty,
      ...fin, deliveredAt: now(), deliveredBy: STATE.userId, notes: notes || '',
    };
    DB.deliveries.push(delivery);

    const commAmt = Commission.forDelivery(oi.commissionPerUnit, d.qty);
    const marketer = DB.users.find(u => u.id === order.marketerId);
    const holdingDays = marketer?.holdingPeriodDays ?? DB.settings.holdingPeriodDays;
    const comm = {
      id: uuid(), orderItemId: oi.id, deliveryId: delivery.id,
      marketerId: order.marketerId, amount: commAmt,
      status: order.paymentSchedule === 'upfront' ? 'realized' : 'pending',
      holdingUntil: Commission.holdingUntil(now(), holdingDays),
      realizedAt: order.paymentSchedule === 'upfront' ? now() : null,
      paidAt: null,
    };
    DB.commissions.push(comm);
    Ledger.commission({ orderItemId: oi.id, deliveryId: delivery.id, amount: commAmt, marketerId: order.marketerId });
  }
  recalcOrderStatus(orderId);
  audit('DeliverItems', 'order', orderId, { itemCount: deliverItems.length });
}

function recalcOrderStatus(orderId) {
  const order = DB.orders.find(o => o.id === orderId);
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);
  const prev = order.status;
  const allDelivered = items.every(oi => oi.deliveredQuantity === oi.quantity);
  const anyDelivered = items.some(oi => oi.deliveredQuantity > 0);
  const anyReturned = items.some(oi => oi.returnedQuantity > 0);
  const allReturned = items.every(oi => oi.returnedQuantity === oi.quantity);
  const allCancelled = items.every(oi => oi.status === 'cancelled');
  let ns = order.status;
  if (allCancelled) ns = 'cancelled';
  else if (allReturned && anyReturned) ns = 'fully_returned';
  else if (anyReturned) ns = 'partially_returned';
  else if (allDelivered) ns = 'delivered';
  else if (anyDelivered) ns = 'partially_delivered';
  if (ns !== prev) {
    order.status = ns;
    DB.orderStatusHistory.push({ id: uuid(), orderId, previousStatus: prev, newStatus: ns, changedBy: STATE.userId, changedAt: now(), reason: '' });
  }
}
