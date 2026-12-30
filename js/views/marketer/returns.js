// ============ RETURN REQUEST MODAL (Marketer) ============
function openReturnRequestModal(orderItemId) {
  const oi = DB.orderItems.find(x => x.id === orderItemId);
  if (!oi) return;
  const v = DB.variants.find(x => x.id === oi.variantId);
  const p = DB.products.find(x => x.id === v.productId);
  const maxReturn = oi.deliveredQuantity - oi.returnedQuantity;
  if (maxReturn <= 0) { toast('لا يوجد كمية قابلة للإرجاع', 'error'); return; }

  const qtyInp = el('input', { type: 'number', min: 1, max: maxReturn, value: 1 });
  const reasonInp = el('textarea', { rows: '2', placeholder: 'سبب الإرجاع (مطلوب)' });

  openModal('↩️ طلب إرجاع', body => {
    body.appendChild(el('div', { style: { padding: '10px', background: '#F8F9FB', borderRadius: '6px', marginBottom: '12px', fontSize: '13px' } },
      el('div', { style: { fontWeight: 'bold' } }, `${p.name} - ${v.variantName}`),
      el('div', { class: 'text-muted', style: { fontSize: '12px' } }, `مسلَّم: ${oi.deliveredQuantity} | مرتجع سابقاً: ${oi.returnedQuantity} | متاح للإرجاع: ${maxReturn}`)));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'الكمية المطلوب إرجاعها *'), qtyInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'السبب *'), reasonInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-warning',
      onclick: () => {
        try {
          const qty = parseInt(qtyInp.value);
          requestReturn({ orderItemId, quantity: qty, reason: reasonInp.value });
          saveDB(); closeModal(); renderApp();
          toast('تم إرسال طلب الإرجاع للأدمن', 'success');
        } catch (e) { toast(e.message, 'error'); }
      }
    }, 'إرسال الطلب'));
  });
}
