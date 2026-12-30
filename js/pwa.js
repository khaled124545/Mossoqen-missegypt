/* ================================================================
   PWA (MANIFEST + SERVICE WORKER)
   ================================================================ */
window.__pwa = { canInstall: false, prompt: null };

/* ================================================================
   PWA (FIXED) — Manifest + Service Worker
   ================================================================ */
window.__pwa = { canInstall: false, prompt: null };

function initPWA() {
  try {
    // 1) Manifest with URL-encoded SVG (avoids btoa UTF-8 bug)
    const icon192 = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">' +
      '<rect width="192" height="192" fill="#1B2631" rx="32"/>' +
      '<polygon points="96,40 140,90 96,152 52,90" fill="#D4AF37"/>' +
      '<circle cx="96" cy="90" r="12" fill="#FFFFFF"/>' +
      '</svg>';
    const icon512 = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
      '<rect width="512" height="512" fill="#1B2631" rx="80"/>' +
      '<polygon points="256,100 380,240 256,410 132,240" fill="#D4AF37"/>' +
      '<circle cx="256" cy="240" r="32" fill="#FFFFFF"/>' +
      '</svg>';

    const manifest = {
      name: 'متجر الذهب — الإدارة والمسوقين',
      short_name: 'متجر الذهب',
      description: 'نظام الإدارة والمسوقين',
      start_url: '.',
      display: 'standalone',
      background_color: '#1B2631',
      theme_color: '#1B2631',
      orientation: 'portrait',
      lang: 'ar',
      dir: 'rtl',
      icons: [
        {
          src: 'data:image/svg+xml;utf8,' + encodeURIComponent(icon192),
          sizes: '192x192',
          type: 'image/svg+xml',
          purpose: 'any maskable'
        },
        {
          src: 'data:image/svg+xml;utf8,' + encodeURIComponent(icon512),
          sizes: '512x512',
          type: 'image/svg+xml',
          purpose: 'any maskable'
        }
      ]
    };

    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const manifestUrl = URL.createObjectURL(manifestBlob);
    const link = document.getElementById('manifest-link');
    if (link) link.href = manifestUrl;
  } catch (e) {
    console.warn('Manifest init failed (non-fatal):', e);
  }

  // 2) Service Worker — only attempt on https:// or localhost
  //    NOTE: Blob URLs CANNOT register Service Workers per spec.
  //    So we try/catch and silently skip on file://
  try {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      // Service Worker requires an HTTP(S) URL, not blob.
      // In a single-file app, we skip SW registration entirely.
      console.log('ℹ️ SW skipped: single-file mode');
    }
  } catch (e) {
    console.warn('SW init failed (non-fatal):', e);
  }

  // 3) Install prompt handler
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    window.__pwa.prompt = e;
    window.__pwa.canInstall = true;
    if (STATE.userId) renderApp();
  });

  window.__pwa.install = async () => {
    if (!window.__pwa.prompt) {
      toast('التثبيت غير متاح على هذا المتصفح', 'warning');
      return;
    }
    window.__pwa.prompt.prompt();
    const res = await window.__pwa.prompt.userChoice;
    if (res.outcome === 'accepted') toast('تم التثبيت ✅', 'success');
    window.__pwa.prompt = null;
    window.__pwa.canInstall = false;
    if (STATE.userId) renderApp();
  };

  window.addEventListener('appinstalled', () => {
    toast('تم تثبيت التطبيق على الجهاز', 'success');
  });
}
