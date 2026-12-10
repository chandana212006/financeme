/* Analytics: trends, comparisons and habits */
FM.pages.analytics = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w, ch = FM.charts;
  const { esc, icon, money } = u;
  let range = Number(sessionStorage.getItem('fm-an-range') || 6);

  function render(root) {
    const st = S.state, m = st.month, prev = u.addMonths(m, -1);
    const series = S.monthlySeries(range, m);
    const t = S.totals(m), tp = S.totals(prev);
    const day = S.isCurrentMonth(m) ? Number(st.today.slice(8, 10)) : u.daysInMonth(m);
    const daily = S.dailySpend(m).slice(0, day);
    const avgDaily = t.expense / Math.max(1, day);
    const prevAvgDaily = tp.expense / u.daysInMonth(prev);
    const noSpend = daily.filter((x) => x === 0).length;
    const rate = t.income ? (t.net / t.income) * 100 : 0;
    const prevRate = tp.income ? (tp.net / tp.income) * 100 : 0;
    const cats = S.categoryBreakdown(m);
    const prevCats = Object.fromEntries(S.categoryBreakdown(prev).map((c) => [c.key, c.amount]));
    const top = cats[0];
    const biggest = S.inMonth(m).filter((x) => x.type === 'expense').sort((a, b) => b.amount - a.amount)[0];

    // range-wide category totals
    const rangeTotals = {};
    series.forEach((s) => S.categoryBreakdown(s.month).forEach((c) => (rangeTotals[c.key] = (rangeTotals[c.key] || 0) + c.amount)));
    const rangeSum = u.sum(Object.values(rangeTotals));
    const ranking = S.expenseKeys().map((k) => ({ ...S.cat(k), amount: rangeTotals[k] || 0 })).sort((a, b) => b.amount - a.amount);

    // day-of-week pattern over the range
    const startKey = series[0].month + '-01', endKey = S.monthEnd(m);
    const dow = new Array(7).fill(0), dowDays = new Array(7).fill(0);
    for (let d = startKey; d <= endKey && d <= st.today; d = u.addDays(d, 1)) dowDays[u.parse(d).getDay()]++;
    st.transactions.forEach((x) => { if (x.type === 'expense' && x.date >= startKey && x.date <= endKey) dow[u.parse(x.date).getDay()] += x.amount; });
    const order = [1, 2, 3, 4, 5, 6, 0];
    const dowAvg = order.map((i) => (dowDays[i] ? dow[i] / dowDays[i] : 0));

    const hasData = st.transactions.length > 0;
    const dRate = u.delta(rate, prevRate);
    const dDaily = u.delta(avgDaily, prevAvgDaily, false);

    const avgRate = u.sum(series, (s) => s.savingsRate) / series.length;
    const fig = (label, value, meta, neg = false) => `<div class="figure"><div class="f-label">${label}</div><div class="f-value num ${neg ? 'negative' : ''}">${value}</div><div class="f-meta">${meta}</div></div>`;

    root.innerHTML = `<div class="page">
      <header class="page-head">
        <div><h1>Analytics</h1><p class="page-meta">${u.monthLabel(m)} and the ${range - 1} months before it</p></div>
        <div class="actions">${ui.segmented([['3', '3 months'], ['6', '6 months'], ['12', '12 months']], String(range), 'range')}</div>
      </header>
      ${!hasData ? `<div class="empty-block">${ui.empty({ title: 'Not enough data yet', text: 'Add a few transactions to see trends, comparisons and patterns.', action: 'Add transaction', actionAttr: 'data-add' })}</div>` : `
      <section class="figures" aria-label="${esc(u.monthLabel(m))} at a glance">
        ${fig('Average daily spend', money(Math.round(avgDaily)), `${u.deltaBadge(dDaily)}vs ${money(Math.round(prevAvgDaily))} in ${u.monthName(prev, true)}`)}
        ${fig('Savings rate', `${Math.round(rate)}%`, `${u.deltaBadge({ ...dRate, text: `${Math.abs(Math.round(rate - prevRate))} pts` })}vs ${u.monthName(prev, true)}`, rate < 0)}
        ${fig('Largest category', top && top.amount ? esc(top.label) : 'None', top && top.amount ? `${money(Math.round(top.amount))}, ${Math.round(top.pct)}% of spending` : 'No spending this month')}
        ${fig('Days with no spending', noSpend, biggest ? `Largest expense: ${esc(biggest.name)}, ${money(biggest.amount)}` : 'No expenses yet')}
      </section>

      <div class="cols cols-1-1 mt">
        <section aria-labelledby="h-ie">
          <div class="section-head"><h2 id="h-ie">Income and spending</h2>
            <button class="link-btn" type="button" data-toggle-table="ieTable" aria-expanded="false">Show table</button></div>
          <div class="legend-inline"><span><i style="background:var(--chart-1)"></i>Income</span><span><i style="background:var(--chart-3)"></i>Spent</span></div>
          <div class="chart-box"><canvas id="anIE" role="img" aria-label="Income and spending by month"></canvas></div>
          <div id="ieTable" hidden class="table-wrap" style="margin-top:16px"><table class="table stack"><thead><tr><th>Month</th><th class="right">Income</th><th class="right">Spent</th><th class="right">Net</th><th class="right">Savings rate</th></tr></thead>
            <tbody>${series.map((s) => `<tr><td class="primary" data-label="Month">${u.monthLabel(s.month, true)}</td><td class="right num" data-label="Income">${money(s.income)}</td><td class="right num" data-label="Spent">${money(Math.round(s.expense))}</td><td class="right num" data-label="Net">${money(Math.round(s.net), { sign: true })}</td><td class="right num" data-label="Savings rate">${Math.round(s.savingsRate)}%</td></tr>`).join('')}</tbody></table></div>
        </section>
        <section aria-labelledby="h-rate">
          <div class="section-head"><div><h2 id="h-rate">Savings rate</h2><div class="meta">Share of income kept. Average ${Math.round(avgRate)}%</div></div></div>
          <div class="chart-box"><canvas id="anRate" role="img" aria-label="Savings rate by month"></canvas></div>
        </section>
      </div>

      <div class="cols cols-2-1 mt">
        <section aria-labelledby="h-trend">
          <div class="section-head"><div><h2 id="h-trend">Cumulative spending</h2><div class="meta">Total spent by each day of the month</div></div></div>
          <div class="legend-inline"><span><i class="line" style="background:var(--chart-1)"></i>${u.monthName(m)}</span><span><i class="dash" style="border-color:var(--chart-2)"></i>${u.monthName(prev)}</span><span><i class="dot" style="border-color:var(--chart-2)"></i>3-month average</span></div>
          <div class="chart-box lg"><canvas id="anTrend" role="img" aria-label="Cumulative spending by day"></canvas></div>
        </section>
        <section aria-labelledby="h-rank">
          <div class="section-head"><div><h2 id="h-rank">Top categories</h2><div class="meta">Last ${range} months, ${money(Math.round(rangeSum))} in total</div></div></div>
          <div class="list">${ranking.slice(0, 6).map((c, i) => `<div class="rank-row"><span class="rk num">${i + 1}</span>
            <div><div class="rn">${w.catDot(c.key)}${esc(c.label)}</div>${`<div class="progress"><i style="width:${u.pct(c.amount, ranking[0].amount || 1).toFixed(1)}%;background:${c.color}"></i></div>`}</div>
            <div class="rv num">${money(Math.round(c.amount))}<small>${rangeSum ? Math.round(u.pct(c.amount, rangeSum)) : 0}%</small></div></div>`).join('')}</div>
        </section>
      </div>

      <div class="cols cols-1-1 mt">
        <section aria-labelledby="h-cats">
          <div class="section-head"><div><h2 id="h-cats">Spending by category</h2><div class="meta">${u.monthName(m)} compared with ${u.monthName(prev)}</div></div></div>
          <div class="legend-inline"><span><i style="background:var(--text-3)"></i>${u.monthName(m, true)}, in category colour</span><span><i style="background:var(--chart-3)"></i>${u.monthName(prev, true)}</span></div>
          <div class="chart-box lg"><canvas id="anCats" role="img" aria-label="Spending by category"></canvas></div>
        </section>
        <section aria-labelledby="h-dow">
          <div class="section-head"><div><h2 id="h-dow">Spending by weekday</h2><div class="meta">Average per day, last ${range} months</div></div></div>
          <div class="chart-box sm"><canvas id="anDow" role="img" aria-label="Average spending by day of week"></canvas></div>
          <div class="insights" id="anInsights"></div>
        </section>
      </div>

      <section class="mt" aria-labelledby="h-mom">
        <div class="section-head"><div><h2 id="h-mom">Month over month</h2><div class="meta">${u.monthLabel(m)} compared with ${u.monthLabel(prev)}</div></div></div>
        <div class="table-wrap"><table class="table stack">
          <thead><tr><th>Category</th><th class="right">${u.monthName(prev, true)}</th><th class="right">${u.monthName(m, true)}</th><th class="right">Change</th><th style="width:30%">Share of ${u.monthName(m, true)}</th></tr></thead>
          <tbody>${cats.map((c) => { const p = prevCats[c.key] || 0; const d = u.delta(c.amount, p, false); return `<tr>
            <td class="primary" data-label="Category">${w.catPill(c.key)}</td><td class="right num" data-label="${u.monthName(prev, true)}">${money(Math.round(p))}</td><td class="right num" data-label="${u.monthName(m, true)}">${money(Math.round(c.amount))}</td>
            <td class="right" data-label="Change">${c.amount || p ? u.deltaBadge(d) : '<span class="subtle">No change</span>'}</td>
            <td data-label="Share"><div class="used-cell"><div class="progress"><i style="width:${c.pct.toFixed(1)}%;background:${c.color}"></i></div><span class="num">${Math.round(c.pct)}%</span></div></td></tr>`; }).join('')}</tbody>
          <tfoot><tr><td class="primary" data-label="Total">Total</td><td class="right num" data-label="${u.monthName(prev, true)}">${money(Math.round(tp.expense))}</td><td class="right num" data-label="${u.monthName(m, true)}">${money(Math.round(t.expense))}</td><td class="right" data-label="Change">${u.deltaBadge(u.delta(t.expense, tp.expense, false))}</td><td></td></tr></tfoot>
        </table></div>
      </section>`}
    </div>`;

    ui.bindSegmented(root, (name, v) => { range = Number(v); sessionStorage.setItem('fm-an-range', v); render(root); });
    const add = root.querySelector('[data-add]');
    if (add) add.addEventListener('click', () => FM.forms.transaction());
    root.querySelectorAll('[data-toggle-table]').forEach((b) => b.addEventListener('click', () => {
      const t = root.querySelector('#' + b.dataset.toggleTable); t.hidden = !t.hidden;
      b.textContent = t.hidden ? 'Show table' : 'Hide table'; b.setAttribute('aria-expanded', !t.hidden);
    }));
    u.refreshIcons();
    w.animateBars(root);
    if (!hasData) return;

    const labels = series.map((s) => u.monthName(s.month, true));
    const titleFn = (items) => u.monthLabel(series[items[0].dataIndex].month);
    ch.combo(root.querySelector('#anIE'), labels, [
      { label: 'Income', data: series.map((s) => s.income), color: '--chart-1', max: 18, cat: 0.62, bar: 0.9 },
      { label: 'Spent', data: series.map((s) => s.expense), color: '--chart-3', max: 18, cat: 0.62, bar: 0.9 },
    ], { title: titleFn, footer: (items) => `Net: ${money(Math.round(series[items[0].dataIndex].net), { sign: true })}` });

    ch.line(root.querySelector('#anRate'), labels, [{ label: 'Savings rate', data: series.map((s) => Math.round(s.savingsRate * 10) / 10), color: '--chart-1', fill: true }], {
      yFmt: (v) => v + '%', y: { beginAtZero: false, suggestedMin: 0, suggestedMax: 40 }, title: titleFn, label: (ctx) => ` Savings rate: ${ctx.parsed.y}%`,
    });

    const cum = (arr) => { let r = 0; return arr.map((x) => (r += x)); };
    const n = u.daysInMonth(m);
    const curr = cum(S.dailySpend(m)).map((v, i) => (i < day ? v : null));
    const prevC = cum(S.dailySpend(prev));
    const avg3 = Array.from({ length: n }, (_, i) => u.sum([1, 2, 3], (k) => { const arr = cum(S.dailySpend(u.addMonths(m, -k))); return arr[Math.min(i, arr.length - 1)]; }) / 3);
    ch.line(root.querySelector('#anTrend'), Array.from({ length: n }, (_, i) => i + 1), [
      { label: u.monthName(m), data: curr, color: '--chart-1' },
      { label: u.monthName(prev), data: Array.from({ length: n }, (_, i) => (i < prevC.length ? prevC[i] : null)), color: '--chart-2', dashed: true },
      { label: '3-month average', data: avg3, color: '--chart-2', dotted: true },
    ], { title: (items) => `Day ${items[0].label}` });

    const shown = cats.filter((c) => c.amount > 0 || prevCats[c.key]);
    ch.hbar(root.querySelector('#anCats'), shown, { label: u.monthName(m), compare: shown.map((c) => prevCats[c.key] || 0), compareLabel: u.monthName(prev) });

    const maxDow = Math.max(...dowAvg);
    ch.combo(root.querySelector('#anDow'), order.map((i) => u.DOW[i]), [
      { label: 'Average', data: dowAvg, colors: dowAvg.map((v) => (v === maxDow ? '--chart-1' : '--chart-3')), hover: '--chart-1', color: '--chart-1', max: 30 },
    ], {});

    // insights
    const ins = [];
    const peak = order[dowAvg.indexOf(maxDow)];
    const DAY = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
    if (maxDow > 0) ins.push({ title: `${DAY[u.DOW[peak]]} has the highest spending`, text: `About ${money(Math.round(maxDow))} on an average ${DAY[u.DOW[peak]]}.` });
    const riser = cats.map((c) => ({ c, diff: c.amount - (prevCats[c.key] || 0) })).sort((a, b) => b.diff - a.diff)[0];
    if (riser && riser.diff > 0) ins.push({ title: `${riser.c.label} is up ${money(Math.round(riser.diff))}`, text: `Compared with ${u.monthName(prev)}.` });
    const faller = cats.map((c) => ({ c, diff: c.amount - (prevCats[c.key] || 0) })).sort((a, b) => a.diff - b.diff)[0];
    if (faller && faller.diff < 0) ins.push({ title: `${faller.c.label} is down ${money(Math.round(-faller.diff))}`, text: `Compared with ${u.monthName(prev)}.` });
    root.querySelector('#anInsights').innerHTML = ins.slice(0, 3).map((x) => `<div class="insight"><b>${esc(x.title)}</b><small>${esc(x.text)}</small></div>`).join('');
    u.refreshIcons();
  }

  return { title: 'Analytics', render };
})();
