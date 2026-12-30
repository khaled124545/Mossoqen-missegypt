/* ================================================================
   UI HELPERS
   ================================================================ */
function $(sel) { return document.querySelector(sel); }
function el(tag, attrs, ...children) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  children.flat().forEach(c => {
    if (c == null || c === false) return;
    e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  });
  return e;
}

function toast(msg, type = 'info') {
  const c = $('.toast-container') || (() => { const d = el('div', { class: 'toast-container' }); document.body.appendChild(d); return d; })();
  const t = el('div', { class: `toast ${type}` }, msg);
  c.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(100%)'; setTimeout(() => t.remove(), 300); }, 3200);
}

function openModal(title, bodyFn, footerFn) {
  STATE.modal = { title, bodyFn, footerFn };
  renderModal();
}
function closeModal() { STATE.modal = null; renderModal(); }
function renderModal() {
  const existing = $('#modal-root'); if (existing) existing.remove();
  if (!STATE.modal) return;
  const overlay = el('div', { class: 'modal-overlay', id: 'modal-root', onclick: e => { if (e.target === overlay) closeModal(); } });
  const modal = el('div', { class: 'modal' });
  modal.appendChild(el('div', { class: 'modal-header' },
    el('h3', null, STATE.modal.title),
    el('button', { class: 'close', onclick: closeModal }, '×')
  ));
  const body = el('div', { class: 'modal-body' });
  STATE.modal.bodyFn(body);
  modal.appendChild(body);
  if (STATE.modal.footerFn) {
    const footer = el('div', { class: 'modal-footer' });
    STATE.modal.footerFn(footer);
    modal.appendChild(footer);
  }
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

function badge(status) {
  const map = {
    pending: 'b-pending', confirmed: 'b-confirmed', partially_delivered: 'b-partially',
    delivered: 'b-delivered', partially_returned: 'b-returned', fully_returned: 'b-returned',
    cancelled: 'b-cancelled', realized: 'b-realized', paid: 'b-paid',
    requested: 'b-pending', approved: 'b-delivered', rejected: 'b-cancelled',
    completed: 'b-delivered', unpaid: 'b-pending', partially_paid: 'b-partially',
  };
  const labels = {
    pending: 'قيد الانتظار', confirmed: 'مؤكد', partially_delivered: 'تسليم جزئي',
    delivered: 'تم التسليم', partially_returned: 'إرجاع جزئي', fully_returned: 'إرجاع كامل',
    cancelled: 'ملغي', realized: 'محقق', paid: 'مدفوع', requested: 'مطلوب',
    approved: 'موافق', rejected: 'مرفوض', completed: 'مكتمل',
    unpaid: 'غير مدفوع', partially_paid: 'مدفوع جزئياً',
  };
  return el('span', { class: `badge ${map[status] || 'b-pending'}` }, labels[status] || status);
}

function currentUser() { return DB.users.find(u => u.id === STATE.userId); }
function isAdmin() { return currentUser()?.role === 'admin'; }
