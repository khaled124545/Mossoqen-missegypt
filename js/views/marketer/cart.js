/* ================================================================
   CART + CHECKOUT
   ================================================================ */
function renderMyCart(container) {
  container.innerHTML = '';
  if (!STATE.cart.length) {
    container.appendChild(el('div', { class: 'empty-state' },
      el('div', { class: 'icon' }, '🛒'),
      el('h3', null, 'السلة فارغة'),
      el('p', null, 'أضف منتجات من الكتالوج لبدء طلب جديد')));
    return;
  }

  const card = el('div', { class: 'card' });
  card.appendChild(el('h2', null, '🛒 سلة الطلبات'));

  let subtotal = 0, expectedComm = 0;
  const tableWrap = el('div', { class: 'table-wrap' });
  const table = el('table');
  table.appendChild(el('thead', null, el('tr', null,
    el('th', null, 'المنتج'), el('th', null, 'الكمية'), el('th', null, 'السعر'),
    el('th', null, 'الإجمالي'), el('th', null, 'العمولة'), el('th', null, ''))));
  const tbody = el('tbody');
  STATE.cart.forEach((c, idx) => {
    const lineTotal = c.unitPrice * c.qty;
    const lineComm = c.commissionPerUnit * c.qty;
    subtotal += lineTotal;
    expectedComm += lineComm;
    tbody.appendChild(el('tr', null,
      el('td', null, el('div', { style: { fontWeight: 'bold', fontSize: '12px' } }, c.productName), el('div', { class: 'text-muted', style: { fontSize: '10px' } }, c.variantName)),
      el('td', null, String(c.qty)),
      el('td', null, fmt(c.unitPrice)),
      el('td', null, fmt(lineTotal)),
      el('td', { class: 'text-gold' }, fmt(lineComm)),
      el('td', null, el('button', {
        class: 'btn btn-danger btn-sm',
        onclick: () => { STATE.cart.splice(idx, 1); updateCartBadge(); saveDB(); renderMyCart(container); }
      }, '🗑️'))
    ));
  });
  table.appendChild(tbody);
  tableWrap.appendChild(table);
  card.appendChild(tableWrap);

  const tax = round2(subtotal * DB.settings.vatPercent / 100);
  const shipping = round2(DB.settings.fixedShippingRate || 30);
  const total = round2(subtotal + tax + shipping);

  card.appendChild(el('div', { class: 'mt-2', style: { textAlign: 'left', fontSize: '14px', padding: '10px', background: '#F8F9FB', borderRadius: '8px' } },
    el('div', null, `المجموع الفرعي: ${fmt(subtotal)} ج.م`),
    el('div', null, `الضريبة (${DB.settings.vatPercent}%): ${fmt(tax)} ج.م`),
    el('div', null, `الشحن: ${fmt(shipping)} ج.م`),
    el('div', { style: { fontSize: '17px', fontWeight: 'bold', color: 'var(--gold)', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border)' } }, `الإجمالي: ${fmt(total)} ج.م`),
    el('div', { style: { color: 'var(--green)', fontSize: '12px', marginTop: '4px' } }, `💰 عمولتك المتوقعة: ${fmt(expectedComm)} ج.م`)
  ));

  card.appendChild(el('button', {
    class: 'btn btn-gold mt-2', style: { width: '100%', padding: '12px', fontSize: '14px' },
    onclick: openCheckoutModal
  }, '📝 متابعة الطلب'));

  container.appendChild(card);
}

function openCheckoutModal() {
  const customers = DB.marketerCustomers.filter(c => c.marketerId === STATE.userId);
  if (!customers.length) {
    toast('أضف عميلاً أولاً من تبويب "عملائي"', 'error');
    return;
  }
  const custSel = el('select', null, ...customers.map(c => el('option', { value: c.id }, c.fullName)));
  const addrSel = el('select');
  function fillAddr() {
    addrSel.innerHTML = '';
    const addrs = DB.addresses.filter(a => a.customerId === custSel.value);
    if (!addrs.length) { addrSel.appendChild(el('option', { value: '' }, '— لا يوجد عنوان —')); return; }
    addrs.forEach(a => addrSel.appendChild(el('option', { value: a.id }, `${a.city} - ${a.address}`)));
  }
  custSel.onchange = fillAddr;
  fillAddr();

  const schedSel = el('select', null,
    el('option', { value: 'upfront' }, '💵 دفع كامل مقدماً'),
    el('option', { value: 'per_delivery' }, '📦 دفع عند كل تسليم'));
  const notesInp = el('textarea', { rows: '2', placeholder: 'ملاحظات (اختياري)' });

  openModal('📝 إتمام الطلب', body => {
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'العميل'), custSel));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'العنوان'), addrSel));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'جدول الدفع'), schedSel));
    body.appendChild(el('div', { class: 'form-group' }, el('label', null, 'ملاحظات'), notesInp));
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إلغاء'));
    footer.appendChild(el('button', {
      class: 'btn btn-gold',
      onclick: () => {
        try {
          const order = createOrder({
            marketerId: STATE.userId,
            customerId: custSel.value,
            addressId: addrSel.value || null,
            paymentSchedule: schedSel.value,
            shippingMethod: 'proportional',
            items: STATE.cart.map(c => ({ variantId: c.variantId, qty: c.qty })),
            couponCode: null,
            notes: notesInp.value,
          });
          if (order.paymentSchedule === 'upfront') {
            DB.payments.push({
              id: uuid(), orderId: order.id, deliveryId: null,
              paymentMethod: 'cash', amount: order.totalAmount,
              status: 'unpaid', transactionRef: null, createdAt: now(),
            });
          }
          STATE.cart = [];
          saveDB(); closeModal(); renderApp();
          toast(`تم إنشاء الطلب #${order.id.slice(0, 8)}`, 'success');
        } catch (e) { toast(e.message, 'error'); }
      }
    }, '✅ تأكيد الطلب'));
  });
}
