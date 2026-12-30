/* ================================================================
   PART 3: MARKETER VIEWS
   ================================================================ */

function renderMarketerWallet(container) {
  container.innerHTML = '';
  const u = currentUser();
  const bal = Wallet.balances(u.id);

  const card = el('div', { class: 'wallet-card mb-2' });
  card.appendChild(el('div', { class: 'label' }, '💵 الرصيد المتاح (قابل للسحب)'));
  card.appendChild(el('div', { class: `value ${bal.available < 0 ? 'neg' : 'available'}` }, `${fmt(bal.available)} ج.م`));
  card.appendChild(el('div', { class: 'label' }, '⏳ الرصيد المعلق (فترة الاحتفاظ)'));
  card.appendChild(el('div', { class: 'value pending' }, `${fmt(bal.pending)} ج.م`));
  card.appendChild(el('div', { class: 'label' }, '💰 إجمالي العمولات المكتسبة'));
  card.appendChild(el('div', { class: 'value total' }, `${fmt(bal.total)} ج.م`));
  card.appendChild(el('button', {
    class: 'btn btn-gold mt-2', style: { width: '100%', padding: '12px', fontSize: '14px' },
    disabled: bal.available <= 0,
    onclick: () => openPayoutModal(),
  }, bal.available <= 0 ? '⛔ لا يوجد رصيد للسحب' : '💸 طلب صرف'));
  container.appendChild(card);

  if (bal.available < 0) {
    container.appendChild(el('div', { class: 'card', style: { borderRight: '4px solid var(--red)', background: '#FFF5F5' } },
      el('div', { class: 'text-danger', style: { fontWeight: 'bold' } }, '⚠️ تنبيه: رصيدك سالب'),
      el('div', { class: 'text-muted', style: { fontSize: '12px', marginTop: '4px' } },
        'حدث هذا بسبب إرجاع منتجات بعد صرف العمولة. لا يمكنك السحب حتى يُصفَّر الرصيد.')));
  }

  // Transactions
  const txCard = el('div', { class: 'card' });
  txCard.appendChild(el('h2', null, '📊 سجل المعاملات'));
  const allTx = [
    ...DB.commissions.filter(c => c.marketerId === u.id).map(c => ({ ...c, txType: 'commission', txDate: c.realizedAt || c.holdingUntil || now() })),
    ...DB.payoutRequests.filter(p => p.marketerId === u.id && p.status === 'completed').map(p => ({ ...p, txType: 'payout', txDate: p.reviewedAt || p.requestedAt })),
    ...DB.ledger.filter(l => l.userId === u.id && l.entryType === 'commission_adjustment').map(l => ({ ...l, txType: 'adjustment', txDate: l.timestamp })),
  ].sort((a, b) => new Date(b.txDate) - new Date(a.txDate));

  if (!allTx.length) {
    txCard.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '📊'), el('h3', null, 'لا توجد معاملات')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const table = el('table');
    table.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'التاريخ'), el('th', null, 'النوع'), el('th', null, 'المبلغ'), el('th', null, 'الحالة'))));
    const tbody = el('tbody');
    allTx.forEach(tx => {
      const typeLabel = { commission: '💰 عمولة', payout: '💸 صرف', adjustment: '↩️ تسوية' }[tx.txType];
      const amt = tx.txType === 'adjustment' ? tx.amount : (tx.txType === 'payout' ? -tx.amount : tx.amount);
      tbody.appendChild(el('tr', null,
        el('td', null, new Date(tx.txDate).toLocaleDateString('ar-EG')),
        el('td', null, typeLabel),
        el('td', { class: amt >= 0 ? 'text-success' : 'text-danger' }, `${amt >= 0 ? '+' : ''}${fmt(amt)}`),
        el('td', null, tx.txType === 'commission' ? badge(tx.status) : (tx.txType === 'payout' ? badge('completed') : el('span', { class: 'text-muted' }, '—')))
      ));
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    txCard.appendChild(wrap);
  }
  container.appendChild(txCard);

  // Payout requests
  const prCard = el('div', { class: 'card' });
  prCard.appendChild(el('h2', null, '📋 طلبات الصرف'));
  const prs = DB.payoutRequests.filter(p => p.marketerId === u.id).sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));
  if (!prs.length) {
    prCard.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '📋'), el('h3', null, 'لا توجد طلبات صرف')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null, el('th', null, 'التاريخ'), el('th', null, 'المبلغ'), el('th', null, 'الحالة'), el('th', null, 'ملاحظات'))));
    const tb = el('tbody');
    prs.forEach(p => tb.appendChild(el('tr', null,
      el('td', null, new Date(p.requestedAt).toLocaleDateString('ar-EG')),
      el('td', null, `${fmt(p.amount)}`),
      el('td', null, badge(p.status)),
      el('td', null, p.notes || '—')
    )));
    t.appendChild(tb);
    wrap.appendChild(t);
    prCard.appendChild(wrap);
  }
  container.appendChild(prCard);
}

function openPayoutModal() {
  const u = currentUser();
  const bal = Wallet.balances(u.id);
  const amtInp = el('input', { type: 'number', min: 1, max: bal.available, value: Math.max(0, bal.available) });
  openModal('💸 طلب صرف', body => {
    body.appendChild(el('div', { style: { padding: '10px', background: '#F8F9FB', borderRadius: '6px', marginBottom: '12px', fontSize: '13px' } },
      el('div', null, `💵 الرصيد المتاح: `, el('strong', { class: 'text-success' }, `${fmt(bal.available)} ج.م`))));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'المبلغ المطلوب'), amtInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-gold',
      onclick: () => {
        try {
          const amt = parseFloat(amtInp.value);
          requestPayout({ marketerId: u.id, amount: amt });
          saveDB(); closeModal(); renderApp();
          toast('تم إرسال طلب الصرف للأدمن', 'success');
        } catch (e) { toast(e.message, 'error'); }
      }
    }, 'إرسال الطلب'));
  });
}
