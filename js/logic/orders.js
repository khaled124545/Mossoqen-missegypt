// ---------- Orders ----------
function createOrder({ marketerId, customerId, addressId, paymentSchedule, shippingMethod, items, couponCode, notes }) {
  if (!items.length) throw new Error('السلة فارغة');
  let subtotal = 0;
  const orderItems = [];
  for (const it of items) {
    const variant = DB.variants.find(v => v.id === it.variantId);
    const product = DB.products.find(p => p.id === variant.productId);
    const unitPrice = product.basePrice + variant.priceModifier;
    const lineTotal = round2(unitPrice * it.qty);
    subtotal += lineTotal;
    const commPerUnit = Commission.calcPerUnit(product, variant, it.customCommission);
    orderItems.push({
      id: uuid(), variantId: it.variantId, quantity: it.qty,
      unitPrice, customCommission: it.customCommission ?? null,
      commissionPerUnit: commPerUnit, lineTotal,
      deliveredQuantity: 0, returnedQuantity: 0, cancelledQuantity: 0,
      status: 'pending',
    });
  }
  subtotal = round2(subtotal);

  let discountAmount = 0;
  if (couponCode && DB.coupons) {
    const coupon = DB.coupons.find(c => c.code === couponCode);
    if (coupon) {
      discountAmount = coupon.discountType === 'percentage'
        ? round2(subtotal * coupon.discountValue / 100)
        : round2(coupon.discountValue);
    }
  }

  const taxable = round2(subtotal - discountAmount);
  const taxAmount = round2(taxable * DB.settings.vatPercent / 100);
  const shippingCost = round2(DB.settings.fixedShippingRate || 30);
  const totalAmount = round2(taxable + taxAmount + shippingCost);

  const order = {
    id: uuid(), marketerId, customerId, addressId,
    status: 'pending', paymentStatus: 'unpaid',
    paymentSchedule, shippingMethod,
    subtotal, discountAmount, shippingCost, taxAmount, totalAmount,
    paidAmount: 0, notes: notes || '',
    createdAt: now(), confirmedAt: null,
    expiresAt: (() => {
      const d = new Date();
      d.setHours(d.getHours() + (paymentSchedule === 'upfront' ? 24 : 48));
      return d.toISOString();
    })(),
    lastPaymentAt: null, cancelledAt: null,
  };

  DB.orders.push(order);
  orderItems.forEach(oi => { oi.orderId = order.id; DB.orderItems.push(oi); });
  audit('CreateOrder', 'order', order.id, { total: totalAmount });
  return order;
}

function confirmOrder(orderId) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');
  if (order.status !== 'pending') throw new Error('الطلب ليس في حالة انتظار');
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);
  for (const oi of items) Inventory.reserve(oi.variantId, oi.quantity);
  order.status = 'confirmed';
  order.confirmedAt = now();
  DB.orderStatusHistory.push({ id: uuid(), orderId, previousStatus: 'pending', newStatus: 'confirmed', changedBy: STATE.userId, changedAt: now(), reason: '' });
  audit('ConfirmOrder', 'order', orderId);
}

function cancelOrder(orderId, reason) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) throw new Error('الطلب غير موجود');
  const prevStatus = order.status;
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);
  for (const oi of items) {
    const toRelease = oi.quantity - oi.deliveredQuantity - oi.cancelledQuantity;
    if (toRelease > 0 && prevStatus !== 'pending') {
      const v = DB.variants.find(v => v.id === oi.variantId);
      const rel = Math.min(v.reservedQuantity, toRelease);
      if (rel > 0) Inventory.release(oi.variantId, rel);
    }
    oi.cancelledQuantity += toRelease;
    if (oi.deliveredQuantity === 0) oi.status = 'cancelled';
  }
  order.status = 'cancelled';
  order.cancelledAt = now();
  DB.orderStatusHistory.push({ id: uuid(), orderId, previousStatus: prevStatus, newStatus: 'cancelled', changedBy: STATE.userId, changedAt: now(), reason: reason || 'إلغاء' });
  audit('CancelOrder', 'order', orderId);
}
