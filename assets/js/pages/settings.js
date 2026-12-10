/* Settings: appearance, currency, notifications, data, security */
FM.pages.settings = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, api = FM.api;
  const { esc, icon } = u;

  async function savePrefs(patch, msg = 'Settings saved') {
    try { await api.post('api/profile.php?action=preferences', patch); await FM.app.mutated(); ui.toast(msg); }
    catch (e) { ui.errorToast(e); }
  }

  function render(root) {
    const st = S.state, p = st.user, prefs = p.preferences;
    const theme = localStorage.getItem('fm-theme') || prefs.theme || 'system';
    const sw = (id, on, label) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${esc(label)}"><span></span></label>`;

    root.innerHTML = `<div class="page settings">
      <header class="page-head"><h1>Settings</h1></header>

      <section class="settings-section" aria-labelledby="s-appearance">
        <h2 id="s-appearance">Appearance</h2>
        <div class="settings-row"><div><b>Theme</b><small>System follows your device setting.</small></div>
          <div class="seg" role="group" aria-label="Theme">${[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']].map(([v, l]) => `<button type="button" data-theme-set="${v}" class="${theme === v ? 'active' : ''}" aria-pressed="${theme === v}">${l}</button>`).join('')}</div></div>
        <div class="settings-row"><div><b>Compact sidebar</b><small>Show only icons in the sidebar on wide screens.</small></div>
          ${sw('setCompact', document.getElementById('app').classList.contains('collapsed'), 'Compact sidebar')}</div>
      </section>

      <section class="settings-section" aria-labelledby="s-alerts">
        <h2 id="s-alerts">Notifications and currency</h2>
        <div class="settings-row"><div><b>Budget alerts</b><small>Notify me when a category reaches 80% of its limit or goes over.</small></div>
          ${sw('setAlerts', prefs.budgetAlerts, 'Budget alerts')}</div>
        <div class="settings-row"><div><label for="setRemind"><b>Bill reminders</b></label><small>How early a recurring payment is marked as due soon.</small></div>
          <select class="select" id="setRemind">${[1, 2, 3, 5, 7, 14].map((d) => `<option value="${d}" ${prefs.billReminderDays === d ? 'selected' : ''}>${d} day${d === 1 ? '' : 's'} before</option>`).join('')}</select></div>
        <div class="settings-row"><div><label for="setCurrency"><b>Currency</b></label><small>Changes how amounts are shown. Stored amounts are not converted.</small></div>
          <select class="select" id="setCurrency">${Object.entries(st.catalog.currencies).map(([k, l]) => `<option value="${k}" ${p.currency === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      </section>

      <section class="settings-section" aria-labelledby="s-data">
        <h2 id="s-data">Data</h2>
        <div class="settings-row"><div><b>Sample data</b><small>${st.hasDemo ? 'Sample records are loaded and marked Sample. Clearing them keeps everything you added.' : 'Load sample student records to try the app. They are marked Sample and can be cleared at any time.'}</small></div>
          ${st.hasDemo ? `<button class="btn btn-secondary btn-sm" type="button" id="clearDemo">Clear sample data</button>` : `<button class="btn btn-secondary btn-sm" type="button" id="loadDemo">Load sample data</button>`}</div>
        <div class="settings-row"><div><b>Export transactions</b><small>Download every transaction as a CSV file for Excel or Google Sheets.</small></div>
          <a class="btn btn-secondary btn-sm" href="api/transactions.php?export=csv">Export CSV</a></div>
      </section>

      <section class="settings-section" aria-labelledby="s-security">
        <h2 id="s-security">Account</h2>
        ${p.isDemoAccount ? `<div class="settings-row"><div><b>Demo account</b><small>This account is temporary and is deleted when you log out. Create your own account to keep your data.</small></div><a class="btn btn-secondary btn-sm" href="login.php" data-action="logout">Log out and create account</a></div>` : `
        <form id="pwForm" class="settings-form" novalidate>
          <b style="display:block;margin-bottom:12px">Change password</b>
          <div class="form-grid">
            <div class="field full"><label for="pw-c">Current password</label><input class="input" id="pw-c" name="currentPassword" type="password" autocomplete="current-password"><div class="field-error"></div></div>
            <div class="field"><label for="pw-n">New password</label><input class="input" id="pw-n" name="newPassword" type="password" autocomplete="new-password"><div class="field-hint">At least 8 characters, with a letter and a number.</div><div class="field-error"></div></div>
            <div class="field"><label for="pw-r">Confirm new password</label><input class="input" id="pw-r" name="confirm" type="password" autocomplete="new-password"><div class="field-error"></div></div>
          </div>
          <div class="form-actions" style="margin-top:16px"><button class="btn btn-secondary" type="submit">Update password</button></div>
        </form>`}
        <div class="settings-row"><div><b>Log out</b><small>End your session on this device.</small></div>
          <button class="btn btn-secondary btn-sm" type="button" data-action="logout">Log out</button></div>
        <div class="settings-row"><div><b class="danger-text">Delete account</b><small>Permanently delete your account and every transaction, budget, goal and payment. This cannot be undone.</small></div>
          <button class="btn btn-soft-danger btn-sm" type="button" id="deleteAccount">Delete account</button></div>
      </section>
    </div>`;

    root.querySelectorAll('[data-theme-set]').forEach((b) => b.addEventListener('click', () => {
      FM.app.setTheme(b.dataset.themeSet);
      root.querySelectorAll('[data-theme-set]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
      api.post('api/profile.php?action=preferences', { theme: b.dataset.themeSet }).catch(() => {});
    }));
    root.querySelector('#setCompact').addEventListener('change', (e) => FM.app.setCollapsed(e.target.checked));
    root.querySelector('#setAlerts').addEventListener('change', (e) => savePrefs({ budgetAlerts: e.target.checked }, e.target.checked ? 'Budget alerts on' : 'Budget alerts off'));
    root.querySelector('#setRemind').addEventListener('change', (e) => savePrefs({ billReminderDays: Number(e.target.value) }, 'Reminder window updated'));
    root.querySelector('#setCurrency').addEventListener('change', (e) => savePrefs({ currency: e.target.value }, `Currency set to ${e.target.value}`));

    const clear = root.querySelector('#clearDemo');
    clear && clear.addEventListener('click', () => FM.app.clearDemo());
    const load = root.querySelector('#loadDemo');
    load && load.addEventListener('click', async () => {
      load.classList.add('loading');
      try { await api.post('api/profile.php?action=load_demo'); await FM.app.mutated(); ui.toast('Sample data loaded', { sub: 'Sample records are marked Sample' }); }
      catch (e) { load.classList.remove('loading'); ui.errorToast(e); }
    });

    const pw = root.querySelector('#pwForm');
    pw && pw.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(pw).entries());
      const errs = {};
      if (!d.currentPassword) errs.currentPassword = 'Enter your current password.';
      if (d.newPassword.length < 8 || !/[A-Za-z]/.test(d.newPassword) || !/\d/.test(d.newPassword)) errs.newPassword = 'Use at least 8 characters, with a letter and a number.';
      if (d.newPassword !== d.confirm) errs.confirm = 'The passwords do not match.';
      if (ui.showFieldErrors(pw, errs)) return;
      const btn = pw.querySelector('[type=submit]');
      btn.classList.add('loading');
      try { await api.post('api/profile.php?action=password', d); pw.reset(); ui.toast('Password updated'); }
      catch (err) { if (err.fields && Object.keys(err.fields).length) ui.showFieldErrors(pw, err.fields); else ui.errorToast(err); }
      finally { btn.classList.remove('loading'); }
    });

    root.querySelector('#deleteAccount').addEventListener('click', () => {
      ui.confirm({
        title: 'Delete your account?', danger: true, confirmLabel: 'Delete account',
        text: 'Your account and all of its records will be permanently deleted. This cannot be undone.',
        extra: p.isDemoAccount ? '' : `<div class="field" style="margin-top:16px"><label for="del-pw">Password</label><input class="input" id="del-pw" type="password" autocomplete="current-password"><div class="field-error"></div></div>`,
        action: async (r) => {
          const res = await api.post('api/profile.php?action=delete_account', { password: r.querySelector('#del-pw')?.value || '' });
          window.location.href = res.redirect || 'login.php';
        },
      });
    });
    u.refreshIcons();
  }

  return { title: 'Settings', render };
})();
