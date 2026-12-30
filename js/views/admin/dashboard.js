/* ================================================================
   ADMIN VIEWS
   ================================================================ */

function renderAdminDashboard(container) {
  container.innerHTML = '';
  const pending = DB.orders.filter(o => o.status === 'pending').length;
  const confirmed = DB.orders.filter(o => o.status === 'confirmed').length;
  const delivered = DB.orders.filter(o => o.status === 'delivered').length;
  const totalRevenue = DB.orders.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.totalAmount, 0);
  const activeAlerts = DB.stockAlerts.filter(a => a.isActive).length;
  const pendingReturns = DB.returns.filter(r => r.status === 'requested').length;
  const pendingPayouts = DB.payoutRequests.filter(p => p.status === 'pending').length;

  container.appendChild(el('div', { class: 'kpi-grid' },
    kpiCard('طلبات جديدة', pending, 'amber'),
    kpiCard('مؤكدة', confirmed),
    kpiCard('تم تسليمها', delivered, 'green'),
    kpiCard('الإيرادات', `${fmt(totalRevenue)}`, 'green'),
    kpiCard('إرجاعات معلقة', pendingReturns, 'red'),
    kpiCard('صرف معلق', pendingPayouts, 'amber'),
    kpiCard('تنبيهات مخزون', activeAlerts, 'amber'),
  ));

  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '⚡ طلبات بحاجة إلى مراجعة'));
  const toReview = DB.orders.filter(o => ['pending', 'confirmed'].includes(o.status));
  if (!toReview.length) {
    card.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '✨'), el('h3', null, 'كل شيء تحت السيطرة')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'الطلب'), el('th', null, 'المسوق'), el('th', null, 'الحالة'),
      el('th', null, 'الإجمالي'), el('th', null, 'ينتهي في'), el('th', null, ''))));
    const tb = el('tbody');
    toReview.slice(0, 10).forEach(o => {
      const m = DB.users.find(u => u.id === o.marketerId);
      const exp = o.expiresAt ? new Date(o.expiresAt) : null;
      const minsLeft = exp ? Math.round((exp - new Date()) / 60000) : null;
      let expText = '—';
      let expClass = '';
      if (exp && o.paymentStatus !== 'paid') {
        if (minsLeft < 0) { expText = '⚠️ منتهي'; expClass = 'text-danger'; }
        else if (minsLeft < 60) { expText = `${minsLeft} د`; expClass = 'text-danger'; }
        else { expText = `${Math.round(minsLeft / 60)} س`; expClass = 'text-warning'; }
      }
      tb.appendChild(el('tr', null,
        el('td', null, `#${o.id.slice(0, 6)}`),
        el('td', null, m?.name || '—'),
        el('td', null, badge(o.status)),
        el('td', null, `${fmt(o.totalAmount)}`),
        el('td', { class: expClass }, expText),
        el('td', null, el('button', { class: 'btn btn-primary btn-sm', onclick: () => openOrderDetailsModal(o.id, 'admin') }, 'مراجعة'))
      ));
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    card.appendChild(wrap);
  }
  container.appendChild(card);
}
