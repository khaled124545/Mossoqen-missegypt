/* ================================================================
   INIT
   ================================================================ */
/* ================================================================
   INIT
   ================================================================ */
loadDB();
try {
  initPWA();
} catch (e) {
  console.warn('PWA init failed, continuing anyway:', e);
}
renderApp();

// Debug helper
window.__shop = { DB, STATE, resetDB, saveDB, Wallet, Inventory, Commission };
