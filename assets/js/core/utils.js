/* financeme — shared utilities */
window.FM = window.FM || { pages: {} };

FM.u = (function () {
  'use strict';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, cls = '') => `<i data-lucide="${esc(name)}"${cls ? ` class="${cls}"` : ''}></i>`;
  const refreshIcons = () => window.lucide && lucide.createIcons();

  /* ---- money ---- */
  const fmtCache = {};
  function formatter(currency, compact, decimals) {
    const key = `${currency}|${compact}|${decimals}`;
    if (!fmtCache[key]) {
      const locale = currency === 'INR' ? 'en-IN' : undefined;
      fmtCache[key] = new Intl.NumberFormat(locale, {
        style: 'currency', currency,
        notation: compact ? 'compact' : 'standard',
        minimumFractionDigits: compact ? 0 : decimals,
        maximumFractionDigits: compact ? 1 : decimals,
      });
    }
    return fmtCache[key];
  }
  const currency = () => (FM.store && FM.store.state.user && FM.store.state.user.currency) || 'INR';
  /** money(1234.5) → ₹1,234.50 ; whole numbers drop decimals unless decimals forced */
  function money(v, opts = {}) {
    const n = Number(v) || 0;
    const decimals = opts.decimals ?? (Math.abs(n % 1) > 0.001 ? 2 : 0);
    const s = formatter(currency(), !!opts.compact, decimals).format(Math.abs(n));
    if (opts.sign) return (n < 0 ? '−' : '+') + s;
    return n < 0 ? '−' + s : s;
  }
  const moneyCompact = (v) => money(v, { compact: true });
  const currencySymbol = () => formatter(currency(), false, 0).formatToParts(0).find((p) => p.type === 'currency')?.value || '';

  /* ---- dates (all YYYY-MM-DD strings are treated as local dates) ---- */
  const pad = (n) => String(n).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monthKey = (d) => (typeof d === 'string' ? d.slice(0, 7) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  const addMonths = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return monthKey(d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const daysInMonth = (key) => { const [y, m] = key.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const monthName = (key, short = false) => { const m = Number(key.split('-')[1]) - 1; return (short ? MON : MONTHS)[m]; };
  const monthLabel = (key, short = false) => `${monthName(key, short)} ${key.slice(0, 4)}`;
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  function fmtDate(s, opts = {}) {
    if (!s) return '';
    const d = parse(s);
    const today = FM.store ? FM.store.state.today : iso(new Date());
    if (opts.relative) {
      const diff = daysBetween(today, s);
      if (diff === 0) return 'Today';
      if (diff === -1) return 'Yesterday';
      if (diff === 1) return 'Tomorrow';
    }
    const withYear = opts.year ?? d.getFullYear() !== parse(today).getFullYear();
    return `${d.getDate()} ${MON[d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
  }
  function relativeDue(s) {
    const today = FM.store.state.today;
    const diff = daysBetween(today, s);
    if (diff < -1) return `${-diff} days overdue`;
    if (diff === -1) return '1 day overdue';
    if (diff === 0) return 'Due today';
    if (diff === 1) return 'Due tomorrow';
    if (diff < 14) return `Due in ${diff} days`;
    return `Due ${fmtDate(s)}`;
  }

  /* ---- misc ---- */
  const pct = (a, b) => (b ? (a / b) * 100 : 0);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /** % change helper → {text, cls, icon} where "good" depends on whether up is good */
  function delta(curr, prev, upIsGood = true) {
    if (!prev && !curr) return { pct: 0, text: '0%', cls: 'flat', icon: 'minus' };
    if (!prev) return { pct: 100, text: 'New', cls: upIsGood ? 'good' : 'bad', icon: 'arrow-up-right' };
    const p = ((curr - prev) / Math.abs(prev)) * 100;
    if (Math.abs(p) < 0.5) return { pct: 0, text: '0%', cls: 'flat', icon: 'minus' };
    const up = p > 0;
    return {
      pct: p,
      text: `${Math.abs(p) >= 100 ? Math.round(Math.abs(p)) : Math.abs(p).toFixed(1)}%`,
      cls: up === upIsGood ? 'good' : 'bad',
      icon: up ? 'arrow-up-right' : 'arrow-down-right',
    };
  }
  const deltaBadge = (d) => `<span class="delta ${d.cls}">${icon(d.icon)}${esc(d.text)}</span>`;

  /** Set a number's text. (Kept as a helper so callers stay the same; no count-up animation.) */
  function animateNumber(el, to, fmt = money) {
    if (!el) return;
    el.dataset.value = to;
    el.textContent = fmt(to);
  }

  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  return {
    MONTHS, MON, DOW, esc, icon, refreshIcons, money, moneyCompact, currencySymbol, parse, iso, monthKey, addMonths, addDays,
    daysInMonth, monthName, monthLabel, daysBetween, fmtDate, relativeDue, pct, clamp, sum, debounce, cssVar, initials,
    $, $$, delta, deltaBadge, animateNumber, greeting,
  };
})();
