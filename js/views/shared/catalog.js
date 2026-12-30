/* ================================================================
   Mossoqen - Miss Egypt
   File: js/views/shared/catalog.js
   الوصف: عرض الكتالوج + إضافة للسلة مع حجز مؤقت 5 دقائق
   ================================================================ */

function renderCatalog(container) {
  container.innerHTML = '';

  // شريط البحث
  const searchBar = el('div', { class: 'search-bar', style: { marginBottom: '16px' } });
  const searchInput = el('input', {
    type: 'text',
    placeholder: '🔍 ابحث عن منتج...',
    class: 'input',
    style: { width: '100%' },
    oninput: () => filterCatalog(searchInput.value),
  });
  searchBar.appendChild(searchInput);
  container.appendChild(searchBar);

  // شبكة المنتجات
  const grid = el('div', { class: 'products-grid', id: 'products-grid' });
  container.appendChild(grid);

  renderProducts(grid, DB.products);
}

function renderProducts(grid, products) {
  grid.innerHTML = '';
  for (const product of products) {
    if (!product.isActive) continue;
    const variants = DB.variants.filter(v => v.productId === product.id);
    for (const variant of variants) {
      grid.appendChild(renderVariantCard(product, variant));
    }
  }
}

function filterCatalog(query) {
  const grid = document.getElementById('products-grid');
  if (!grid) return;
  const q = query.toLowerCase().trim();
  const filtered = DB.products.filter(p =>
    p.isActive && (
      p.name.toLowerCase().includes(q) ||
      (p.description && p.description.toLowerCase().includes(q))
    )
  );
  renderProducts(grid, filtered);
}

function renderVariantCard(product, variant) {
  const avail = Inventory.available(variant);
  const card = el('div', { class: 'product-card' });
  card.appendChild(el('div', { class: 'img' }, '📦'));

  const body = el('div', { class: 'body' });
  body.appendChild(el('div', { class: 'name' }, product.name));
  body.appendChild(el('div', { class: 'text-muted', style: { fontSize: '11px' } }, variant.variantName));

  const retailPrice = (product.basePrice || 0) + (variant.priceModifier || 0);
  const wholesalePrice = (product.wholesalePrice || 0) + (variant.priceModifier || 0);
  body.appendChild(el('div', { class: 'price-retail' }, `${fmt(retailPrice)} ج.م`));

  const user = currentUser();

  if (user && user.role === 'marketer') {
    body.appendChild(el('div', { class: 'price-wholesale' }, `جملة: ${fmt(wholesalePrice)} ج.م`));

    const marketer = DB.users.find(u => u.id === STATE.userId);
    const commPerUnit = Commission.calcPerUnit(marketer, variant, product, 1);
    body.appendChild(el('div', {
      class: 'text-gold',
      style: { fontSize: '11px' },
    }, `💰 عمولتك: ${fmt(commPerUnit)} ج.م/قطعة`));

    // عرض شرائح العمولة إن وجدت
    const tiers = (marketer && marketer.commissionTiers) || (DB.settings && DB.settings.defaultCommissionTiers);
    if (tiers && tiers.length > 1) {
      const sortedTiers = [...tiers].sort((a, b) => a.threshold - b.threshold);
      const tierText = sortedTiers.map(t => `${t.threshold}+ قطعة: ${t.rate} ج`).join(' | ');
      body.appendChild(el('div', {
        style: { fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' },
      }, `الشرائح: ${tierText}`));
    }
  }

  // حالة المخزون
  const stockClass = avail <= 0 ? 'out' : (avail < (variant.lowStockAlert || 5) ? 'low' : '');
  body.appendChild(el('div', { class: `stock ${stockClass}` },
    avail <= 0 ? '⚠️ نفذ المخزون' : `المتاح: ${avail}`));

  if (user && user.role === 'marketer') {
    const qtyInp = el('input', {
      type: 'number',
      min: 1,
      max: Math.max(1, avail),
      value: 1,
      class: 'input',
      style: { width: '60px', marginTop: '8px' },
    });
    body.appendChild(qtyInp);

    body.appendChild(el('button', {
      class: 'btn btn-primary btn-sm',
      style: { marginTop: '8px', width: '100%' },
      disabled: avail <= 0,
      onclick: () => {
        const qty = parseInt(qtyInp.value) || 0;
        if (qty < 1 || qty > avail) {
          toast(`كمية غير صحيحة (المتاح: ${avail})`, 'error');
          return;
        }
        addToCart(product, variant, qty);
      },
    }, avail <= 0 ? 'غير متاح' : '🛒 أضف للسلة'));
  } else if (user && user.role === 'admin') {
    body.appendChild(el('button', {
      class: 'btn btn-secondary btn-sm',
      style: { marginTop: '8px', width: '100%' },
      onclick: () => openEditVariantModal(product, variant),
    }, '✏️ تعديل'));
  }

  card.appendChild(body);
  return card;
}

// ─── إضافة للسلة مع حجز مؤقت ───
function addToCart(product, variant, qty) {
  try {
    Inventory.reserveCart(STATE.userId, variant.id, qty);
  } catch (e) {
    toast(e.message, 'error');
    return;
  }

  const existing = STATE.cart.find(c => c.variantId === variant.id);
  if (existing) {
    existing.qty += qty;
  } else {
    const marketer = DB.users.find(u => u.id === STATE.userId);
    STATE.cart.push({
      variantId: variant.id,
      qty,
      productName: product.name,
      variantName: variant.variantName,
      unitPrice: (product.basePrice || 0) + (variant.priceModifier || 0),
      wholesalePrice: (product.wholesalePrice || 0) + (variant.priceModifier || 0),
      commissionPerUnit: Commission.calcPerUnit(marketer, variant, product, 1),
    });
  }

  toast(`✅ أُضيف "${product.name}" (${qty}) للسلة - الحجز ساري 5 دقائق`, 'success');
  updateCartBadge();
  saveDB();
}

// ─── فتح نافذة تعديل الصنف ───
function openEditVariantModal(product, variant) {
  const modal = el('div', { class: 'modal-overlay' });
  const box = el('div', { class: 'modal-box' });
  box.appendChild(el('h3', {}, `تعديل: ${product.name} - ${variant.variantName}`));

  const stockInp = el('input', { type: 'number', value: variant.stockQuantity || 0, class: 'input' });
  const lowInp = el('input', { type: 'number', value: variant.lowStockAlert || 5, class: 'input' });
  const priceInp = el('input', { type: 'number', value: variant.priceModifier || 0, class: 'input' });

  box.appendChild(el('label', {}, 'الكمية في المخزون:'));
  box.appendChild(stockInp);
  box.appendChild(el('label', {}, 'حد التنبيه:'));
  box.appendChild(lowInp);
  box.appendChild(el('label', {}, 'تعديل السعر:'));
  box.appendChild(priceInp);

  box.appendChild(el('button', {
    class: 'btn btn-primary',
    onclick: () => {
      variant.stockQuantity = parseInt(stockInp.value) || 0;
      variant.lowStockAlert = parseInt(lowInp.value) || 5;
      variant.priceModifier = parseFloat(priceInp.value) || 0;
      saveDB();
      modal.remove();
      toast('تم الحفظ', 'success');
    },
  }, '💾 حفظ'));

  box.appendChild(el('button', {
    class: 'btn btn-secondary',
    onclick: () => modal.remove(),
  }, 'إلغاء'));

  modal.appendChild(box);
  document.body.appendChild(modal);
}
