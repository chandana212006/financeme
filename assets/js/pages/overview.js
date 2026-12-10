/* Overview dashboard */
FM.pages.overview = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w, ch = FM.charts;
  const { esc, icon, money } = u;
  let view = sessionStorage.getItem('fm-spend-view') || 'daily';
  let compare = sessionStorage.getItem('fm-spend-compare') !== '0';
  let txFilter = 'all';

  function render(root) {
    const st = S.state, m = st.month, prev = u.addMonths(m, -1);
    const tip = S.insight();
    const isNow = S.isCurrentMonth(m);

    root.innerHTML = `<div class="page">
      ${FM.app.demoBanner()}
      <header class="page-head">
        <div><h1>Overview</h1><p class="page-meta">${isNow ? '' : `${u.monthLabel(m)}. `}${esc(tip.text)}</p></div>
        <div class="actions"><button class="btn btn-primary" type="button" data-add-txn>${icon('plus')} Add transaction</button></div>
      </header>

      <section class="figures" aria-label="${esc(u.monthLabel(m))} summary">
        ${w.figure({ id: 'kpiBalance', label: 'Balance' })}
        ${w.figure({ id: 'kpiIncome', label: `Income in ${u.monthName(m)}` })}
        ${w.figure({ id: 'kpiExpense', label: `Spent in ${u.monthName(m)}` })}
        ${w.figure({ id: 'kpiAvail', label: 'Available to spend' })}
      </section>

      <div class="cols cols-2-1 mt">
        <section aria-labelledby="h-spend">
          <div class="section-head">
            <div><h2 id="h-spend">Spending</h2><div class="meta" id="spendSub"></div></div>
            <div class="section-actions">
              <label class="check-inline"><input type="checkbox" id="cmpToggle" ${compare ? 'checked' : ''}> Compare</label>
              ${ui.segmented([['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']], view, 'view')}
            </div>
          </div>
          <div class="legend-inline" id="spendLegend"></div>
          <div class="chart-box"><canvas id="spendChart" role="img" aria-label="Spending chart"></canvas></div>
        </section>

        <section aria-labelledby="h-cats">
          <div class="section-head"><div><h2 id="h-cats">Categories</h2><div class="meta">${u.monthLabel(m)}</div></div>
            <a class="link-btn" href="#/analytics">Analytics</a></div>
          <div id="catsBody"></div>
        </section>
      </div>

      <div class="cols cols-2-1 mt">
        <section aria-labelledby="h-recent">
          <div class="section-head">
            <h2 id="h-recent">Recent transactions</h2>
            <div class="section-actions">
              ${ui.segmented([['all', 'All'], ['income', 'Income'], ['expense', 'Expenses']], txFilter, 'tx')}
              <a class="link-btn" href="#/transactions">View all</a>
            </div>
          </div>
          <div id="recentList"></div>
        </section>

        <section aria-labelledby="h-bills">
          <div class="section-head"><div><h2 id="h-bills">Upcoming payments</h2><div class="meta" id="billSub"></div></div>
            <a class="link-btn" href="#/recurring">Manage</a></div>
          <div id="billList"></div>
        </section>
      </div>

      <div class="cols cols-1-1 mt">
        <section aria-labelledby="h-goals">
          <div class="section-head"><div><h2 id="h-goals">Savings goals</h2><div class="meta">${money(S.totalSaved())} saved</div></div>
            <a class="link-btn" href="#/goals">All goals</a></div>
          <div id="goalList"></div>
        </section>
        <section aria-labelledby="h-budgets">
          <div class="section-head"><div><h2 id="h-budgets">Budgets</h2><div class="meta">${u.monthLabel(m)}</div></div>
            <a class="link-btn" href="#/budgets">All budgets</a></div>
          <div id="budgetList"></div>
        </section>
      </div>
    </div>`;

    renderKpis(m, prev);
    renderSpend();
    renderCats(m);
    renderRecent();
    renderBills();
    renderGoals();
    renderBudgets(m);

    ui.bindSegmented(root, (name, v) => {
      if (name === 'view') { view = v; sessionStorage.setItem('fm-spend-view', v); renderSpend(); }
      if (name === 'tx') { txFilter = v; renderRecent(); }
    });
    root.querySelector('#cmpToggle').addEventListener('change', (e) => { compare = e.target.checked; sessionStorage.setItem('fm-spend-compare', compare ? '1' : '0'); renderSpend(); });
    root.querySelector('[data-add-txn]').addEventListener('click', () => FM.forms.transaction());
    u.refreshIcons();
    w.animateBars(root);
  }

  function renderKpis(m, prev) {
    const t = S.totals(m), tp = S.totals(prev);
    const bal = S.balanceForMonth(m), balPrev = S.balanceForMonth(prev);
    const av = S.available(m);
    const isNow = S.isCurrentMonth(m);
    const set = (id, value, meta, negative = false) => {
      const el = document.getElementById(id);
      u.animateNumber(el.querySelector('.f-value'), value);
      el.querySelector('.f-value').classList.toggle('negative', negative);
      el.querySelector('[data-meta]').innerHTML = meta;
    };
    const saved = S.totalSaved();
    set('kpiBalance', bal, `${u.deltaBadge(u.delta(bal, balPrev))}vs ${u.monthName(prev, true)}${saved ? ` · ${money(saved)} in goals` : ''}`, bal < 0);
    set('kpiIncome', t.income, `${u.deltaBadge(u.delta(t.income, tp.income))}vs ${u.moneyCompact(tp.income)} in ${u.monthName(prev, true)}`);

    const daily = S.dailySpend(m);
    const upto = isNow ? Number(S.state.today.slice(8, 10)) : daily.length;
    // like-for-like: same number of days into the previous month
    const prevSame = isNow ? u.sum(S.dailySpend(prev).slice(0, upto)) : tp.expense;
    set('kpiExpense', t.expense, `${u.deltaBadge(u.delta(t.expense, prevSame, false))}${isNow ? `vs same day in ${u.monthName(prev, true)}` : `vs ${u.monthName(prev, true)}`}`);

    let availMeta;
    if (!isNow) availMeta = 'Income minus spending for the month';
    else if (!t.income && !t.expense) availMeta = 'Add income to see what you can spend';
    else if (av.amount >= 0) availMeta = `About <b class="num">${money(Math.round(av.perDay))}</b> a day for ${av.daysLeft} day${av.daysLeft === 1 ? '' : 's'}${av.bills ? ` · ${u.moneyCompact(av.bills)} bills due` : ''}`;
    else availMeta = `<span class="status danger">Over by ${money(-av.amount)}</span>${av.bills ? ` · includes ${u.moneyCompact(av.bills)} bills due` : ''}`;
    set('kpiAvail', isNow ? av.amount : t.income - t.expense, availMeta, (isNow ? av.amount : t.income - t.expense) < 0);
  }

  function renderSpend() {
    const st = S.state, m = st.month, prev = u.addMonths(m, -1);
    const legend = document.getElementById('spendLegend');
    const sub = document.getElementById('spendSub');
    const canvas = document.getElementById('spendChart');
    if (!canvas) return;
    if (view === 'daily') {
      const data = S.dailySpend(m);
      const prevData = S.dailySpend(prev);
      const n = data.length;
      const upto = S.isCurrentMonth(m) ? Number(st.today.slice(8, 10)) : n;
      const total = u.sum(data);
      sub.textContent = `${money(total)} spent · ${money(Math.round(total / Math.max(1, upto)))} a day on average`;
      const labels = data.map((_, i) => i + 1);
      const series = [{ label: u.monthName(m), data: data.map((v, i) => (i < upto ? v : null)), color: '--chart-1', max: 14, cat: 0.8 }];
      if (compare) series.push({ label: u.monthName(prev), data: labels.map((_, i) => (i < prevData.length ? prevData[i] : null)), color: '--chart-2', type: 'line', dashed: true });
      legend.innerHTML = `<span><i style="background:var(--chart-1)"></i>${u.monthName(m)}</span>${compare ? `<span><i class="dash" style="border-color:var(--chart-2)"></i>${u.monthName(prev)}</span>` : ''}`;
      ch.combo(canvas, labels, series, { title: (items) => `${items[0].label} ${u.monthName(m, true)}` });
    } else if (view === 'weekly') {
      const weeks = S.weeklySpend(8);
      const avg = u.sum(weeks, (x) => x.amount) / weeks.length;
      sub.textContent = `Last 8 weeks · ${money(Math.round(avg))} a week on average`;
      const labels = weeks.map((x) => u.fmtDate(x.start));
      const series = [{ label: 'Spent', data: weeks.map((x) => x.amount), color: '--chart-1', max: 34 }];
      if (compare) series.push({ label: '8-week average', data: weeks.map(() => avg), color: '--chart-2', type: 'line', dashed: true });
      legend.innerHTML = `<span><i style="background:var(--chart-1)"></i>Spent per week</span>${compare ? `<span><i class="dash" style="border-color:var(--chart-2)"></i>8-week average</span>` : ''}`;
      ch.combo(canvas, labels, series, { title: (items) => `Week of ${items[0].label}` });
    } else {
      const months = S.monthlySeries(6, m);
      const avg = u.sum(months, (x) => x.expense) / months.length;
      sub.textContent = `Last 6 months · ${money(Math.round(avg))} a month on average`;
      const labels = months.map((x) => u.monthName(x.month, true));
      const series = [{ label: 'Spent', data: months.map((x) => x.expense), color: '--chart-1', max: 40 }];
      if (compare) series.push({ label: 'Income', data: months.map((x) => x.income), color: '--chart-2', type: 'line', dashed: true });
      legend.innerHTML = `<span><i style="background:var(--chart-1)"></i>Spent</span>${compare ? `<span><i class="dash" style="border-color:var(--chart-2)"></i>Income</span>` : ''}`;
      ch.combo(canvas, labels, series, { title: (items) => u.monthLabel(months[items[0].dataIndex].month) });
    }
  }

  function renderCats(m) {
    const box = document.getElementById('catsBody');
    const items = S.categoryBreakdown(m);
    const total = u.sum(items, (i) => i.amount);
    if (!total) {
      box.innerHTML = `<div class="empty-block">${ui.empty({ title: `No spending in ${u.monthName(m)}`, text: 'Expenses you add are grouped by category here.', action: 'Add expense', actionAttr: 'data-quick-expense', small: true, secondary: true })}</div>`;
      box.querySelector('[data-quick-expense]').addEventListener('click', () => FM.forms.transaction(null, { type: 'expense' }));
      return;
    }
    box.innerHTML = `<div class="cat-summary">
      <div class="donut-wrap"><canvas id="catDonut" role="img" aria-label="Spending by category"></canvas></div>
      <div><div class="f-label">Total spent</div><div class="f-value num">${money(Math.round(total))}</div><div class="f-meta">${items.filter((i) => i.amount > 0).length} categories</div></div></div>
      <div class="cat-list" id="catLegend">${items.filter((c) => c.amount > 0).map((c) => `<div class="legend-row" data-i="${items.indexOf(c)}">
        <span class="cat-dot" style="background:${c.color}"></span><span class="lname">${esc(c.label)}</span>
        <span class="num">${money(Math.round(c.amount))}</span><span class="lpct num">${Math.round(c.pct)}%</span></div>`).join('')}</div>`;
    const legend = box.querySelector('#catLegend');
    const nonZero = items.filter((i) => i.amount > 0);
    const chart = ch.donut(box.querySelector('#catDonut'), nonZero, {
      onHover: (i) => {
        legend.classList.toggle('has-hl', i !== null);
        legend.querySelectorAll('.legend-row').forEach((r) => r.classList.toggle('hl', i !== null && items[r.dataset.i].key === nonZero[i].key));
      },
    });
    legend.querySelectorAll('.legend-row').forEach((r) => {
      const idx = nonZero.findIndex((x) => x.key === items[r.dataset.i].key);
      r.addEventListener('mouseenter', () => {
        if (idx < 0 || !chart) return;
        chart.setActiveElements([{ datasetIndex: 0, index: idx }]);
        chart.tooltip.setActiveElements([{ datasetIndex: 0, index: idx }], { x: 0, y: 0 });
        chart.update();
        legend.classList.add('has-hl'); r.classList.add('hl');
      });
      r.addEventListener('mouseleave', () => {
        if (!chart) return;
        chart.setActiveElements([]); chart.tooltip.setActiveElements([], { x: 0, y: 0 }); chart.update();
        legend.classList.remove('has-hl'); r.classList.remove('hl');
      });
    });
  }

  function renderRecent() {
    const box = document.getElementById('recentList');
    if (!box) return;
    const rows = S.state.transactions.filter((t) => txFilter === 'all' || t.type === txFilter).slice(0, 6);
    if (!rows.length) {
      box.innerHTML = `<div class="empty-block">${ui.empty({ title: S.state.transactions.length ? 'Nothing to show for this filter' : 'No transactions yet', text: S.state.transactions.length ? 'Choose All to see every transaction.' : 'Add your allowance or a recent expense to get started.', action: S.state.transactions.length ? '' : 'Add transaction', actionAttr: 'data-quick-add', small: true, secondary: true })}</div>`;
      const qa = box.querySelector('[data-quick-add]');
      qa && qa.addEventListener('click', () => FM.forms.transaction());
    } else {
      box.innerHTML = `<div class="list">${rows.map(w.txnRow).join('')}</div>`;
    }
    u.refreshIcons();
  }

  function renderBills() {
    const box = document.getElementById('billList');
    const list = S.state.recurring.slice().sort((a, b) => a.nextDue.localeCompare(b.nextDue)).slice(0, 4);
    const rem = S.billsRemaining();
    document.getElementById('billSub').textContent = S.isCurrentMonth() ? `${money(rem.total)} still due this month` : `${S.state.recurring.length} scheduled`;
    box.innerHTML = list.length ? `<div class="list">${list.map(w.billRow).join('')}</div>`
      : `<div class="empty-block">${ui.empty({ title: 'No recurring payments', text: 'Add rent, hostel fees or subscriptions to see them here before they are due.', action: 'Add payment', actionAttr: 'data-add-recurring', small: true, secondary: true })}</div>`;
    const ar = box.querySelector('[data-add-recurring]');
    ar && ar.addEventListener('click', () => FM.forms.recurring());
  }

  function renderGoals() {
    const box = document.getElementById('goalList');
    const goals = S.state.goals.filter((g) => !S.goalInfo(g).done).slice(0, 4);
    if (!goals.length) {
      box.innerHTML = `<div class="empty-block">${ui.empty({ title: S.state.goals.length ? 'All goals are complete' : 'No savings goals', text: 'Set a target for a laptop, a trip or an emergency fund.', action: 'Create goal', actionAttr: 'data-empty-goal', small: true, secondary: true })}</div>`;
      box.querySelector('[data-empty-goal]').addEventListener('click', () => FM.forms.goal());
      return;
    }
    box.innerHTML = `<div class="list">${goals.map(w.goalMini).join('')}</div>`;
  }

  function renderBudgets(m) {
    const box = document.getElementById('budgetList');
    const list = S.budgetStatus(m).sort((a, b) => b.pct - a.pct).slice(0, 5);
    if (!list.length) {
      box.innerHTML = `<div class="empty-block">${ui.empty({ title: 'No budgets', text: 'Set a monthly limit for food, transport or any other category.', action: 'Create budget', actionAttr: 'data-empty-budget', small: true, secondary: true })}</div>`;
      box.querySelector('[data-empty-budget]').addEventListener('click', () => FM.forms.budget());
      return;
    }
    box.innerHTML = `<div class="list">${list.map((b) => {
      const cls = b.status === 'over' ? 'over' : b.status === 'warn' ? 'warn' : '';
      const right = b.status === 'over' ? `<span class="status danger">${icon('triangle-alert')}${money(Math.round(-b.remaining))} over</span>`
        : b.status === 'warn' ? `<span class="status warning">${Math.round(b.pct)}% used</span>` : `<span class="num muted">${Math.round(b.pct)}%</span>`;
      return `<div class="meter-row">
      <div class="meter-top"><span class="cat-label">${w.catDot(b.category)}${esc(b.label)}</span>${right}</div>
      ${w.progress(b.pct, cls)}
      <div class="meter-bot"><span class="num">${money(Math.round(b.spent))} of ${money(b.amount)}</span><span class="num">${b.remaining >= 0 ? `${money(Math.round(b.remaining))} left` : ''}</span></div></div>`;
    }).join('')}</div>`;
  }

  return { title: 'Overview', render };
})();
