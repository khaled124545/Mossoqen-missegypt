/* ================================================================
   APP RENDERING
   ================================================================ */

function renderApp() {
  if (!STATE.userId) { renderLogin(); return; }
  const user = currentUser();
  if (!user) { STATE.userId = null; renderLogin(); return; }

  $('#app').innerHTML = '';

  // Header
  const header = el('div', { class: 'header' });
  header.appendChild(el('h1', null, `💎 ${DB.settings.shopName}`));
  const userInfo = el('div', { class: 'user-info' });
  userInfo.appendChild(el('span', { class: 'role-badge' }, user.role === 'admin' ? '👑 أدمن' : '💼 مسوق'));
  userInfo.appendChild(el('span', { id: 'user-name-label', style: { fontWeight: '500' } }, user.name));
  userInfo.appendChild(el('button', {
    onclick: () => {
      if (!confirm('تسجيل الخروج؟')) return;
      STATE.userId = null; STATE.cart = []; renderApp();
    }
  }, '🚪'));
  header.appendChild(userInfo);
  $('#app').appendChild(header);

  // Install PWA button (only shows if installable)
  if (window.__pwa && window.__pwa.canInstall) {
    header.appendChild(el('button', {
      style: { marginLeft: 'auto', background: 'var(--gold)', color: 'var(--navy)', border: 'none', fontWeight: 'bold' },
      onclick: () => window.__pwa.install()
    }, '📲 تثبيت'));
  }

  // Nav
  const tabs = user.role === 'admin'
    ? [['dashboard', '📊 القيادة'], ['orders', '📦 الطلبات'], ['returns', '↩️ الإرجاع'],
       ['catalog', '🛍️ الكتالوج'], ['wallets', '💰 المحافظ'], ['alerts', '🔔 التنبيهات'],
       ['ledger', '📊 الدفتر'], ['audit', '📜 التدقيق']]
    : [['catalog', '🛍️ الكتالوج'], ['cart', '🛒 السلة'], ['orders', '📦 طلباتي'],
       ['wallet', '💰 محفظتي'], ['customers', '👥 عملائي']];

  const nav = el('div', { class: 'nav-tabs' });
  tabs.forEach(([key, label]) => {
    const b = el('button', {
      class: STATE.view === key ? 'active' : '',
      onclick: () => { STATE.view = key; renderApp(); }
    }, label);
    if (key === 'cart') b.appendChild(el('span', {
      id: 'cart-badge',
      style: { marginRight: '4px', background: 'var(--gold)', color: 'var(--navy)', borderRadius: '10px', padding: '0 6px', fontSize: '10px', fontWeight: 'bold', display: 'none' }
    }));
    nav.appendChild(b);
  });
  $('#app').appendChild(nav);

  const container = el('div', { class: 'container' });
  $('#app').appendChild(container);

  if (user.role === 'admin') {
    switch (STATE.view) {
      case 'dashboard': renderAdminDashboard(container); break;
      case 'orders': renderAdminOrders(container); break;
      case 'returns': renderAdminReturns(container); break;
      case 'catalog': renderCatalog(container); break;
      case 'wallets': renderAdminWallets(container); break;
      case 'alerts': renderAdminAlerts(container); break;
      case 'ledger': renderAdminLedger(container); break;
      case 'audit': renderAdminAudit(container); break;
      default: renderAdminDashboard(container);
    }
  } else {
    switch (STATE.view) {
      case 'catalog': renderCatalog(container); break;
      case 'cart': renderMyCart(container); break;
      case 'orders': renderMarketerOrders(container); break;
      case 'wallet': renderMarketerWallet(container); break;
      case 'customers': renderMarketerCustomers(container); break;
      default: renderCatalog(container);
    }
  }
  updateCartBadge();
}

/* ================================================================
   AUTO-CANCELLATION CRON
   ================================================================ */
function runExpirationCron() {
  if (!DB) return;
  let changed = false;
  DB.orders.forEach(o => {
    if (o.status === 'pending' && o.paymentStatus === 'unpaid' && o.expiresAt && new Date(o.expiresAt) < new Date()) {
      try { cancelOrder(o.id, 'انتهت صلاحية الطلب'); changed = true; } catch (e) {}
    }
  });
  if (changed) { saveDB(); if (STATE.userId) renderApp(); }
}
setInterval(runExpirationCron, 60000);
