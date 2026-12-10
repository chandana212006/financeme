/* Savings goals: create, contribute, withdraw, track */
FM.pages.goals = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w;
  const { esc, icon, money } = u;

  function render(root) {
    const st = S.state;
    const goals = st.goals.map((g) => ({ g, i: S.goalInfo(g) }));
    const active = goals.filter((x) => !x.i.done);
    const done = goals.filter((x) => x.i.done);
    const saved = S.totalSaved();
    const target = u.sum(active, (x) => x.g.target);
    const activeSaved = u.sum(active, (x) => x.g.saved);
    const overall = target ? Math.round(u.pct(activeSaved, target)) : 0;

    root.innerHTML = `<div class="page">
      <header class="page-head">
        <h1>Savings goals</h1>
        <div class="actions"><button class="btn btn-primary" type="button" data-new>${icon('plus')} New goal</button></div>
      </header>

      ${goals.length ? `<p class="summary-line" style="margin-bottom:32px">
        <span><b class="num">${money(saved)}</b> saved in total</span>
        ${active.length ? `<span><b class="num">${money(activeSaved)}</b> of <b class="num">${money(target)}</b> across ${active.length} active goal${active.length === 1 ? '' : 's'} (${overall}%)</span>` : ''}
        ${done.length ? `<span>${done.length} completed</span>` : ''}</p>` : ''}

      <section aria-labelledby="h-active">
        <div class="section-head"><h2 id="h-active">Active</h2></div>
        ${active.length ? `<div class="list">${active.map(goalRow).join('')}</div>`
          : `<div class="empty-block">${ui.empty({ title: done.length ? 'No active goals' : 'No savings goals yet', text: 'Set a target amount and an optional date. Each goal shows how much to set aside per month.', action: 'Create goal', actionAttr: 'data-new', secondary: !!done.length })}</div>`}
      </section>

      ${done.length ? `<section class="mt" aria-labelledby="h-done">
        <div class="section-head"><h2 id="h-done">Completed</h2></div>
        <div class="list">${done.map(({ g }) => `<div class="row">
          <div class="row-main"><span class="row-title">${esc(g.name)}${w.sampleTag(g.isDemo)}</span>
            <span class="row-sub">${money(g.target)} saved${g.completedAt ? ` · completed ${u.fmtDate(g.completedAt.slice(0, 10), { year: true })}` : ''}</span></div>
          <button class="btn btn-ghost btn-sm" type="button" data-history="${g.id}">History</button>
          <button class="icon-btn sm" type="button" data-delete="${g.id}" aria-label="Delete ${esc(g.name)}" title="Delete">${icon('trash-2')}</button>
        </div>`).join('')}</div>
      </section>` : ''}
    </div>`;

    const find = (id) => st.goals.find((g) => g.id === Number(id));
    root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => FM.forms.goal()));
    root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => FM.forms.contribute(find(b.dataset.add))));
    root.querySelectorAll('[data-withdraw]').forEach((b) => b.addEventListener('click', () => { ui.closeDropdowns(); FM.forms.contribute(find(b.dataset.withdraw), true); }));
    root.querySelectorAll('[data-history]').forEach((b) => b.addEventListener('click', () => { ui.closeDropdowns(); FM.forms.goalHistory(find(b.dataset.history)); }));
    root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => { ui.closeDropdowns(); FM.forms.goal(find(b.dataset.edit)); }));
    root.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => { ui.closeDropdowns(); FM.forms.deleteGoal(find(b.dataset.delete)); }));
    root.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); ui.toggleDropdown(b.nextElementSibling, b); }));
    u.refreshIcons();
    w.animateBars(root);
  }

  function goalRow({ g, i }) {
    let pace;
    if (i.daysLeft !== null && i.daysLeft < 0) pace = `<span class="status danger">Target date passed</span>`;
    else if (i.perMonth !== null) pace = `${money(Math.ceil(i.perMonth))} a month needed${i.onTrack ? '' : ' · <span class="status warning">behind pace</span>'}`;
    else pace = `No target date${i.recentPace > 0 ? ` · ${money(Math.round(i.recentPace))} a month recently` : ''}`;
    const dl = !g.deadline ? '<span class="subtle">No date</span>'
      : i.daysLeft < 0 ? `<span class="status danger">${u.fmtDate(g.deadline, { year: true })}</span>`
      : i.daysLeft <= 30 ? `<span class="status warning">${i.daysLeft} day${i.daysLeft === 1 ? '' : 's'} left</span>`
      : `<span class="muted">${u.fmtDate(g.deadline, { year: true })}</span>`;
    return `<div class="goal-row">
      <div><div class="goal-name">${icon(g.icon)}<b>${esc(g.name)}</b>${w.sampleTag(g.isDemo)}</div><div class="goal-sub">${pace}${g.deadline ? `<span class="goal-sub-date"> · target ${u.fmtDate(g.deadline, { year: true })}</span>` : ''}</div></div>
      <div class="goal-prog"><div class="meter-top"><span><b class="num">${money(g.saved)}</b> of ${money(g.target)}</span><span class="num">${Math.round(i.pct)}%</span></div>${w.progress(i.pct)}</div>
      <div class="goal-deadline">${dl}</div>
      <div class="goal-actions">
        <button class="btn btn-secondary btn-sm" type="button" data-add="${g.id}">Add money</button>
        <button class="icon-btn sm" type="button" data-menu aria-label="More actions for ${esc(g.name)}" aria-haspopup="true">${icon('ellipsis')}</button>
        <div class="dropdown">
          <button class="dd-item" type="button" data-history="${g.id}">${icon('history')} History</button>
          <button class="dd-item" type="button" data-withdraw="${g.id}" ${g.saved <= 0 ? 'disabled' : ''}>${icon('minus')} Withdraw</button>
          <button class="dd-item" type="button" data-edit="${g.id}">${icon('pencil')} Edit goal</button>
          <div class="dd-sep"></div>
          <button class="dd-item danger" type="button" data-delete="${g.id}">${icon('trash-2')} Delete goal</button>
        </div>
      </div>
    </div>`;
  }

  return { title: 'Savings goals', render };
})();
