function renderAdminAlerts(container) {
  container.innerHTML = '';
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '🔔 تنبيهات المخزون'));
  const alerts = DB.stockAlerts.sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt));
  if (!alerts.length) {
    card.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '🔔'), el('h3', null, 'لا توجد تنبيهات')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'التاريخ'), el('th', null, 'المنتج'), el('th', null, 'النوع'),
      el('th', null, 'المخزون'), el('th', null, 'الحالة'), el('th', null, ''))));
    const tb = el('tbody');
    alerts.forEach(a => {
      const v = DB.variants.find(x => x.id === a.variantId);
      const p = DB.products.find(x => x.id === v?.productId);
      tb.appendChild(el('tr', null,
        el('td', null, new Date(a.sentAt).toLocaleDateString('ar-EG')),
        el('td', null, p ? `${p.name}` : '—'),
        el('td', null, a.alertType === 'out_of_stock' ? '⚠️ نفذ' : '⚡ منخفض'),
        el('td', null, String(a.stockQuantity)),
        el('td', null, a.isActive ? el('span', { class: 'badge b-pending' }, 'نشط') : el('span', { class: 'badge b-delivered' }, 'غير نشط')),
        el('td', null, a.isActive && !a.acknowledgedAt ? el('button', {
          class: 'btn btn-warning btn-sm',
          onclick: () => {
            try { acknowledgeAlert(a.id); saveDB(); renderApp(); toast('تم الإقرار', 'success'); }
            catch (e) { toast(e.message, 'error'); }
          }
        }, 'إقرار') : (a.acknowledgedAt ? '✅' : '—'))
      ));
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    card.appendChild(wrap);
  }
  container.appendChild(card);
}
