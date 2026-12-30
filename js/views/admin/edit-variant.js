function openEditVariantModal(product, variant) {
  const stockInp = el('input', { type: 'number', value: variant.stockQuantity });
  const lowInp = el('input', { type: 'number', value: variant.lowStockAlert });
  const dmgInp = el('input', { type: 'number', value: variant.damagedQuantity });
  openModal(`✏️ ${product.name} — ${variant.variantName}`, body => {
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'الكمية الفعلية (Stock)'), stockInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'حد التنبيه المنخفض'), lowInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'الكمية التالفة'), dmgInp));
    body.appendChild(el('div', { class: 'text-muted', style: { fontSize: '12px', padding: '8px', background: '#F8F9FB', borderRadius: '6px' } },
      `محجوز حالياً: ${variant.reservedQuantity} | المتاح: ${Inventory.available(variant)}`));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-primary',
      onclick: () => {
        const newStock = parseInt(stockInp.value);
        if (newStock < variant.reservedQuantity) { toast(`لا يمكن أن يقل عن المحجوز (${variant.reservedQuantity})`, 'error'); return; }
        variant.stockQuantity = newStock;
        variant.lowStockAlert = parseInt(lowInp.value) || 5;
        variant.damagedQuantity = parseInt(dmgInp.value) || 0;
        Inventory.checkAlert(variant);
        saveDB(); closeModal(); renderApp();
        toast('تم التحديث', 'success');
      }
    }, 'حفظ'));
  });
}
