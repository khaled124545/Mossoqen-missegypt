function renderAdminAudit(container) {
  container.innerHTML = '';
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '📜 سجل التدقيق'));
  const logs = [...DB.auditLogs].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 200);
  if (!logs.length) {
    card.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '📜'), el('h3', null, 'لا توجد سجلات')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'التاريخ'), el('th', null, 'المستخدم'), el('th', null, 'الإجراء'),
      el('th', null, 'الكيان'), el('th', null, 'ID'))));
    const tb = el('tbody');
    logs.forEach(l => {
      const u = DB.users.find(x => x.id === l.userId);
      tb.appendChild(el('tr', null,
        el('td', { style: { fontSize: '10px' } }, new Date(l.timestamp).toLocaleString('ar-EG')),
        el('td', null, u?.name || '—'),
        el('td', null, l.action),
        el('td', null, l.entityType),
        el('td', { style: { fontSize: '10px' } }, l.entityId?.slice(0, 8) || '—')
      ));
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    card.appendChild(wrap);
  }
  container.appendChild(card);
}

function renderAdminLedger(container) {
  container.innerHTML = '';
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '📊 دفتر الأستاذ (Ledger)'));
  const groups = {};
  DB.ledger.forEach(e => {
    if (!groups[e.transactionGroup]) groups[e.transactionGroup] = [];
    groups[e.transactionGroup].push(e);
  });
  const groupKeys = Object.keys(groups).sort((a, b) => {
    const da = Math.max(...groups[a].map(e => new Date(e.timestamp).getTime()));
    const db = Math.max(...groups[b].map(e => new Date(e.timestamp).getTime()));
    return db - da;
  }).slice(0, 100);

  if (!groupKeys.length) {
    card.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '📊'), el('h3', null, 'لا توجد قيود')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'المجموعة'), el('th', null, 'النوع'), el('th', null, 'الحساب'),
      el('th', null, 'المبلغ'), el('th', null, 'التوازن'))));
    const tb = el('tbody');
    groupKeys.forEach(g => {
      const entries = groups[g];
      const sum = entries.reduce((s, e) => s + e.amount, 0);
      const balanced = Math.abs(sum) < 0.01;
      entries.forEach((e, idx) => {
        tb.appendChild(el('tr', null,
          el('td', { style: { fontSize: '10px' } }, idx === 0 ? g.slice(0, 14) + '…' : ''),
          el('td', null, idx === 0 ? e.entryType : ''),
          el('td', null, e.accountType),
          el('td', { class: e.amount >= 0 ? 'text-success' : 'text-danger' }, fmt(e.amount)),
          el('td', null, idx === 0 ? (balanced ? el('span', { class: 'badge b-delivered' }, '✅') : el('span', { class: 'badge b-cancelled' }, `⚠️ ${fmt(sum)}`)) : '')
        ));
      });
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    card.appendChild(wrap);
  }
  container.appendChild(card);
}
