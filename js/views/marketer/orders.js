function renderMarketerOrders(container) {
  container.innerHTML = '';
  const myOrders = DB.orders.filter(o => o.marketerId === STATE.userId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (!myOrders.length) {
    container.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '📦'), el('h3', null, 'لا توجد طلبات')));
    return;
  }
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '📦 طلباتي'));
  const wrap = el('div', { class: 'table-wrap' });
  const t = el('table');
  t.appendChild(el('thead', null, el('tr', null,
    el('th', null, 'رقم'), el('th', null, 'العميل'), el('th', null, 'الحالة'),
    el('th', null, 'الإجمالي'), el('th', null, 'العمولة'), el('th', null, ''))));
  const tb = el('tbody');
  myOrders.forEach(o => {
    const cust = DB.marketerCustomers.find(c => c.id === o.customerId);
    const items = DB.orderItems.filter(oi => oi.orderId === o.id);
    const orderComm = DB.commissions.filter(c => items.some(i => i.id === c.orderItemId)).reduce((s, c) => s + c.amount, 0);
    tb.appendChild(el('tr', null,
      el('td', null, `#${o.id.slice(0, 6)}`),
      el('td', null, cust?.fullName || '—'),
      el('td', null, badge(o.status)),
      el('td', null, `${fmt(o.totalAmount)}`),
      el('td', { class: 'text-gold' }, `${fmt(orderComm)}`),
      el('td', null, el('button', { class: 'btn btn-primary btn-sm', onclick: () => openOrderDetailsModal(o.id, 'marketer') }, '👁️'))
    ));
  });
  t.appendChild(tb);
  wrap.appendChild(t);
  card.appendChild(wrap);
  container.appendChild(card);
}
