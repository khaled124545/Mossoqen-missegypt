// ============ RETURN REQUESTS (Marketer) ============
function requestReturn({ orderItemId, quantity, reason }) {
  const oi = DB.orderItems.find(x => x.id === orderItemId);
  if (!oi) throw new Error('العنصر غير موجود');
  const order = DB.orders.find(o => o.id === oi.orderId);
  if (!order) throw new Error('الطلب غير موجود');
  if (order.marketerId !== STATE.userId) throw new Error('غير مصرح');
  const maxReturn = oi.deliveredQuantity - oi.returnedQuantity;
  if (quantity <= 0 || quantity > maxReturn) throw new Error(`الحد الأقصى للإرجاع ${maxReturn}`);
  if (!reason || !reason.trim()) throw new Error('السبب مطلوب');

  const ret = {
    id: uuid(), orderItemId, quantity, reason: reason.trim(),
    restoreStock: true, status: 'requested',
    adminNotes: '', createdAt: now(), processedAt: null,
  };
  DB.returns.push(ret);
  audit('RequestReturn', 'return', ret.id, { orderItemId, quantity });
  return ret;
}

function approveReturn({ returnId, restoreStock, adminNotes }) {
  const ret = DB.returns.find(r => r.id === returnId);
  if (!ret) throw new Error('طلب الإرجاع غير موجود');
  if (ret.status !== 'requested') throw new Error('تم معالجة الطلب مسبقاً');
  const oi = DB.orderItems.find(x => x.id === ret.orderItemId);
  const order = DB.orders.find(o => o.id === oi.orderId);

  const maxReturn = oi.deliveredQuantity - oi.returnedQuantity;
  if (ret.quantity > maxReturn) throw new Error(`لا يمكن إرجاع أكثر من ${maxReturn}`);

  Inventory.restore(oi.variantId, ret.quantity, restoreStock);
  oi.returnedQuantity += ret.quantity;
  oi.status = oi.returnedQuantity === oi.quantity ? 'fully_returned' : 'partially_returned';

  // Refund financials (proportional)
  const refundSubtotal = round2(oi.unitPrice * ret.quantity);
  const refundTax = order.subtotal > 0 ? round2((refundSubtotal / order.subtotal) * order.taxAmount) : 0;
  const refundTotal = round2(refundSubtotal + refundTax);
  Ledger.refund({ orderId: order.id, returnId: ret.id, amount: refundTotal, tax: refundTax });

  // Commission clawback (only for delivered quantity)
  const clawback = Commission.forDelivery(oi.commissionPerUnit, ret.quantity);
  if (clawback > 0) {
    Ledger.commissionAdjust({ orderItemId: oi.id, returnId: ret.id, amount: clawback, marketerId: order.marketerId });
  }

  ret.status = 'approved';
  ret.restoreStock = restoreStock;
  ret.adminNotes = adminNotes || '';
  ret.processedAt = now();
  recalcOrderStatus(order.id);
  audit('ApproveReturn', 'return', ret.id, { restoreStock, quantity: ret.quantity });
}

function rejectReturn({ returnId, adminNotes }) {
  const ret = DB.returns.find(r => r.id === returnId);
  if (!ret) throw new Error('طلب الإرجاع غير موجود');
  ret.status = 'rejected';
  ret.adminNotes = adminNotes || '';
  ret.processedAt = now();
  audit('RejectReturn', 'return', ret.id);
}
