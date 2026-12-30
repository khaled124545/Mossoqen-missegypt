/* ================================================================
   AUTH
   ================================================================ */
function renderLogin() {
  $('#app').innerHTML = '';
  const screen = el('div', { class: 'login-screen' });
  const box = el('div', { class: 'login-box' });
  box.appendChild(el('h1', null, '💎 متجر الذهب'));
  box.appendChild(el('div', { class: 'subtitle' }, 'نظام الإدارة والمسوقين'));

  const emailInp = el('input', { type: 'email', placeholder: 'البريد الإلكتروني', value: 'admin@shop.com', autocomplete: 'username' });
  const passInp = el('input', { type: 'password', placeholder: 'كلمة المرور', value: '123456', autocomplete: 'current-password' });
  box.appendChild(el('div', { class: 'form-group' }, el('label', null, 'البريد الإلكتروني'), emailInp));
  box.appendChild(el('div', { class: 'form-group' }, el('label', null, 'كلمة المرور'), passInp));

  const loginBtn = el('button', {
    class: 'btn btn-gold', style: { width: '100%', padding: '12px', fontSize: '14px' },
    onclick: () => {
      const u = DB.users.find(x => x.email === emailInp.value.trim() && x.password === passInp.value);
      if (!u) { toast('بيانات غير صحيحة', 'error'); return; }
      STATE.userId = u.id;
      STATE.view = u.role === 'admin' ? 'dashboard' : 'catalog';
      renderApp();
      toast(`مرحباً ${u.name}`, 'success');
    }
  }, '🔐 تسجيل الدخول');
  box.appendChild(loginBtn);
  passInp.onkeydown = e => { if (e.key === 'Enter') loginBtn.click(); };

  const demo = el('div', { class: 'demo-accounts' });
  demo.appendChild(el('div', { class: 'title' }, '🧪 حسابات تجريبية (اضغط للتعبئة):'));
  DB.users.forEach(u => {
    demo.appendChild(el('button', {
      onclick: () => { emailInp.value = u.email; passInp.value = u.password; }
    }, `${u.role === 'admin' ? '👑' : '💼'} ${u.name} — ${u.email}`));
  });
  box.appendChild(demo);

  box.appendChild(el('div', { style: { textAlign: 'center', marginTop: '12px' } },
    el('button', { class: 'btn btn-secondary btn-sm', onclick: () => { if (confirm('سيتم حذف كل البيانات وإعادة التهيئة. متابعة؟')) resetDB(); } }, '🔄 إعادة تعيين البيانات')
  ));
  screen.appendChild(box);
  $('#app').appendChild(screen);
}
