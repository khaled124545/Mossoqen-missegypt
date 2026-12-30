function confirmPayment({ paymentId }) {
  const p = DB.payments.find(x => x.id === paymentId);
  if (!p) throw new Error('دفعة غير موجودة');
  p.status = 'paid';
  const order = DB.orders.find(o => o.id === p.orderId);
  order.paidAmount = round2(order.paidAmount + p.amount);
  order.paymentStatus = order.paidAmount >= order.totalAmount - 0.01 ? 'paid' : 'partially_paid';
  order.lastPaymentAt = now();
  order.expiresAt = null;
  if (p.deliveryId) {
    DB.commissions.filter(c => c.deliveryId === p.deliveryId && c.status === 'pending').forEach(c => {
      c.status = 'realized';
      c.realizedAt = now();
    });
  }
  audit('ConfirmPayment', 'payment', paymentId);
}
