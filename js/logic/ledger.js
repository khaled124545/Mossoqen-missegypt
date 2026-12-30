// ---------- Ledger ----------
const Ledger = {
  _add(entries) {
    const sum = entries.reduce((a, e) => a + e.amount, 0);
    if (Math.abs(sum) > 0.01) throw new Error(`Ledger unbalanced: ${sum}`);
    entries.forEach(e => DB.ledger.push({ id: uuid(), timestamp: now(), ...e }));
  },
  sale({ orderId, amount, tax }) {
    const g = 'sale-' + orderId, net = round2(amount - tax);
    this._add([
      { transactionGroup: g, accountType: 'shop_revenue', amount: -net, entryType: 'sale', referenceType: 'order', referenceId: orderId, userId: null },
      { transactionGroup: g, accountType: 'tax_liability', amount: -tax, entryType: 'sale', referenceType: 'order', referenceId: orderId, userId: null },
      { transactionGroup: g, accountType: 'customer_refund', amount, entryType: 'sale', referenceType: 'order', referenceId: orderId, userId: null },
    ]);
  },
  commission({ orderItemId, deliveryId, amount, marketerId }) {
    const g = 'comm-' + deliveryId;
    this._add([
      { transactionGroup: g, accountType: 'marketer_wallet', amount, entryType: 'commission', referenceType: 'order_item', referenceId: orderItemId, userId: marketerId },
      { transactionGroup: g, accountType: 'shop_revenue', amount: -amount, entryType: 'commission', referenceType: 'order_item', referenceId: orderItemId, userId: null },
    ]);
  },
  refund({ orderId, returnId, amount, tax }) {
    const g = 'refund-' + returnId, net = round2(amount - tax);
    this._add([
      { transactionGroup: g, accountType: 'shop_revenue', amount: net, entryType: 'refund', referenceType: 'order', referenceId: orderId, userId: null },
      { transactionGroup: g, accountType: 'tax_liability', amount: tax, entryType: 'refund', referenceType: 'order', referenceId: orderId, userId: null },
      { transactionGroup: g, accountType: 'customer_refund', amount: -amount, entryType: 'refund', referenceType: 'order', referenceId: orderId, userId: null },
    ]);
  },
  commissionAdjust({ orderItemId, returnId, amount, marketerId }) {
    const g = 'cadj-' + returnId;
    this._add([
      { transactionGroup: g, accountType: 'marketer_wallet', amount: -amount, entryType: 'commission_adjustment', referenceType: 'order_item', referenceId: orderItemId, userId: marketerId },
      { transactionGroup: g, accountType: 'shop_revenue', amount, entryType: 'commission_adjustment', referenceType: 'order_item', referenceId: orderItemId, userId: null },
    ]);
  },
  payout({ marketerId, payoutId, amount }) {
    const g = 'payout-' + payoutId;
    this._add([
      { transactionGroup: g, accountType: 'marketer_wallet', amount: -amount, entryType: 'payout', referenceType: 'payout', referenceId: payoutId, userId: marketerId },
      { transactionGroup: g, accountType: 'shop_revenue', amount, entryType: 'payout', referenceType: 'payout', referenceId: payoutId, userId: null },
    ]);
  },
};
