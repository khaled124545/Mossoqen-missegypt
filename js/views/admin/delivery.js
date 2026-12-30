function openDeliverModal(orderId) {
  const order = DB.orders.find(o => o.id === orderId);
  const items = DB.orderItems.filter(oi => oi.orderId === orderId && oi.quantity > oi.deliveredQuantity);
  if (!items.length) { toast('لا يوجد ما يمكن تسليمه', 'error'); return; }

  const qtyInputs = items.map(oi => {
    const v = DB.variants.find(x => x.id === oi.variantId);
    const p = DB.products.find(x => x.id === v.productId);
    const remaining = oi.quantity - oi.deliveredQuantity;
    const inp = el('input', { type: 'number', min: 0, max: remaining, value: remaining, style: { width: '100%', padding: '8px', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '13px' } });
    return { oi, inp, remaining, label: `${p.name} - ${v.variantName} (متبقي: ${remaining})` };
  });

  const notesInp = el('textarea', { rows: '2', placeholder: 'ملاحظات التسليم (اختياري)' });

  openModal('🚚 تسليم الأصناف', body => {
    body.appendChild(el('div', { class: 'text-muted mb-1', style: { fontSize: '12px' } }, 'حدد الكميات التي سيتم تسليمها الآن:'));
    qtyInputs.forEach(({ label, inp }) => {
      body.appendChild(el('div', { class: 'form-group' }, el('label', null, label), inp));
    });
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'ملاحظات'), notesInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-success',
      onclick: () => {
        try {
          const deliverItems = qtyInputs.map(x => ({ orderItemId: x.oi.id, qty: parseInt(x.inp.value) || 0 })).filter(x => x.qty > 0);
          if (!deliverItems.length) { toast('حدد كمية واحدة على الأقل', 'error'); return; }
          processDelivery({ orderId, items: deliverItems, notes: notesInp.value });
          saveDB(); closeModal(); renderApp();
          toast('تم التسليم بنجاح ✅', 'success');
        } catch (e) { toast(e.message, 'error'); }
      }
    }, '✅ تأكيد التسليم'));
  });
}
