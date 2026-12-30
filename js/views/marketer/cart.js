/* ================================================================
   Mossoqen - Miss Egypt
   File: js/views/marketer/cart.js
   الوصف: سلة المسوق مع إدارة الحجز المؤقت وإرسال الطلب
   ================================================================ */

function renderCart(container) {
  container.innerHTML = '';
  container.appendChild(el('h2', { class: 'page-title' }, '🛒 سلة المشتريات'));

  if (!STATE.cart || STATE.cart.length === 0) {
    container.appendChild(el('div', {
      class: 'empty-state',
      style: { textAlign: 'center', padding: '40px' },
    }, 'السلة فارغة'));
    return;
  }

  renderMyCart(container);
}

function renderMyCart(container) {
  const marketer = DB.users.find(u => u.id === STATE.userId);

  // جدول العناصر
  const table = el('table', { class: 'data-table' });
  const thead = el('thead');
  thead.appendChild(el('tr', {},
    el('th', {}, 'المنتج'),
    el('th', {}, 'الكمية'),
    el('th', {}, 'السعر'),
    el('th', {}, 'الإجمالي'),
    el('th', {}, 'العمولة'),
    el('th', {}, '')
  ));
  table.appendChild(thead);

  const tbody = el('tbody');
  let subtotal = 0;
  let totalCommission = 0;

  STATE.cart.forEach((c, idx) => {
    const lineTotal = round2(c.unitPrice * c.qty);
    subtotal += lineTotal;

    // حساب العمولة بناءً على شرائح المسوق
    const variant = DB.variants.find(v => v.id === c.variantId);
    const product = variant ? DB.products.find(p => p.id === variant.productId) : null;
    const commRate = (variant && product)
      ? Commission.calcPerUnit(marketer, variant, product, c.qty, null)
      : c.commissionPerUnit;
    const commTotal = round2(commRate * c.qty);
    totalCommission += commTotal;

    const tr = el('tr');
    tr.appendChild(el('td', {}, `${c.productName}<br><small>${c.variantName}</small>`));
    tr.appendChild(el('td', {}, String(c.qty)));
    tr.appendChild(el('td', {}, `${fmt(c.unitPrice)} ج`));
    tr.appendChild(el('td', {}, `${fmt(lineTotal)} ج`));
    tr.appendChild(el('td', { style: { color: 'var(--green)' } }, `${fmt(commTotal)} ج`));

    // زر الحذف
    tr.appendChild(el('td', {},
      el('button', {
        class: 'btn btn-danger btn-sm',
        onclick: () => {
          Inventory.releaseCart(STATE.userId, c.variantId, c.qty);
          STATE.cart.splice(idx, 1);
          updateCartBadge();
          saveDB();
          renderCart(container);
          toast('تم الحذف من السلة', 'info');
        },
      }, '🗑️')
    ));

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  container.appendChild(table);

  // ملخص السلة
  const summary = el('div', { class: 'cart-summary', style: { marginTop: '16px', padding: '16px', background: 'var(--bg-card)', borderRadius: '8px' } });
  summary.appendChild(el('div', {}, `الإجمالي الفرعي: ${fmt(round2(subtotal))} ج.م`));
  summary.appendChild(el('div', { style: { color: 'var(--green)', fontWeight: 'bold' } },
    `💰 إجمالي عمولتك المتوقعة: ${fmt(round2(totalCommission))} ج.م`));
  summary.appendChild(el('div', {
    style: { color: 'var(--text-muted)', fontSize: '11px', marginTop: '4px' },
  }, '⚠️ العمولة النهائية تُحسب على القطع المُسلّمة فعلياً وحسب شرائح المسوق'));

  // تنبيه انتهاء الحجز
  summary.appendChild(el('div', {
    style: { color: 'var(--orange)', fontSize: '11px', marginTop: '8px' },
  }, '⏱️ الحجز ساري لمدة 5 دقائق من الإضافة. إذا لم تُرسل الطلب سيتم إلغاء الحجز تلقائياً.'));

  container.appendChild(summary);

  // زر إرسال الطلب
  container.appendChild(el('button', {
    class: 'btn btn-primary',
    style: { marginTop: '16px', width: '100%', padding: '12px' },
    onclick: () => submitOrder(container),
  }, '📤 إرسال الطلب'));

  // زر إفراغ السلة
  container.appendChild(el('button', {
    class: 'btn btn-secondary',
    style: { marginTop: '8px', width: '100%' },
    onclick: () => {
      for (const c of STATE.cart) {
        Inventory.releaseCart(STATE.userId, c.variantId, c.qty);
      }
      STATE.cart = [];
      updateCartBadge();
      saveDB();
      renderCart(container);
      toast('تم إفراغ السلة', 'info');
    },
  }, '🗑️ إفراغ السلة'));
}

// ─── إرسال الطلب ───
function submitOrder(container) {
  if (!STATE.cart || STATE.cart.length === 0) {
    toast('السلة فارغة', 'error');
    return;
  }

  // اختيار عنوان التسليم
  const customer = DB.customers.find(c => c.marketerId === STATE.userId);
  if (!customer) {
    toast('يرجى إضافة بيانات عميل أولاً', 'error');
    return;
  }

  const addresses = DB.addresses.filter(a => a.customerId === customer.id);
  if (!addresses.length) {
    toast('يرجى إضافة عنوان تسليم أولاً', 'error');
    return;
  }

  // بناء عناصر الطلب
  const items = STATE.cart.map(c => ({
    variantId: c.variantId,
    qty: c.qty,
    customCommission: null,
  }));

  try {
    const order = createOrder({
      marketerId: STATE.userId,
      customerId: customer.id,
      addressId: addresses[0].id,
      paymentSchedule: 'cod',
      shippingMethod: 'standard',
      items,
      couponCode: null,
      notes: '',
    });

    STATE.cart = [];
    updateCartBadge();
    saveDB();

    toast(`✅ تم إرسال الطلب بنجاح! رقم الطلب: ${order.id.slice(0, 8)}`, 'success');
    navigateTo('orders');
  } catch (e) {
    toast(e.message, 'error');
  }
}

// ─── تحديث عداد السلة ───
function updateCartBadge() {
  const badge = document.getElementById('cart-badge');
  if (badge) {
    const count = STATE.cart.reduce((s, c) => s + c.qty, 0);
    badge.textContent = count > 0 ? String(count) : '';
    badge.style.display = count > 0 ? 'flex' : 'none';
  }
}
