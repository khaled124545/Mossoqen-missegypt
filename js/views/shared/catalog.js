/* ================================================================
   CATALOG
   ================================================================ */
function renderCatalog(container) {
  container.innerHTML = '';
  container.appendChild(el('div', { class: 'kpi-grid' },
    kpiCard('عدد المنتجات', DB.products.length),
    kpiCard('الأصناف', DB.variants.length),
    kpiCard('إجمالي المخزون', DB.variants.reduce((s, v) => s + v.stockQuantity, 0), 'green'),
    kpiCard('محجوز', DB.variants.reduce((s, v) => s + v.reservedQuantity, 0), 'amber'),
    kpiCard('تالف', DB.variants.reduce((s, v) => s + v.damagedQuantity, 0), 'red'),
    kpiCard('تنبيهات نشطة', DB.stockAlerts.filter(a => a.isActive).length, 'amber'),
  ));

  const searchInp = el('input', { placeholder: '🔍 بحث بالاسم...', style: { flex: 1, padding: '10px', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '13px', minHeight: '44px' } });
  container.appendChild(el('div', { class: 'flex flex-gap mb-2', style: { alignItems: 'center' } }, searchInp));

  const grid = el('div', { class: 'product-grid' });
  container.appendChild(grid);

  function render() {
    grid.innerHTML = '';
    const q = searchInp.value.trim().toLowerCase();
    let count = 0;
    DB.products.filter(p => p.status === 'active').forEach(p => {
      const variants = DB.variants.filter(v => v.productId === p.id);
      variants.forEach(v => {
        if (q && !(`${p.name} ${v.variantName}`.toLowerCase().includes(q))) return;
        count++;
        grid.appendChild(renderVariantCard(p, v));
      });
    });
    if (!count) {
      grid.appendChild(el('div', { class: 'empty-state', style: { gridColumn: '1/-1' } },
        el('div', { class: 'icon' }, '📦'), el('h3', null, 'لا توجد منتجات')));
    }
  }
  searchInp.oninput = render;
  render();
}

function renderVariantCard(product, variant) {
  const avail = Inventory.available(variant);
  const card = el('div', { class: 'product-card' });
  card.appendChild(el('div', { class: 'img' }, '📦'));

  const body = el('div', { class: 'body' });
  body.appendChild(el('div', { class: 'name' }, product.name));
  body.appendChild(el('div', { class: 'text-muted', style: { fontSize: '11px' } }, variant.variantName));

  const retailPrice = product.basePrice + variant.priceModifier;
  const wholesalePrice = product.wholesalePrice + variant.priceModifier;
  body.appendChild(el('div', { class: 'price-retail' }, `${fmt(retailPrice)} ج.م`));

  if (currentUser()?.role === 'marketer') {
    body.appendChild(el('div', { class: 'price-wholesale' }, `جملة: ${fmt(wholesalePrice)} ج.م`));
    body.appendChild(el('div', { class: 'text-gold', style: { fontSize: '11px' } },
      `عمولتك: ${fmt(Commission.calcPerUnit(product, variant))} ج.م/قطعة`));
  }

  const stockClass = avail <= 0 ? 'out' : (avail < variant.lowStockAlert ? 'low' : '');
  body.appendChild(el('div', { class: `stock ${stockClass}` },
    avail <= 0 ? '⚠️ نفذ المخزون' : `المتاح: ${avail}`));

  if (currentUser()?.role === 'marketer') {
    const qtyInp = el('input', { type: 'number', min: 1, max: avail, value: 1 });
    body.appendChild(qtyInp);
    body.appendChild(el('button', {
      disabled: avail <= 0,
      onclick: () => {
        const qty = parseInt(qtyInp.value);
        if (!qty || qty < 1 || qty > avail) { toast(`كمية غير صحيحة (المتاح ${avail})`, 'error'); return; }
        addToCart(product, variant, qty);
      }
    }, avail <= 0 ? 'غير متاح' : '🛒 أضف للسلة'));
  } else {
    body.appendChild(el('button', { onclick: () => openEditVariantModal(product, variant) }, '✏️ تعديل'));
  }

  card.appendChild(body);
  return card;
}

function kpiCard(label, value, color = '') {
  return el('div', { class: `kpi ${color}` },
    el('div', { class: 'label' }, label),
    el('div', { class: 'value' }, String(value)));
}

function addToCart(product, variant, qty) {
  const existing = STATE.cart.find(c => c.variantId === variant.id);
  if (existing) existing.qty += qty;
  else STATE.cart.push({
    variantId: variant.id, qty,
    productName: product.name, variantName: variant.variantName,
    unitPrice: product.basePrice + variant.priceModifier,
    wholesalePrice: product.wholesalePrice + variant.priceModifier,
    commissionPerUnit: Commission.calcPerUnit(product, variant),
  });
  toast(`أضيف ${product.name} (${qty})`, 'success');
  updateCartBadge();
}

function updateCartBadge() {
  const badgeEl = $('#cart-badge');
  if (badgeEl) {
    const count = STATE.cart.reduce((s, c) => s + c.qty, 0);
    badgeEl.textContent = count || '';
    badgeEl.style.display = count > 0 ? 'inline-block' : 'none';
  }
}
