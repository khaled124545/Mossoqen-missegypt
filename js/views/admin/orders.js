function renderAdminOrders(container) {
  container.innerHTML = '';
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '📦 كل الطلبات'));

  const filterSel = el('select', { style: { padding: '8px', marginBottom: '10px', border: '1px solid var(--border)', borderRadius: '6px', width: '100%', maxWidth: '250px', minHeight: '40px' } },
    el('option', { value: '' }, 'كل الحالات'),
    ...['pending', 'confirmed', 'partially_delivered', 'delivered', 'partially_returned', 'fully_returned', 'cancelled'].map(s =>
      el('option', { value: s }, ({ pending: 'قيد الانتظار', confirmed: 'مؤكد', partially_delivered: 'تسليم جزئي', delivered: 'تم التسليم', partially_returned: 'إرجاع جزئي', fully_returned: 'إرجاع كامل', cancelled: 'ملغي' }[s]))
    )
  );
  card.appendChild(filterSel);

  const tableWrap = el('div', { class: 'table-wrap' });
  card.appendChild(tableWrap);

  function renderTable() {
    tableWrap.innerHTML = '';
    const f = filterSel.value;
    const list = DB.orders.filter(o => !f || o.status === f).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!list.length) {
      tableWrap.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '📦'), el('h3', null, 'لا توجد طلبات')));
      return;
    }
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'الطلب'), el('th', null, 'المسوق'), el('th', null, 'العميل'),
      el('th', null, 'الحالة'), el('th', null, 'الدفع'), el('th', null, 'الإجمالي'), el('th', null, ''))));
    const tb = el('tbody');
    list.forEach(o => {
      const m = DB.users.find(u => u.id === o.marketerId);
      const c = DB.marketerCustomers.find(c => c.id === o.customerId);
      tb.appendChild(el('tr', null,
        el('td', null, `#${o.id.slice(0, 6)}`),
        el('td', null, m?.name || '—'),
        el('td', null, c?.fullName || '—'),
        el('td', null, badge(o.status)),
        el('td', null, badge(o.paymentStatus)),
        el('td', null, `${fmt(o.totalAmount)}`),
        el('td', null, el('button', { class: 'btn btn-primary btn-sm', onclick: () => openOrderDetailsModal(o.id, 'admin') }, '👁️'))
      ));
    });
    t.appendChild(tb);
    tableWrap.appendChild(t);
  }
  filterSel.onchange = renderTable;
  renderTable();
  container.appendChild(card);
}
