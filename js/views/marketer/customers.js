function renderMarketerCustomers(container) {
  container.innerHTML = '';
  const custs = DB.marketerCustomers.filter(c => c.marketerId === STATE.userId);
  const card = el('div', { class: 'card' });
  card.appendChild(el('div', { class: 'flex-between mb-1' },
    el('h2', { style: { margin: 0, border: 'none', padding: 0 } }, '👥 عملائي'),
    el('button', { class: 'btn btn-gold btn-sm', onclick: openAddCustomerModal }, '+ عميل')));
  if (!custs.length) {
    card.appendChild(el('div', { class: 'empty-state' }, el('div', { class: 'icon' }, '👥'), el('h3', null, 'لا يوجد عملاء')));
  } else {
    custs.forEach(c => {
      const addr = DB.addresses.find(a => a.customerId === c.id && a.isDefault) || DB.addresses.find(a => a.customerId === c.id);
      const ordCnt = DB.orders.filter(o => o.customerId === c.id).length;
      card.appendChild(el('div', { style: { border: '1px solid var(--border)', borderRadius: '8px', padding: '10px', marginBottom: '8px' } },
        el('div', { class: 'flex-between' },
          el('div', null,
            el('div', { style: { fontWeight: 'bold', color: 'var(--navy)' } }, c.fullName),
            el('div', { class: 'text-muted', style: { fontSize: '11px' } }, `📱 ${c.phone}`),
            el('div', { class: 'text-muted', style: { fontSize: '11px' } }, addr ? `📍 ${addr.city} - ${addr.address.slice(0, 35)}` : '📍 لا يوجد عنوان'),
            el('div', { class: 'text-muted', style: { fontSize: '11px' } }, `📦 ${ordCnt} طلب`)),
          el('button', { class: 'btn btn-sm btn-secondary', onclick: () => openAddAddressModal(c.id) }, '+ عنوان')
        )));
    });
  }
  container.appendChild(card);
}

function openAddCustomerModal() {
  const nameInp = el('input', { placeholder: 'الاسم الكامل' });
  const phoneInp = el('input', { placeholder: 'رقم الهاتف', type: 'tel' });
  const waInp = el('input', { placeholder: 'واتساب (اختياري)', type: 'tel' });
  const addrInp = el('input', { placeholder: 'العنوان' });
  const cityInp = el('input', { placeholder: 'المدينة' });
  openModal('👤 إضافة عميل', body => {
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'الاسم *'), nameInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'الهاتف *'), phoneInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'واتساب'), waInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'العنوان'), addrInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'المدينة'), cityInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-gold',
      onclick: () => {
        if (!nameInp.value.trim() || !phoneInp.value.trim()) { toast('الاسم والهاتف مطلوبان', 'error'); return; }
        const cid = uuid();
        DB.marketerCustomers.push({ id: cid, marketerId: STATE.userId, fullName: nameInp.value.trim(), phone: phoneInp.value.trim(), whatsapp: waInp.value.trim(), createdAt: now() });
        if (addrInp.value.trim()) {
          DB.addresses.push({ id: uuid(), customerId: cid, address: addrInp.value.trim(), city: cityInp.value.trim() || 'غير محدد', isDefault: true, deliveryNotes: '' });
        }
        saveDB(); closeModal(); renderApp();
        toast('تمت إضافة العميل', 'success');
      }
    }, 'حفظ'));
  });
}

function openAddAddressModal(customerId) {
  const addrInp = el('input', { placeholder: 'العنوان' });
  const cityInp = el('input', { placeholder: 'المدينة' });
  const notesInp = el('input', { placeholder: 'ملاحظات تسليم (اختياري)' });
  openModal('📍 إضافة عنوان', body => {
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'العنوان *'), addrInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'المدينة *'), cityInp));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'ملاحظات'), notesInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-gold',
      onclick: () => {
        if (!addrInp.value.trim() || !cityInp.value.trim()) { toast('العنوان والمدينة مطلوبان', 'error'); return; }
        const hasDefault = DB.addresses.some(a => a.customerId === customerId && a.isDefault);
        DB.addresses.push({ id: uuid(), customerId, address: addrInp.value.trim(), city: cityInp.value.trim(), isDefault: !hasDefault, deliveryNotes: notesInp.value });
        saveDB(); closeModal(); renderApp();
        toast('تمت إضافة العنوان', 'success');
      }
    }, 'حفظ'));
  });
}
