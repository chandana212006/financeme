/* Sign-in page behaviour */
(function () {
  'use strict';
  lucide.createIcons();
  const csrf = document.querySelector('meta[name="csrf-token"]').content;
  const forms = { login: document.getElementById('loginForm'), register: document.getElementById('registerForm') };

  document.querySelectorAll('.auth-tabs button').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.auth-tabs button').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
      Object.entries(forms).forEach(([k, f]) => (f.hidden = k !== b.dataset.tab));
    });
  });

  function setErrors(form, fields, message) {
    form.querySelectorAll('.field').forEach((f) => f.classList.remove('invalid'));
    Object.entries(fields || {}).forEach(([name, msg]) => {
      const input = form.querySelector(`[name="${name}"]`);
      const field = input && input.closest('.field');
      if (field) {
        field.classList.add('invalid');
        field.querySelector('.field-error').textContent = msg;
      }
    });
    const box = form.querySelector('.form-error');
    box.hidden = !message;
    box.textContent = message || '';
  }

  function clientValidate(form) {
    const errs = {};
    const v = (n) => (form.querySelector(`[name="${n}"]`) || {}).value?.trim() ?? '';
    if (form === forms.register && v('name').length < 2) errs.name = 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) errs.email = 'Enter a valid email address.';
    const pw = form.querySelector('[name="password"]').value;
    if (form === forms.login && !pw) errs.password = 'Enter your password.';
    if (form === forms.register && (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw))) errs.password = 'Use at least 8 characters, with a letter and a number.';
    return errs;
  }

  async function post(action, payload, btn) {
    btn.classList.add('loading');
    try {
      const res = await fetch(`api/auth.php?action=${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'Unexpected server response.' }));
      if (data.ok) {
        window.location.href = data.redirect || 'app.php';
        return null;
      }
      return data;
    } catch (e) {
      return { ok: false, error: 'Could not reach the server. Check your connection and try again.' };
    } finally {
      btn.classList.remove('loading');
    }
  }

  Object.entries(forms).forEach(([action, form]) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errs = clientValidate(form);
      if (Object.keys(errs).length) return setErrors(form, errs, null);
      const payload = Object.fromEntries(new FormData(form).entries());
      if (action === 'register') payload.sample = form.querySelector('[name="sample"]').checked;
      const err = await post(action, payload, form.querySelector('button[type="submit"]'));
      if (err) setErrors(form, err.fields, err.error);
    });
  });

  document.getElementById('demoBtn').addEventListener('click', async (e) => {
    const err = await post('demo', {}, e.currentTarget);
    if (err) setErrors(forms.login.hidden ? forms.register : forms.login, {}, err.error);
  });
})();
