// ---------- Wallet ----------
const Wallet = {
  balances(marketerId) {
    const comms = DB.commissions.filter(c => c.marketerId === marketerId);
    const payouts = DB.payoutRequests.filter(p => p.marketerId === marketerId);
    const adjs = DB.ledger.filter(l => l.userId === marketerId && l.entryType === 'commission_adjustment');
    let available = 0, pending = 0, total = 0;
    for (const c of comms) {
      total += c.amount;
      if (c.status === 'paid') continue;
      if (c.status === 'pending') { pending += c.amount; continue; }
      if (c.status === 'realized') {
        if (Commission.isWithdrawable(c)) available += c.amount;
        else pending += c.amount;
      }
    }
    for (const p of payouts) {
      if (['completed', 'approved', 'pending'].includes(p.status)) available -= p.amount;
    }
    for (const a of adjs) available += a.amount;
    return { available: round2(available), pending: round2(pending), total: round2(total) };
  },
  canWithdraw(balances, amount) {
    if (balances.available < 0) return { ok: false, reason: 'الرصيد سالب - لا يمكن السحب' };
    if (amount <= 0) return { ok: false, reason: 'مبلغ غير صحيح' };
    if (balances.available < amount) return { ok: false, reason: `المتاح ${fmt(balances.available)} فقط` };
    return { ok: true };
  },
};

function requestPayout({ marketerId, amount }) {
  const balances = Wallet.balances(marketerId);
  const check = Wallet.canWithdraw(balances, amount);
  if (!check.ok) throw new Error(check.reason);
  const pr = {
    id: uuid(), marketerId, amount: round2(amount),
    status: 'pending', requestedAt: now(),
    reviewedBy: null, reviewedAt: null, ledgerEntryId: null, notes: '',
  };
  DB.payoutRequests.push(pr);
  audit('RequestPayout', 'payout', pr.id, { amount });
  return pr;
}

function approvePayout({ payoutId, adminNotes }) {
  const p = DB.payoutRequests.find(x => x.id === payoutId);
  if (!p) throw new Error('طلب غير موجود');
  if (p.status !== 'pending') throw new Error('تم معالجته');
  p.status = 'completed';
  p.reviewedBy = STATE.userId;
  p.reviewedAt = now();
  p.notes = adminNotes || '';
  Ledger.payout({ marketerId: p.marketerId, payoutId: p.id, amount: p.amount });
  audit('ApprovePayout', 'payout', p.id, { amount: p.amount });
}

function rejectPayout({ payoutId, adminNotes }) {
  const p = DB.payoutRequests.find(x => x.id === payoutId);
  if (!p) throw new Error('طلب غير موجود');
  p.status = 'rejected';
  p.reviewedBy = STATE.userId;
  p.reviewedAt = now();
  p.notes = adminNotes || '';
  audit('RejectPayout', 'payout', p.id);
}
