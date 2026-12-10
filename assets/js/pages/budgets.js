/* Budgets: monthly category limits with warning states */
FM.pages.budgets = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w;
  const { esc, icon, money } = u;

  function render(root) {
    const st = S.state, m = st.month;
    const list = S.budgetStatus(m).sort((a, b) => b.pct - a.pct);
    const totalBudget = u.sum(list, (b) => b.amount);
    const totalSpent = u.sum(list, (b) => b.spent);
    const over = list.filter((b) => b.status === 'over').length;
    const warn = list.filter((b) => b.status === 'warn').length;
    const ok = list.length - over - warn;
    const isNow = S.isCurrentMonth(m);
    const dayPct = isNow ? (Number(st.today.slice(8, 10)) / u.daysInMonth(m)) * 100 : 100;
    const overallPct = u.pct(totalSpent, totalBudget);
    const budgeted = new Set(list.map((b) => b.category));
    const unbudgeted = S.categoryBreakdown(m).filter((c) => !budgeted.has(c.key));

    const daysLeft = u.daysInMonth(m) - Number(st.today.slice(8, 10)) + 1;
    const counts = [ok ? `${ok} on track` : '', warn ? `${warn} near the limit` : '', over ? `${over} over` : ''].filter(Boolean).join(', ');
    const paceText = !isNow ? 'Month closed.' : overallPct <= dayPct
      ? `${Math.round(dayPct)}% of the month has passed and ${Math.round(overallPct)}% of the budget is used.`
      : `${Math.round(overallPct)}% of the budget is used with ${Math.round(100 - dayPct)}% of the month left.`;
    const spareCats = unbudgeted.filter((c) => c.amount > 0 || list.length);

    root.innerHTML = `<div class="page">
      <header class="page-head">
        <div><h1>Budgets</h1><p class="page-meta">${u.monthLabel(m)}</p></div>
        <div class="actions"><button class="btn btn-primary" type="button" data-new>${icon('plus')} New budget</button></div>
      </header>

      ${list.length ? `
      <section class="budget-overview" aria-label="Total for ${esc(u.monthLabel(m))}">
        <p class="summary-line"><span><b class="num">${money(Math.round(totalSpent))}</b> of <b class="num">${money(totalBudget)}</b> spent</span>
          <span><b class="num" style="${totalBudget - totalSpent < 0 ? 'color:var(--danger)' : ''}">${money(Math.round(Math.abs(totalBudget - totalSpent)))}</b> ${totalBudget - totalSpent < 0 ? 'over' : 'left'}</span>
          ${isNow ? `<span>${daysLeft} day${daysLeft === 1 ? '' : 's'} left in ${u.monthName(m)}</span>` : ''}<span>${counts}</span></p>
        <div class="budget-track">${w.progress(overallPct, overallPct > 100 ? 'over' : overallPct >= 80 ? 'warn' : '', 'lg')}
          ${isNow ? `<span class="today-mark" style="left:calc(${dayPct.toFixed(1)}% - 1px)" title="Today"></span>` : ''}</div>
        <p class="f-meta">${paceText}${isNow ? ' The vertical mark shows today.' : ''}</p>
      </section>

      <section aria-labelledby="h-limits">
        <div class="section-head"><h2 id="h-limits">Category limits</h2></div>
        <div class="table-wrap"><table class="table stack">
          <thead><tr><th>Category</th><th class="right">Spent</th><th class="right">Limit</th><th>Used</th><th class="right">${isNow ? 'Projected' : 'Final'}</th><th>Status</th><th class="right"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>${list.map(row).join('')}</tbody>
        </table></div>
      </section>` : `<div class="empty-block">${ui.empty({ title: 'No budgets yet', text: 'Pick a category such as Food or Transport and set a monthly limit. You get a notification at 80% and when you go over.', action: 'Create budget', actionAttr: 'data-new' })}</div>`}

      ${spareCats.length ? `
      <section class="mt" aria-labelledby="h-unbudgeted">
        <div class="section-head"><div><h2 id="h-unbudgeted">Categories without a limit</h2></div></div>
        <div class="list">${spareCats.map((c) => `<div class="row">
          <div class="row-main"><span class="cat-label">${w.catDot(c.key)}${esc(c.label)}</span></div>
          <span class="muted num">${c.amount ? `${money(Math.round(c.amount))} spent in ${u.monthName(m)}` : 'Nothing spent'}</span>
          <button class="btn btn-secondary btn-sm" type="button" data-suggest="${c.key}">Set limit</button></div>`).join('')}</div>
      </section>` : ''}
    </div>`;

    root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => FM.forms.budget()));
    root.querySelectorAll('[data-suggest]').forEach((b) => b.addEventListener('click', () => FM.forms.budget(null, b.dataset.suggest)));
    root.querySelectorAll('[data-edit-budget]').forEach((b) => b.addEventListener('click', () => FM.forms.budget(st.budgets.find((x) => x.id === Number(b.dataset.editBudget)))));
    root.querySelectorAll('[data-del-budget]').forEach((b) => b.addEventListener('click', () => FM.forms.deleteBudget(st.budgets.find((x) => x.id === Number(b.dataset.delBudget)))));
    root.querySelectorAll('[data-view-cat]').forEach((b) => b.addEventListener('click', () => { FM.pages.transactions.preset({ category: b.dataset.viewCat, preset: 'month' }); location.hash = '#/transactions'; }));
    u.refreshIcons();
    w.animateBars(root);
  }

  function row(b) {
    const isNow = S.isCurrentMonth();
    let st;
    if (b.status === 'over') st = { cls: 'danger', icon: 'triangle-alert', label: `${money(Math.round(-b.remaining))} over` };
    else if (b.status === 'warn') st = { cls: 'warning', icon: 'circle-alert', label: `${money(Math.round(b.remaining))} left` };
    else if (isNow && b.projected > b.amount) st = { cls: 'warning', icon: 'trending-up', label: 'On pace to go over' };
    else st = { cls: 'neutral', icon: 'check', label: isNow ? 'On track' : 'Within limit' };
    const cls = b.status === 'over' ? 'over' : b.status === 'warn' ? 'warn' : '';
    return `<tr>
      <td class="primary" data-label="Category"><span class="cat-label">${w.catDot(b.category)}${esc(b.label)}</span>${w.sampleTag(b.isDemo)}</td>
      <td class="right num" data-label="Spent">${money(Math.round(b.spent))}</td>
      <td class="right num" data-label="Limit">${money(b.amount)}</td>
      <td data-label="Used"><div class="used-cell">${w.progress(b.pct, cls)}<span class="num">${Math.round(b.pct)}%</span></div></td>
      <td class="right num" data-label="${isNow ? 'Projected' : 'Final'}">${money(Math.round(b.projected))}</td>
      <td data-label="Status">${w.status(st)}</td>
      <td class="actions-cell"><div class="row-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-view-cat="${b.category}">Transactions</button>
        <button class="icon-btn sm" type="button" data-edit-budget="${b.id}" aria-label="Edit ${esc(b.label)} budget" title="Edit">${icon('pencil')}</button>
        <button class="icon-btn sm" type="button" data-del-budget="${b.id}" aria-label="Delete ${esc(b.label)} budget" title="Delete">${icon('trash-2')}</button>
      </div></td></tr>`;
  }

  return { title: 'Budgets', render };
})();
