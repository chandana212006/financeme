/* Profile */
FM.pages.profile = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w, api = FM.api;
  const { esc, icon, money } = u;

  function render(root) {
    const st = S.state, p = st.user, cat = st.catalog;
    const opt = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const fld = (name, label, control, extra = '') => `<div class="field ${extra}"><label for="p-${name}">${label}</label>${control}<div class="field-error"></div></div>`;

    const meta = [p.course, p.department, p.academicYear, p.university].filter(Boolean).join(' · ');

    root.innerHTML = `<div class="page settings">
      <header class="page-head"><h1>Profile</h1></header>

      <section class="profile-id" aria-label="Profile photo">
        ${w.avatar(p, 'xl')}
        <div class="pi-main">
          <h2>${esc(p.name)}</h2>
          <p>${esc(meta || 'Add your course and college below.')}</p>
          ${p.isDemoAccount ? '<p class="subtle">Demo account</p>' : ''}
        </div>
        <div class="actions">
          <button class="btn btn-secondary btn-sm" type="button" data-upload>${p.avatar ? 'Change photo' : 'Upload photo'}</button>
          ${p.avatar ? `<button class="btn btn-ghost btn-sm" type="button" data-remove-avatar>Remove photo</button>` : ''}
          <input type="file" id="avatarFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
        </div>
      </section>

      <form id="profileForm" novalidate>
        <div class="section-head"><h2>Details</h2></div>
        <div class="form-grid">
          ${fld('name', 'Full name', `<input class="input" id="p-name" name="name" maxlength="80" autocomplete="name" value="${esc(p.name)}">`, 'full')}
          ${fld('email', 'Email', `<input class="input" id="p-email" value="${esc(p.isDemoAccount ? 'Not set for the demo account' : p.email)}" disabled><div class="field-hint">Email cannot be changed.</div>`, 'full')}
          ${fld('university', 'University or college', `<input class="input" id="p-university" name="university" maxlength="120" autocomplete="organization" value="${esc(p.university || '')}">`, 'full')}
          ${fld('course', 'Course', `<input class="input" id="p-course" name="course" maxlength="120" value="${esc(p.course || '')}">`)}
          ${fld('department', 'Department', `<input class="input" id="p-department" name="department" maxlength="120" value="${esc(p.department || '')}">`)}
          ${fld('academicYear', 'Year', `<select class="select" id="p-academicYear" name="academicYear"><option value="">Not set</option>${opt(cat.academicYears.map((y) => [y, y]), p.academicYear)}</select>`)}
          ${fld('currency', 'Currency', `<select class="select" id="p-currency" name="currency">${opt(Object.entries(cat.currencies), p.currency)}</select>`)}
          ${fld('monthlyAllowance', 'Monthly allowance', `<div class="input-prefix"><span>${esc(u.currencySymbol())}</span><input class="input num" id="p-monthlyAllowance" name="monthlyAllowance" type="number" min="0" step="0.01" value="${p.monthlyAllowance}"></div>`)}
          ${fld('openingBalance', 'Opening balance', `<div class="input-prefix"><span>${esc(u.currencySymbol())}</span><input class="input num" id="p-openingBalance" name="openingBalance" type="number" min="0" step="0.01" value="${p.openingBalance}"></div><div class="field-hint">Money you had before you started tracking.</div>`)}
        </div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Save profile</button><button class="btn btn-ghost" type="reset">Discard changes</button></div>
      </form>
    </div>`;

    const form = root.querySelector('#profileForm');
    form.addEventListener('reset', () => setTimeout(() => form.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'))));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      const errs = {};
      if (!data.name || data.name.trim().length < 2) errs.name = 'Enter your full name.';
      ['monthlyAllowance', 'openingBalance'].forEach((k) => { if (data[k] !== '' && (isNaN(Number(data[k])) || Number(data[k]) < 0)) errs[k] = 'Enter an amount of 0 or more.'; });
      if (ui.showFieldErrors(form, errs)) return;
      const btn = form.querySelector('[type=submit]');
      btn.classList.add('loading');
      try {
        await api.post('api/profile.php?action=update', data);
        await FM.app.mutated();
        ui.toast('Profile saved');
      } catch (err) {
        btn.classList.remove('loading');
        if (err.fields && Object.keys(err.fields).length) ui.showFieldErrors(form, err.fields); else ui.errorToast(err);
      }
    });

    const file = root.querySelector('#avatarFile');
    root.querySelectorAll('[data-upload]').forEach((b) => b.addEventListener('click', () => file.click()));
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return ui.toast('Choose a JPG, PNG, WEBP or GIF image', { type: 'error' });
      if (f.size > 2 * 1024 * 1024) return ui.toast('Image must be 2 MB or smaller', { type: 'error' });
      const fd = new FormData();
      fd.append('avatar', f);
      try { await api.post('api/profile.php?action=avatar', fd); await FM.app.mutated(); ui.toast('Photo updated'); }
      catch (err) { ui.errorToast(err); }
    });
    const rm = root.querySelector('[data-remove-avatar]');
    rm && rm.addEventListener('click', async () => {
      try { await api.post('api/profile.php?action=remove_avatar'); await FM.app.mutated(); ui.toast('Photo removed'); } catch (err) { ui.errorToast(err); }
    });
    u.refreshIcons();
  }

  return { title: 'Profile', render };
})();
