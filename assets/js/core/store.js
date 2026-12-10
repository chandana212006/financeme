/* financeme — client store. Every number on screen is derived here from the
   student's stored transactions, budgets, goals and recurring payments. */
FM.store = (function () {
  'use strict';
  const u = FM.u;
  const listeners = new Set();
  const state = {
    loaded: false, today: u.iso(new Date()), month: null,
    user: null, catalog: null, transactions: [], budgets: [], goals: [], recurring: [], hasDemo: false,
  };

  async function load() {
    const data = await FM.api.get('api/data.php');
    Object.assign(state, {
      loaded: true, today: data.today, user: data.user, catalog: data.catalog, transactions: data.transactions,
      budgets: data.budgets, goals: data.goals, recurring: data.recurring, hasDemo: data.hasDemo,
    });
    const saved = sessionStorage.getItem('fm-month');
    const current = u.monthKey(state.today);
    if (!state.month) state.month = saved && saved <= current ? saved : current;
    memo.clear();
    listeners.forEach((fn) => fn(state));
    return state;
  }
  const refresh = load;
  const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
  function setMonth(m) {
    state.month = m;
    sessionStorage.setItem('fm-month', m);
    listeners.forEach((fn) => fn(state));
  }

  /* simple memo cleared on every load */
  const memo = new Map();
  const cached = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };

  /* ---------- catalog ---------- */
  function cat(key) {
    const c = state.catalog;
    const e = c.expenseCategories[key];
    if (e) return { key, label: e.label, icon: e.icon, color: `var(--cat-${key})`, colorVar: `--cat-${key}`, type: 'expense' };
    const i = c.incomeCategories[key];
    if (i) return { key, label: i.label, icon: i.icon, color: 'var(--income)', colorVar: '--income', type: 'income' };
    return { key, label: key, icon: 'circle', color: 'var(--cat-other)', colorVar: '--cat-other', type: 'expense' };
  }
  const expenseKeys = () => Object.keys(state.catalog.expenseCategories);
  const incomeKeys = () => Object.keys(state.catalog.incomeCategories);

  /* ---------- transactions ---------- */
  const isCurrentMonth = (m = state.month) => m === u.monthKey(state.today);
  const monthEnd = (m) => `${m}-${String(u.daysInMonth(m)).padStart(2, '0')}`;
  const inMonth = (m) => cached(`in:${m}`, () => state.transactions.filter((t) => t.date.startsWith(m)));

  function totals(m) {
    return cached(`tot:${m}`, () => {
      let income = 0, expense = 0, count = 0;
      for (const t of inMonth(m)) { count++; if (t.type === 'income') income += t.amount; else expense += t.amount; }
      return { income, expense, net: income - expense, count };
    });
  }

  const contributionsUpTo = (date) => u.sum(state.goals.flatMap((g) => g.contributions).filter((c) => c.date <= date), (c) => c.amount);
  const totalSaved = () => u.sum(state.goals, (g) => g.saved);

  /** Wallet balance at end of `date`: opening + income − expenses − money moved into goals. */
  function balanceAt(date) {
    return cached(`bal:${date}`, () => {
      let b = state.user.openingBalance;
      for (const t of state.transactions) if (t.date <= date) b += t.type === 'income' ? t.amount : -t.amount;
      return b - contributionsUpTo(date);
    });
  }
  /** Balance shown for month m: end of month, or "now" for the current month (includes anything dated later this month). */
  const balanceForMonth = (m) => balanceAt(monthEnd(m));

  function dailySpend(m) {
    return cached(`daily:${m}`, () => {
      const arr = new Array(u.daysInMonth(m)).fill(0);
      for (const t of inMonth(m)) if (t.type === 'expense') arr[Number(t.date.slice(8, 10)) - 1] += t.amount;
      return arr;
    });
  }

  function balanceSeries(m) {
    const days = u.daysInMonth(m);
    const lastDay = isCurrentMonth(m) ? Number(state.today.slice(8, 10)) : days;
    const out = [];
    for (let d = 1; d <= lastDay; d++) out.push(balanceAt(`${m}-${String(d).padStart(2, '0')}`));
    return out;
  }

  function categoryBreakdown(m) {
    return cached(`cats:${m}`, () => {
      const map = {};
      for (const t of inMonth(m)) if (t.type === 'expense') map[t.category] = (map[t.category] || 0) + t.amount;
      const total = u.sum(Object.values(map));
      return expenseKeys()
        .map((k) => ({ ...cat(k), amount: map[k] || 0, pct: total ? ((map[k] || 0) / total) * 100 : 0 }))
        .sort((a, b) => b.amount - a.amount);
    });
  }

  function monthlySeries(n, endMonth = state.month) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const m = u.addMonths(endMonth, -i);
      const t = totals(m);
      out.push({ month: m, ...t, savingsRate: t.income ? (t.net / t.income) * 100 : 0 });
    }
    return out;
  }

  function weeklySpend(weeks = 8, endDate = null) {
    const end = endDate || (isCurrentMonth() ? state.today : monthEnd(state.month));
    // align to Monday-start weeks
    const endD = u.parse(end);
    const dow = (endD.getDay() + 6) % 7;
    const weekStart = u.addDays(end, -dow);
    const out = [];
    for (let i = weeks - 1; i >= 0; i--) {
      const s = u.addDays(weekStart, -7 * i);
      const e = u.addDays(s, 6);
      const amt = u.sum(state.transactions.filter((t) => t.type === 'expense' && t.date >= s && t.date <= e), (t) => t.amount);
      out.push({ start: s, end: e, amount: amt });
    }
    return out;
  }

  /* ---------- recurring ---------- */
  function occurrences(r, from, to) {
    const dates = [];
    let d = r.nextDue;
    let guard = 0;
    while (d <= to && guard++ < 60) {
      if (d >= from || d < state.today) dates.push(d); // overdue ones always count
      d = nextDate(d, r.frequency);
    }
    return dates;
  }
  function nextDate(date, freq) {
    if (freq === 'weekly') return u.addDays(date, 7);
    const step = { monthly: 1, quarterly: 3, semester: 6, yearly: 12 }[freq] || 1;
    const day = Number(date.slice(8, 10));
    const m = u.addMonths(date.slice(0, 7), step);
    return `${m}-${String(Math.min(day, u.daysInMonth(m))).padStart(2, '0')}`;
  }
  function billStatus(r) {
    const diff = u.daysBetween(state.today, r.nextDue);
    const remind = state.user.preferences.billReminderDays || 3;
    if (diff < 0) return { key: 'overdue', label: 'Overdue', cls: 'danger', icon: 'alert-circle' };
    if (diff <= remind) return { key: 'soon', label: diff === 0 ? 'Due today' : 'Due soon', cls: 'warning', icon: 'clock' };
    if (r.lastPaidOn && u.daysBetween(r.lastPaidOn, state.today) <= 7) return { key: 'paid', label: 'Paid', cls: 'success', icon: 'check-circle-2' };
    return { key: 'scheduled', label: 'Scheduled', cls: 'neutral', icon: 'calendar' };
  }
  /** Amount still to pay between today and end of month m (current month only). */
  function billsRemaining(m = state.month) {
    if (!isCurrentMonth(m)) return { total: 0, items: [] };
    const items = [];
    for (const r of state.recurring) for (const d of occurrences(r, state.today, monthEnd(m))) items.push({ ...r, due: d });
    return { total: u.sum(items, (i) => i.amount), items };
  }
  const monthlyCommitment = () => u.sum(state.recurring, (r) => r.amount * ({ weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, semester: 1 / 6, yearly: 1 / 12 }[r.frequency] || 1));

  /* ---------- headline numbers ---------- */
  function available(m = state.month) {
    const t = totals(m);
    const bills = billsRemaining(m);
    const amount = t.income - t.expense - bills.total;
    const daysLeft = isCurrentMonth(m) ? u.daysInMonth(m) - Number(state.today.slice(8, 10)) + 1 : 0;
    return { amount, bills: bills.total, daysLeft, perDay: daysLeft ? Math.max(0, amount) / daysLeft : 0 };
  }

  /* ---------- budgets ---------- */
  function budgetStatus(m = state.month) {
    const breakdown = Object.fromEntries(categoryBreakdown(m).map((c) => [c.key, c.amount]));
    const day = isCurrentMonth(m) ? Number(state.today.slice(8, 10)) : u.daysInMonth(m);
    const days = u.daysInMonth(m);
    // Bills count once (paid + still due); only day-to-day spending is extrapolated.
    const billNames = new Set(state.recurring.map((r) => r.name.toLowerCase()));
    const isBill = (t) => billNames.has(t.name.toLowerCase()) || t.description === 'Recurring payment';
    const upcoming = billsRemaining(m).items;
    return state.budgets.map((b) => {
      const spent = breakdown[b.category] || 0;
      const p = u.pct(spent, b.amount);
      let projected = spent;
      if (isCurrentMonth(m)) {
        const txns = inMonth(m).filter((t) => t.type === 'expense' && t.category === b.category);
        const variable = u.sum(txns.filter((t) => !isBill(t)), (t) => t.amount);
        const dueLater = u.sum(upcoming.filter((r) => r.category === b.category), (r) => r.amount);
        projected = spent + (variable / Math.max(1, day)) * (days - day) + dueLater;
      }
      let status = 'ok';
      if (spent > b.amount + 0.005) status = 'over';
      else if (p >= 80) status = 'warn';
      return { ...b, ...cat(b.category), id: b.id, spent, remaining: b.amount - spent, pct: p, projected, status };
    });
  }

  /* ---------- goals ---------- */
  function goalInfo(g) {
    const p = u.clamp(u.pct(g.saved, g.target), 0, 100);
    const remaining = Math.max(0, g.target - g.saved);
    const done = !!g.completedAt || g.saved >= g.target;
    let monthsLeft = null, perMonth = null, daysLeft = null;
    if (g.deadline) {
      daysLeft = u.daysBetween(state.today, g.deadline);
      monthsLeft = Math.max(1, Math.ceil(daysLeft / 30.4));
      perMonth = remaining / monthsLeft;
    }
    // recent pace: average of last 90 days of contributions per month
    const since = u.addDays(state.today, -90);
    const recent = u.sum(g.contributions.filter((c) => c.date >= since), (c) => c.amount) / 3;
    const onTrack = done || perMonth === null || recent >= perMonth * 0.95;
    return { pct: p, remaining, done, daysLeft, monthsLeft, perMonth, recentPace: recent, onTrack };
  }

  /* ---------- notifications ---------- */
  function notifications() {
    const out = [];
    const prefs = state.user.preferences;
    const current = u.monthKey(state.today);
    for (const r of state.recurring) {
      const s = billStatus(r);
      if (s.key === 'overdue') out.push({ id: `bill-o-${r.id}-${r.nextDue}`, tone: 'red', icon: 'alert-circle', title: `${r.name} is overdue`, text: `${u.money(r.amount)} was due ${u.fmtDate(r.nextDue)}.`, route: 'recurring', sort: 0 });
      else if (s.key === 'soon') out.push({ id: `bill-s-${r.id}-${r.nextDue}`, tone: 'amber', icon: 'calendar-clock', title: `${r.name} ${u.relativeDue(r.nextDue).toLowerCase()}`, text: `${u.money(r.amount)} due ${u.fmtDate(r.nextDue)}.`, route: 'recurring', sort: 1 });
    }
    if (prefs.budgetAlerts) {
      for (const b of budgetStatus(current)) {
        if (b.status === 'over') out.push({ id: `bud-o-${b.id}-${current}`, tone: 'red', icon: 'triangle-alert', title: `${b.label} budget exceeded`, text: `${u.money(b.spent)} spent of ${u.money(b.amount)} (${Math.round(b.pct)}%).`, route: 'budgets', sort: 2 });
        else if (b.status === 'warn') out.push({ id: `bud-w-${b.id}-${current}`, tone: 'amber', icon: 'gauge', title: `${b.label} budget at ${Math.round(b.pct)}%`, text: `${u.money(b.remaining)} left for this month.`, route: 'budgets', sort: 3 });
      }
    }
    for (const g of state.goals) {
      const gi = goalInfo(g);
      if (g.completedAt && u.daysBetween(g.completedAt.slice(0, 10), state.today) <= 7) out.push({ id: `goal-c-${g.id}`, tone: 'green', icon: 'circle-check', title: `Goal reached: ${g.name}`, text: `${u.money(g.target)} saved.`, route: 'goals', sort: 4 });
      else if (!gi.done && gi.daysLeft !== null && gi.daysLeft <= 45 && gi.daysLeft >= 0) out.push({ id: `goal-d-${g.id}`, tone: 'lav', icon: 'target', title: `${g.name}: ${gi.daysLeft} days left`, text: `${u.money(gi.remaining)} to go, about ${u.money(gi.perMonth)} a month.`, route: 'goals', sort: 5 });
    }
    return out.sort((a, b) => a.sort - b.sort);
  }

  /** One factual line about the selected month, shown under the Overview heading. */
  function insight() {
    const m = state.month;
    const prev = u.addMonths(m, -1);
    const t = totals(m);
    const day = isCurrentMonth(m) ? Number(state.today.slice(8, 10)) : u.daysInMonth(m);
    const prevSameDay = u.sum(dailySpend(prev).slice(0, day));
    const over = budgetStatus(m).filter((b) => b.status === 'over');
    if (!state.transactions.length) return { icon: 'info', text: 'Add a transaction to see your balance, spending and budgets.' };
    if (over.length) return { icon: 'triangle-alert', text: `${over.map((b) => b.label).join(', ')} ${over.length > 1 ? 'are' : 'is'} over budget this month.` };
    if (isCurrentMonth(m) && prevSameDay > 0 && t.expense < prevSameDay * 0.9) {
      return { icon: 'trending-down', text: `Spending is ${Math.round((1 - t.expense / prevSameDay) * 100)}% lower than at this point last month.` };
    }
    if (isCurrentMonth(m) && prevSameDay > 0 && t.expense > prevSameDay * 1.1) {
      return { icon: 'trending-up', text: `Spending is ${Math.round((t.expense / prevSameDay - 1) * 100)}% higher than at this point last month.` };
    }
    if (t.income && t.net > 0) return { icon: 'piggy-bank', text: `You have kept ${Math.round((t.net / t.income) * 100)}% of this month's income so far.` };
    const top = categoryBreakdown(m)[0];
    if (top && top.amount) return { icon: 'chart-pie', text: `${top.label} is the largest category at ${Math.round(top.pct)}% of spending.` };
    return { icon: 'info', text: 'No transactions this month yet.' };
  }

  return {
    state, load, refresh, subscribe, setMonth, cat, expenseKeys, incomeKeys, isCurrentMonth, monthEnd, inMonth, totals,
    balanceAt, balanceForMonth, balanceSeries, dailySpend, categoryBreakdown, monthlySeries, weeklySpend, totalSaved,
    occurrences, nextDate, billStatus, billsRemaining, monthlyCommitment, available, budgetStatus, goalInfo,
    notifications, insight,
  };
})();
