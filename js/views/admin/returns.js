function renderAdminReturns(container) {
  container.innerHTML = '';
  const list = DB.returns.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '↩️ طلبات الإرجاع'));
  if (!list.length) {
    card.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '↩️'), el('h3', null, 'لا توجد طلبات إرجاع')));
  } else {
    const wrap = el('div', { class: 'table-wrap' });
    const t = el('table');
    t.appendChild(el('thead', null, el('tr', null,
      el('th', null, 'التاريخ'), el('th', null, 'الطلب'), el('th', null, 'المنتج'),
      el('th', null, 'الكمية'), el('th', null, 'السبب'), el('th', null, 'الحالة'), el('th', null, ''))));
    const tb = el('tbody');
    list.forEach(r => {
      const oi = DB.orderItems.find(x => x.id === r.orderItemId);
      const v = DB.variants.find(x => x.id === oi?.variantId);
      const p = DB.products.find(x => x.id === v?.productId);
      tb.appendChild(el('tr', null,
        el('td', null, new Date(r.createdAt).toLocaleDateString('ar-EG')),
        el('td', null, `#${oi?.orderId.slice(0, 6) || '—'}`),
        el('td', null, p ? `${p.name}` : '—'),
        el('td', null, String(r.quantity)),
        el('td', null, r.reason.slice(0, 20)),
        el('td', null, badge(r.status)),
        el('td', null, r.status === 'requested' ? el('button', {
          class: 'btn btn-primary btn-sm',
          onclick: () => openReturnReviewModal(r.id)
        }, 'مراجعة') : el('span', { class: 'text-muted' }, '—'))
      ));
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    card.appendChild(wrap);
  }
  container.appendChild(card);
}

function openReturnReviewModal(returnId) {
  const ret = DB.returns.find(r => r.id === returnId);
  const oi = DB.orderItems.find(x => x.id === ret.orderItemId);
  const v = DB.variants.find(x => x.id === oi.variantId);
  const p = DB.products.find(x => x.id === v.productId);
  const restoreChk = el('input', { type: 'checkbox', checked: true, style: { width: '20px', height: '20px' } });
  const notesInp = el('textarea', { rows: '2', placeholder: 'ملاحظات' });

  openModal('↩️ مراجعة طلب الإرجاع', body => {
    body.appendChild(el('div', { style: { background: '#F8F9FB', padding: '10px', borderRadius: '6px', marginBottom: '12px', fontSize: '13px' } },
      el('div', { style: { fontWeight: 'bold' } }, `${p.name} - ${v.variantName}`),
      el('div', null, `الكمية: ${ret.quantity}`),
      el('div', null, `السبب: ${ret.reason}`),
      el('div', { class: 'text-muted', style: { fontSize: '11px' } }, `المسلَّم: ${oi.deliveredQuantity} | المرتجع سابقاً: ${oi.returnedQuantity}`)));
    body.appendChild(el('div', { class: 'form-group' },
      el('label', { style: { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '8px', background: '#F8F9FB', borderRadius: '6px' } },
        restoreChk, '✅ إعادة الكمية إلى المخزون (ألغِ التحديد إن كانت تالفة)'))); 
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'ملاحظات'), notesInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-danger',
      onclick: () => {
        try { rejectReturn({ returnId, adminNotes: notesInp.value }); saveDB(); closeModal(); renderApp(); toast('تم الرفض', 'success'); }
        catch (e) { toast(e.message, 'error'); }
      }
    }, '❌ رفض'));
    footer.appendChild(el('button', {
      class: 'btn btn-success',
      onclick: () => {
        try {
          approveReturn({ returnId, restoreStock: restoreChk.checked, adminNotes: notesInp.value });
          saveDB(); closeModal(); renderApp();
          toast(restoreChk.checked ? '✅ تم القبول واستعادة المخزون' : '✅ تم القبول وتسجيل كتالف', 'success');
        } catch (e) { toast(e.message, 'error'); }
      }
    }, '✅ موافقة'));
  });
}
