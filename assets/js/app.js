/* financeme app shell: router, sidebar, top bar, search, month picker, notifications, theme */
FM.app = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w, api = FM.api;
  const { esc, icon, money, $, $$ } = u;
  const ROUTES = ['overview', 'transactions', 'budgets', 'goals', 'recurring', 'analytics', 'profile', 'settings'];
  const appEl = $('#app');
  const content = $('#content');
  let route = null;

  /* ---------- routing ---------- */
  function currentRoute() {
    const r = (location.hash.replace(/^#\/?/, '') || 'overview').split('?')[0];
    return ROUTES.includes(r) ? r : 'overview';
  }
  function renderPage(scrollTop = false) {
    const next = currentRoute();
    const changed = next !== route;
    route = next;
    FM.charts.destroyAll();
    ui.closeDropdowns();
    $$('[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === route));
    $$('.nav-link[data-route]').forEach((a) => a.setAttribute('aria-current', a.dataset.route === route ? 'page' : 'false'));
    document.title = `${FM.pages[route].title} · financeme`;
    appEl.dataset.route = route;
    try {
      FM.pages[route].render(content);
    } catch (e) {
      console.error(e);
      content.innerHTML = `<div class="page">${ui.empty({ title: 'This page could not be displayed', text: 'Reload the page to try again. Your data is not affected.', action: 'Reload page', actionAttr: 'data-reload', error: true, secondary: true })}</div>`;
      content.querySelector('[data-reload]').addEventListener('click', () => location.reload());
      u.refreshIcons();
    }
    if (changed || scrollTop) window.scrollTo({ top: 0 });
    appEl.classList.remove('nav-open');
  }
  window.addEventListener('hashchange', () => { renderPage(true); renderShell(); });

  /** Call after any create/update/delete: reload data from the server and redraw. */
  async function mutated() {
    try { await S.refresh(); } catch (e) { ui.errorToast(e); return; }
    renderShell();
    renderPage(false);
  }

  /* ---------- shell ---------- */
  function renderShell() {
    const st = S.state, p = st.user;
    $('#monthLabel').innerHTML = `<span class="mp-label">${u.monthName(st.month)} </span><span class="mp-short">${u.monthName(st.month, true)} </span>${st.month.slice(0, 4)}`;
    $('#topName').textContent = p.name;
    $('#ddName').textContent = p.name;
    $('#ddUni').textContent = p.isDemoAccount ? 'Demo account' : p.email;
    $('#sidebarName').textContent = p.name;
    $('#sidebarUni').textContent = p.isDemoAccount ? 'Demo account' : (p.university || p.email);
    const av = (el, cls) => { el.outerHTML = w.avatar(p, cls).replace('<span class="avatar', `<span id="${el.id}" class="avatar`); };
    av($('#topAvatar'), 'sm');
    const sa = $('#sidebarAvatar');
    sa.innerHTML = p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : esc(u.initials(p.name));

    // overdue/due-soon badge
    const urgent = st.recurring.filter((r) => ['overdue', 'soon'].includes(S.billStatus(r).key)).length;
    const badge = $('#navBillBadge');
    badge.hidden = !urgent;
    badge.textContent = urgent;
    badge.setAttribute('aria-label', `${urgent} due soon or overdue`);

    renderNotifications();
    updateThemeIcon();
    u.refreshIcons();
  }

  function demoBanner() {
    const st = S.state;
    if (!st.hasDemo) return '';
    const demo = st.user.isDemoAccount;
    return `<div class="notice" role="note">${icon('info')}
      <div class="n-text">${demo ? '<b>Demo account.</b> Everything here is sample data and is deleted when you log out.' : '<b>Sample data is loaded.</b> Records marked Sample are not yours. Clear them when you start tracking your own money.'}</div>
      ${demo ? '' : `<button class="btn btn-secondary btn-sm" type="button" onclick="FM.app.clearDemo()">Clear sample data</button>`}</div>`;
  }
  async function clearDemo() {
    const ok = await ui.confirm({ title: 'Clear sample data?', text: 'Sample transactions, budgets, goals and payments will be deleted. Records you added stay.', confirmLabel: 'Clear sample data', danger: true, action: () => api.post('api/profile.php?action=clear_demo') });
    if (ok) { await mutated(); ui.toast('Sample data cleared'); }
  }

  /* ---------- notifications ---------- */
  const dismissed = () => new Set(JSON.parse(localStorage.getItem('fm-dismissed') || '[]'));
  function renderNotifications() {
    const d = dismissed();
    const all = S.notifications();
    const list = all.filter((n) => !d.has(n.id));
    $('#notifDot').hidden = !list.length;
    $('#notifCount').textContent = list.length;
    const toneCls = { red: 'n-danger', amber: 'n-warning', green: 'n-success' };
    $('#notifList').innerHTML = list.length ? list.map((n) => `<div class="notif" data-route-to="${n.route}" data-nid="${esc(n.id)}">
        ${icon(n.icon, toneCls[n.tone] || 'n-neutral')}<div style="flex:1;min-width:0"><b>${esc(n.title)}</b><small>${esc(n.text)}</small></div>
        <button class="icon-btn sm" type="button" data-dismiss="${esc(n.id)}" aria-label="Dismiss" title="Dismiss">${icon('x')}</button></div>`).join('')
      : ui.empty({ title: 'No notifications', text: 'Budget alerts and bill reminders appear here.', small: true });
    u.refreshIcons();
  }
  $('#notifList').addEventListener('click', (e) => {
    const dis = e.target.closest('[data-dismiss]');
    if (dis) {
      e.stopPropagation();
      const d = dismissed(); d.add(dis.dataset.dismiss);
      localStorage.setItem('fm-dismissed', JSON.stringify([...d].slice(-200)));
      renderNotifications();
      return;
    }
    const n = e.target.closest('[data-route-to]');
    if (n) { ui.closeDropdowns(); location.hash = '#/' + n.dataset.routeTo; }
  });
  $('#notifBtn').addEventListener('click', (e) => { e.stopPropagation(); ui.toggleDropdown($('#notifPanel'), e.currentTarget); });
  $('#profileBtn').addEventListener('click', (e) => { e.stopPropagation(); ui.toggleDropdown($('#profileMenu'), e.currentTarget); });

  /* ---------- month picker ---------- */
  let pickerYear = null;
  function renderMonthMenu() {
    const st = S.state;
    const cur = u.monthKey(st.today);
    const first = st.transactions.length ? st.transactions[st.transactions.length - 1].date.slice(0, 7) : cur;
    pickerYear = pickerYear || Number(st.month.slice(0, 4));
    const minYear = Number(first.slice(0, 4)) - 1;
    $('#monthMenu').innerHTML = `<div class="month-menu-head">
         <button class="icon-btn sm" type="button" data-y="-1" ${pickerYear <= minYear ? 'disabled' : ''} aria-label="Previous year">${icon('chevron-left')}</button>
        <span>${pickerYear}</span>
         <button class="icon-btn sm" type="button" data-y="1" ${pickerYear >= Number(cur.slice(0, 4)) ? 'disabled' : ''} aria-label="Next year">${icon('chevron-right')}</button></div>
      <div class="month-grid">${u.MON.map((mn, i) => { const k = `${pickerYear}-${String(i + 1).padStart(2, '0')}`; return `<button type="button" data-m="${k}" class="${k === st.month ? 'sel' : ''} ${k === cur ? 'now' : ''}" ${k > cur ? 'disabled' : ''}>${mn}</button>`; }).join('')}</div>
      <button class="btn btn-secondary btn-sm btn-block" type="button" data-m="${cur}" style="margin-top:8px">Go to current month</button>`;
    u.refreshIcons();
  }
  $('#monthBtn').addEventListener('click', (e) => { e.stopPropagation(); pickerYear = Number(S.state.month.slice(0, 4)); renderMonthMenu(); ui.toggleDropdown($('#monthMenu'), e.currentTarget); });
  $('#monthMenu').addEventListener('click', (e) => {
    e.stopPropagation();
    const y = e.target.closest('[data-y]');
    if (y) { pickerYear += Number(y.dataset.y); renderMonthMenu(); return; }
    const m = e.target.closest('[data-m]');
    if (m) {
      S.setMonth(m.dataset.m);
      ui.closeDropdowns();
      renderShell();
      renderPage(false);
      if (!['overview', 'budgets', 'analytics', 'transactions'].includes(route)) ui.toast(`Viewing ${u.monthLabel(m.dataset.m)}`, { type: 'info', sub: 'Applies to Overview, Budgets and Analytics' });
    }
  });

  /* ---------- global search ---------- */
  const input = $('#searchInput'), results = $('#searchResults');
  let active = -1;
  function searchItems(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    const st = S.state;
    const pages = ROUTES.filter((r) => FM.pages[r].title.toLowerCase().includes(q)).map((r) => ({ group: 'Pages', icon: 'arrow-right', title: FM.pages[r].title, sub: 'Go to page', go: () => (location.hash = '#/' + r) }));
    const tx = st.transactions.filter((t) => t.name.toLowerCase().includes(q) || S.cat(t.category).label.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q)).slice(0, 6)
      .map((t) => ({ group: 'Transactions', html: w.catDot(t.category), title: t.name, sub: `${u.fmtDate(t.date, { year: true })} · ${S.cat(t.category).label}`, right: w.amount(t), go: () => FM.forms.transaction(t) }));
    const goals = st.goals.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 3).map((g) => ({ group: 'Goals', icon: g.icon, title: g.name, sub: `${money(g.saved)} of ${money(g.target)}`, go: () => (location.hash = '#/goals') }));
    const bills = st.recurring.filter((r) => r.name.toLowerCase().includes(q)).slice(0, 3).map((r) => ({ group: 'Recurring', icon: 'calendar-clock', title: r.name, sub: u.relativeDue(r.nextDue), go: () => (location.hash = '#/recurring') }));
    const all = [...pages, ...tx, ...goals, ...bills];
    if (tx.length) all.push({ group: 'Transactions', icon: 'search', title: `Show all results for "${q}"`, sub: 'Opens Transactions', go: () => { FM.pages.transactions.preset({ q }); location.hash = '#/transactions'; if (route === 'transactions') renderPage(); } });
    return all;
  }
  let items = [];
  function drawResults() {
    items = searchItems(input.value);
    if (!input.value.trim()) { results.hidden = true; return; }
    let lastGroup = null;
    results.innerHTML = items.length ? items.map((it, i) => {
      const head = it.group !== lastGroup ? `<div class="search-group">${esc(it.group)}</div>` : '';
      lastGroup = it.group;
      return `${head}<div class="search-item ${i === active ? 'active' : ''}" data-i="${i}">${it.html || icon(it.icon)}
        <div class="si-main"><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></div>${it.right ? `<span>${it.right}</span>` : ''}</div>`;
    }).join('') : `<div class="search-empty">No results for "${esc(input.value)}"</div>`;
    results.hidden = false;
    u.refreshIcons();
  }
  function pick(i) {
    const it = items[i];
    if (!it) return;
    results.hidden = true; input.value = ''; input.blur();
    $('#topbar').classList.remove('search-open');
    it.go();
  }
  input.addEventListener('input', () => { active = -1; drawResults(); });
  input.addEventListener('focus', drawResults);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); drawResults(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); drawResults(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(active >= 0 ? active : items.length - 1); }
    else if (e.key === 'Escape') { results.hidden = true; input.blur(); $('#topbar').classList.remove('search-open'); }
  });
  results.addEventListener('mousedown', (e) => { const r = e.target.closest('[data-i]'); if (r) { e.preventDefault(); pick(Number(r.dataset.i)); } });
  input.addEventListener('blur', () => setTimeout(() => { results.hidden = true; $('#topbar').classList.remove('search-open'); }, 120));
  $('#searchToggle').addEventListener('click', () => { $('#topbar').classList.add('search-open'); input.focus(); });
  $('#searchKbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

  /* ---------- theme ---------- */
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(pref) {
    const dark = pref === 'dark' || (pref === 'system' && mq.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    updateThemeIcon();
    if (route) renderPage(false); // re-draw charts with new palette
  }
  function setTheme(pref) { localStorage.setItem('fm-theme', pref); applyTheme(pref); }
  function updateThemeIcon() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const b = $('#themeToggle');
    b.innerHTML = icon(dark ? 'sun' : 'moon');
    b.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    b.setAttribute('aria-label', b.title);
    u.refreshIcons();
  }
  $('#themeToggle').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    setTheme(next);
    api.post('api/profile.php?action=preferences', { theme: next }).catch(() => {});
  });
  mq.addEventListener('change', () => { if ((localStorage.getItem('fm-theme') || 'system') === 'system') applyTheme('system'); });

  /* ---------- sidebar ---------- */
  function setCollapsed(on) {
    appEl.classList.toggle('collapsed', on);
    localStorage.setItem('fm-collapsed', on ? '1' : '0');
    setTimeout(() => FM.charts && Object.values(Chart.instances || {}).forEach((c) => c.resize()), 50);
  }
  if (document.documentElement.classList.contains('pre-collapsed')) appEl.classList.add('collapsed');
  $('#collapseBtn').addEventListener('click', () => setCollapsed(!appEl.classList.contains('collapsed')));
  $('#menuBtn').addEventListener('click', () => appEl.classList.add('nav-open'));
  $('#moreBtn').addEventListener('click', () => appEl.classList.add('nav-open'));
  $('#scrim').addEventListener('click', () => appEl.classList.remove('nav-open'));

  /* ---------- global actions ---------- */
  $('#fab').addEventListener('click', () => FM.forms.transaction());
  document.addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit-txn]');
    if (edit) { const t = S.state.transactions.find((x) => x.id === Number(edit.dataset.editTxn)); t && FM.forms.transaction(t); return; }
    const del = e.target.closest('[data-del-txn]');
    if (del) { const t = S.state.transactions.find((x) => x.id === Number(del.dataset.delTxn)); t && FM.forms.deleteTransaction(t); return; }
    const act = e.target.closest('[data-action]');
    if (act && act.dataset.action === 'logout') { e.preventDefault(); logout(); }
    if (act && act.dataset.action === 'export-csv') { ui.closeDropdowns(); window.location.href = 'api/transactions.php?export=csv'; }
  });
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (innerWidth <= 760) $('#topbar').classList.add('search-open'); input.focus(); input.select(); }
    else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'n' && !$('#modals').children.length) { e.preventDefault(); FM.forms.transaction(); }
    else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement.matches('.row[data-edit-txn], th[data-sort]')) { e.preventDefault(); document.activeElement.click(); }
  });

  async function logout() {
    const demo = S.state.user && S.state.user.isDemoAccount;
    if (demo) {
      const ok = await ui.confirm({ title: 'Log out of the demo?', text: 'The demo account and its sample data will be deleted.', confirmLabel: 'Log out' });
      if (!ok) return;
    }
    try { const r = await api.post('api/auth.php?action=logout'); window.location.href = r.redirect || 'login.php'; }
    catch (e) { window.location.href = 'login.php'; }
  }

  /* ---------- boot ---------- */
  async function boot() {
    try {
      await S.load();
      const pref = localStorage.getItem('fm-theme') || S.state.user.preferences.theme || 'system';
      if (!localStorage.getItem('fm-theme')) localStorage.setItem('fm-theme', pref);
      document.documentElement.setAttribute('data-theme', pref === 'dark' || (pref === 'system' && mq.matches) ? 'dark' : 'light');
      renderShell();
      renderPage(true);
    } catch (e) {
      if (e.status === 401) return;
      content.innerHTML = `<div class="page">${ui.empty({ title: 'Your data could not be loaded', text: e.message || 'Check your connection, then try again.', action: 'Try again', actionAttr: 'data-reload', error: true, secondary: true })}</div>`;
      content.querySelector('[data-reload]').addEventListener('click', () => location.reload());
      u.refreshIcons();
    }
  }
  u.refreshIcons();
  boot();

  return { mutated, demoBanner, clearDemo, setTheme, setCollapsed, renderPage };
})();
