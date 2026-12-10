/* Transactions: search, filter, sort, paginate, CRUD, CSV export */
FM.pages.transactions = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w;
  const { esc, icon, money } = u;
  const PAGE = 12;
  const f = { q: '', type: '', category: '', preset: 'all', from: '', to: '', sort: { key: 'date', dir: 'desc' }, page: 1 };

  /** Allow other parts of the app (global search, category links) to pre-set filters. */
  function preset(opts) { Object.assign(f, { q: '', type: '', category: '', preset: 'all', from: '', to: '', page: 1 }, opts); }

  function range() {
    const today = S.state.today;
    switch (f.preset) {
      case 'month': return [`${S.state.month}-01`, S.monthEnd(S.state.month)];
      case '30d': return [u.addDays(today, -29), today];
      case '90d': return [u.addDays(today, -89), today];
      case 'custom': return [f.from || '0000-00-00', f.to || '9999-12-31'];
      default: return ['0000-00-00', '9999-12-31'];
    }
  }

  function filtered() {
    const [from, to] = range();
    const q = f.q.trim().toLowerCase();
    const rows = S.state.transactions.filter((t) =>
      (!f.type || t.type === f.type) &&
      (!f.category || t.category === f.category) &&
      t.date >= from && t.date <= to &&
      (!q || t.name.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q) || S.cat(t.category).label.toLowerCase().includes(q) || t.method.toLowerCase().includes(q) || String(t.amount).includes(q)));
    const { key, dir } = f.sort;
    const mul = dir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      let r = 0;
      if (key === 'amount') r = a.amount - b.amount;
      else if (key === 'name') r = a.name.localeCompare(b.name);
      else r = a.date.localeCompare(b.date) || a.id - b.id;
      return r * mul;
    });
    return rows;
  }

  function render(root) {
    const st = S.state;
    const catOpts = [
      `<optgroup label="Expenses">${S.expenseKeys().map((k) => `<option value="${k}" ${f.category === k ? 'selected' : ''}>${esc(S.cat(k).label)}</option>`).join('')}</optgroup>`,
      `<optgroup label="Income">${S.incomeKeys().map((k) => `<option value="${k}" ${f.category === k ? 'selected' : ''}>${esc(S.cat(k).label)}</option>`).join('')}</optgroup>`,
    ].join('');
    root.innerHTML = `<div class="page">
      ${FM.app.demoBanner()}
      <header class="page-head">
        <h1>Transactions</h1>
        <div class="actions">
          <button class="btn btn-secondary" type="button" data-export>${icon('download')} Export CSV</button>
          <button class="btn btn-primary" type="button" data-add-expense>${icon('plus')} Add transaction</button>
        </div>
      </header>
      <section aria-label="Transactions">
        <div class="toolbar">
          <div class="search">${icon('search')}<input type="search" id="txSearch" placeholder="Search description, note, category" value="${esc(f.q)}" aria-label="Search transactions"></div>
          <select class="select" id="txType" aria-label="Type"><option value="">All types</option><option value="income" ${f.type === 'income' ? 'selected' : ''}>Income</option><option value="expense" ${f.type === 'expense' ? 'selected' : ''}>Expenses</option></select>
          <select class="select" id="txCat" aria-label="Category"><option value="">All categories</option>${catOpts}</select>
          <select class="select" id="txPreset" aria-label="Date range">
            ${[['all', 'All time'], ['month', u.monthLabel(st.month)], ['30d', 'Last 30 days'], ['90d', 'Last 3 months'], ['custom', 'Custom range']].map(([v, l]) => `<option value="${v}" ${f.preset === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
          <span id="customRange" style="display:${f.preset === 'custom' ? 'contents' : 'none'}">
            <input class="input" type="date" id="txFrom" value="${esc(f.from)}" aria-label="From date">
            <input class="input" type="date" id="txTo" value="${esc(f.to)}" aria-label="To date">
          </span>
          <span class="grow"></span>
          <select class="select" id="txSort" aria-label="Sort">
            ${[['date:desc', 'Newest first'], ['date:asc', 'Oldest first'], ['amount:desc', 'Largest amount'], ['amount:asc', 'Smallest amount'], ['name:asc', 'Description A to Z'], ['name:desc', 'Description Z to A']].map(([v, l]) => `<option value="${v}" ${`${f.sort.key}:${f.sort.dir}` === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <p class="summary-line" id="txSummary" aria-live="polite" style="margin-bottom:16px"></p>
        <div id="txBody"></div>
        <div class="table-foot" id="txFoot"></div>
      </section>
    </div>`;

    const $ = (s) => root.querySelector(s);
    $('#txSearch').addEventListener('input', u.debounce((e) => { f.q = e.target.value; f.page = 1; renderTable(root); }, 150));
    $('#txType').addEventListener('change', (e) => { f.type = e.target.value; f.page = 1; renderTable(root); });
    $('#txCat').addEventListener('change', (e) => { f.category = e.target.value; f.page = 1; renderTable(root); });
    $('#txPreset').addEventListener('change', (e) => { f.preset = e.target.value; f.page = 1; $('#customRange').style.display = f.preset === 'custom' ? 'contents' : 'none'; renderTable(root); });
    $('#txFrom').addEventListener('change', (e) => { f.from = e.target.value; f.page = 1; renderTable(root); });
    $('#txTo').addEventListener('change', (e) => { f.to = e.target.value; f.page = 1; renderTable(root); });
    $('#txSort').addEventListener('change', (e) => { const [key, dir] = e.target.value.split(':'); f.sort = { key, dir }; renderTable(root); });
    $('[data-add-expense]').addEventListener('click', () => FM.forms.transaction(null, { type: 'expense' }));
    $('[data-export]').addEventListener('click', () => exportCsv());
    renderTable(root);
  }

  function exportCsv() {
    const [from, to] = range();
    const p = new URLSearchParams({ export: 'csv' });
    if (f.type) p.set('type', f.type);
    if (f.category) p.set('category', f.category);
    if (from !== '0000-00-00') p.set('from', from);
    if (to !== '9999-12-31') p.set('to', to);
    if (f.q.trim()) p.set('q', f.q.trim());
    window.location.href = `api/transactions.php?${p}`;
    ui.toast('Downloading CSV', { type: 'info', sub: 'Includes only the transactions that match your filters' });
  }

  function renderTable(root) {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    f.page = Math.min(f.page, pages);
    const slice = rows.slice((f.page - 1) * PAGE, f.page * PAGE);
    const inc = u.sum(rows.filter((r) => r.type === 'income'), (r) => r.amount);
    const exp = u.sum(rows.filter((r) => r.type === 'expense'), (r) => r.amount);
    root.querySelector('#txSummary').innerHTML = `<span><b class="num">${rows.length}</b> transaction${rows.length === 1 ? '' : 's'}</span><span>Income <b class="num">+${money(inc)}</b></span><span>Spent <b class="num">−${money(exp)}</b></span><span>Net <b class="num" style="${inc - exp < 0 ? 'color:var(--danger)' : ''}">${money(inc - exp, { sign: true })}</b></span>`;

    const body = root.querySelector('#txBody');
    const foot = root.querySelector('#txFoot');
    const anyFilter = f.q || f.type || f.category || f.preset !== 'all';
    if (!S.state.transactions.length) {
      body.innerHTML = `<div class="empty-block">${ui.empty({ title: 'No transactions yet', text: 'Add your allowance, canteen bills and metro rides. Totals, budgets and charts update as you go.', action: 'Add transaction', actionAttr: 'data-first' })}</div>`;
      body.querySelector('[data-first]').addEventListener('click', () => FM.forms.transaction());
      foot.style.display = 'none';
    } else if (!rows.length) {
      body.innerHTML = `<div class="empty-block">${ui.empty({ title: 'No matching transactions', text: 'Try a different search or change the filters.', action: anyFilter ? 'Clear filters' : '', actionAttr: 'data-clear', secondary: true })}</div>`;
      const cl = body.querySelector('[data-clear]');
      cl && cl.addEventListener('click', () => { preset({}); render(root); });
      foot.style.display = 'none';
    } else {
      body.innerHTML = w.txnTable(slice, f.sort);
      foot.style.display = '';
      const btns = [];
      const from = Math.max(1, Math.min(f.page - 2, pages - 4));
      for (let p = from; p <= Math.min(pages, from + 4); p++) btns.push(`<button type="button" data-page="${p}" class="${p === f.page ? 'active' : ''}" ${p === f.page ? 'aria-current="page"' : ''}>${p}</button>`);
      foot.innerHTML = `<span>${(f.page - 1) * PAGE + 1} to ${Math.min(f.page * PAGE, rows.length)} of ${rows.length}</span>
        <div class="pager" role="navigation" aria-label="Pages"><button type="button" data-page="${f.page - 1}" ${f.page === 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevron-left')}</button>${btns.join('')}<button type="button" data-page="${f.page + 1}" ${f.page === pages ? 'disabled' : ''} aria-label="Next page">${icon('chevron-right')}</button></div>`;
      foot.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => { f.page = Number(b.dataset.page); renderTable(root); root.querySelector('section').scrollIntoView({ block: 'start' }); }));
      body.querySelectorAll('th[data-sort]').forEach((th) => th.addEventListener('click', () => {
        const key = th.dataset.sort;
        f.sort = f.sort.key === key ? { key, dir: f.sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' };
        root.querySelector('#txSort').value = `${f.sort.key}:${f.sort.dir}`;
        renderTable(root);
      }));
    }
    u.refreshIcons();
  }

  return { title: 'Transactions', render, preset };
})();
