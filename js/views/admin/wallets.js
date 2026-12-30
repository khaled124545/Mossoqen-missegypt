function renderAdminWallets(container) {
  container.innerHTML = '';
  const marketers = DB.users.filter(u => u.role === 'marketer');
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '💰 محافظ المسوقين'));
  const wrap = el('div', { class: 'table-wrap' });
  const t = el('table');
  t.appendChild(el('thead', null, el('tr', null,
    el('th', null, 'المسوق'), el('th', null, 'المتاح'), el('th', null, 'المعلق'),
    el('th', null, 'الإجمالي'), el('th', null, 'الحالة'))));
  const tb = el('tbody');
  marketers.forEach(m => {
    const bal = Wallet.balances(m.id);
    tb.appendChild(el('tr', null,
      el('td', null, m.name),
      el('td', { class: bal.available < 0 ? 'text-danger' : 'text-success' }, `${fmt(bal.available)}`),
      el('td', { class: 'text-warning' }, `${fmt(bal.pending)}`),
      el('td', null, `${fmt(bal.total)}`),
      el('td', null, bal.available < 0 ? el('span', { class: 'badge b-cancelled' }, '⚠️ سالب') : el('span', { class: 'badge b-delivered' }, '✅ سليم'))
    ));
  });
  t.appendChild(tb);
  wrap.appendChild(t);
  card.appendChild(wrap);
  container.appendChild(card);

  // Payouts
  const prCard = el('div', { class: 'card' });
  prCard.appendChild(el('h2', null, '💸 طلبات الصرف'));
  const prs = DB.payoutRequests.sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));
  if (!prs.length) {
    prCard.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '💸'), el('h3', null, 'لا توجد طلبات صرف')));
  } else {
    const w2 = el('div', { class: 'table-wrap' });
    const pt = el('table');
    pt.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'التاريخ'), el('th', null, 'المسوق'), el('th', null, 'المبلغ'),
      el('th', null, 'الحالة'), el('th', null, ''))));
    const ptb = el('tbody');
    prs.forEach(p => {
      const m = DB.users.find(u => u.id === p.marketerId);
      ptb.appendChild(el('tr', null,
        el('td', null, new Date(p.requestedAt).toLocaleDateString('ar-EG')),
        el('td', null, m?.name || '—'),
        el('td', null, `${fmt(p.amount)}`),
        el('td', null, badge(p.status)),
        el('td', null, p.status === 'pending' ? el('div', { class: 'flex-gap' },
          el('button', {
            class: 'btn btn-success btn-sm',
            onclick: () => {
              try { approvePayout({ payoutId: p.id, adminNotes: '' }); saveDB(); renderApp(); toast('✅ تمت الموافقة', 'success'); }
              catch (e) { toast(e.message, 'error'); }
            }
          }, '✅'),
          el('button', {
            class: 'btn btn-danger btn-sm',
            onclick: () => {
              if (!confirm('رفض الطلب؟')) return;
              try { rejectPayout({ payoutId: p.id, adminNotes: '' }); saveDB(); renderApp(); toast('تم الرفض', 'success'); }
              catch (e) { toast(e.message, 'error'); }
            }
          }, '❌')
        ) : el('span', { class: 'text-muted' }, '—'))
      ));
    });
    pt.appendChild(ptb);
    w2.appendChild(pt);
    prCard.appendChild(w2);
  }
  container.appendChild(prCard);
}
