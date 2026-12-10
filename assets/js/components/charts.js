/* financeme: Chart.js wrappers with theme-aware styling.
   Marks: 2px lines, 4px rounded bar ends anchored to baseline, recessive grid, hover tooltips everywhere. */
FM.charts = (function () {
  'use strict';
  const u = FM.u;
  const live = new Set();
  const col = (v) => (v.startsWith('--') ? u.cssVar(v) : v);
  const alpha = (hex, a) => {
    const h = col(hex).replace('#', '');
    if (h.length !== 6) return hex;
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  function applyDefaults() {
    if (!window.Chart) return;
    const C = Chart.defaults;
    C.font.family = getComputedStyle(document.body).fontFamily;
    C.font.size = 12;
    C.font.weight = '400';
    C.color = col('--chart-text');
    C.animation = false;
    C.maintainAspectRatio = false;
    C.plugins.legend.display = false;
    Object.assign(C.plugins.tooltip, {
      backgroundColor: col('--surface'), titleColor: col('--text'), bodyColor: col('--text-2'), footerColor: col('--text-3'),
      borderColor: col('--border'), borderWidth: 1, padding: 12, cornerRadius: 6, boxPadding: 4,
      titleFont: { weight: '600', size: 12 }, bodyFont: { size: 12, weight: '400' }, footerFont: { size: 12, weight: '400' }, usePointStyle: true,
      caretSize: 0, caretPadding: 10,
    });
  }

  /* vertical crosshair for line charts */
  const crosshair = {
    id: 'fmCrosshair',
    afterDatasetsDraw(chart) {
      const a = chart.tooltip && chart.tooltip.getActiveElements();
      if (!a || !a.length || chart.config.type !== 'line') return;
      const x = a[0].element.x;
      const { top, bottom } = chart.chartArea;
      const ctx = chart.ctx;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom);
      ctx.lineWidth = 1; ctx.strokeStyle = col('--border-strong'); ctx.setLineDash([4, 4]); ctx.stroke();
      ctx.restore();
    },
  };

  function make(canvas, config) {
    if (!window.Chart || !canvas) return null;
    applyDefaults();
    const existing = Chart.getChart(canvas);
    if (existing) { existing.destroy(); live.delete(existing); }
    config.plugins = [...(config.plugins || []), crosshair];
    const chart = new Chart(canvas, config);
    live.add(chart);
    return chart;
  }
  function destroyAll() { live.forEach((c) => c.destroy()); live.clear(); }

  const moneyTick = (v) => u.moneyCompact(v);
  const baseScales = (opts = {}) => ({
    x: {
      grid: { display: false }, border: { display: false },
      ticks: { color: col('--chart-text'), maxRotation: 0, autoSkipPadding: 14, ...(opts.xTicks || {}) },
      stacked: !!opts.stacked,
    },
    y: {
      beginAtZero: true, stacked: !!opts.stacked,
      grid: { color: col('--chart-grid'), drawTicks: false }, border: { display: false },
      ticks: { color: col('--chart-text'), padding: 8, maxTicksLimit: 5, callback: opts.yFmt || moneyTick },
      ...(opts.y || {}),
    },
  });
  const moneyLabel = (ctx) => ` ${ctx.dataset.label}: ${u.money(ctx.parsed.y ?? ctx.parsed)}`;

  /** Tiny trend line for KPI cards (no axes, no tooltip — the card states the value). */
  function sparkline(canvas, data, colorVar = '--accent', opts = {}) {
    const c = col(colorVar);
    return make(canvas, {
      type: 'line',
      data: { labels: data.map((_, i) => i), datasets: [{ data, borderColor: opts.stroke || c, borderWidth: 2, tension: 0.3, pointRadius: 0, fill: false }] },
      options: { plugins: { tooltip: { enabled: false } }, events: [], scales: { x: { display: false }, y: { display: false, beginAtZero: !!opts.zero } }, layout: { padding: 2 } },
    });
  }

  /** Bars (+ optional comparison line). series: [{label, data, color, type:'bar'|'line', dashed}] */
  function combo(canvas, labels, series, opts = {}) {
    return make(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: series.map((s) => s.type === 'line'
          ? { type: 'line', label: s.label, data: s.data, borderColor: col(s.color), backgroundColor: col(s.color), borderWidth: 2, borderDash: s.dashed ? [5, 4] : [], tension: 0.2,
              pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 2, pointHoverBorderColor: col('--surface'), order: 0, fill: false, spanGaps: true }
          : { type: 'bar', label: s.label, data: s.data, backgroundColor: s.colors ? s.colors.map(col) : col(s.color), hoverBackgroundColor: s.hover ? col(s.hover) : undefined,
              borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: 'start', maxBarThickness: s.max || 26, categoryPercentage: s.cat || 0.72, barPercentage: s.bar || 0.88, order: 1 }),
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: baseScales(opts),
        plugins: { tooltip: { callbacks: { label: moneyLabel, title: opts.title || ((items) => items[0].label), footer: opts.footer } } },
      },
    });
  }

  /** Line chart with area fill for the first series. */
  function line(canvas, labels, series, opts = {}) {
    return make(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: series.map((s, i) => {
          const c = col(s.color);
          return {
            label: s.label, data: s.data, borderColor: c, backgroundColor: c, borderWidth: 2, tension: 0.2, borderDash: s.dotted ? [2, 3] : s.dashed ? [5, 4] : [],
            pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 2, pointHoverBorderColor: col('--surface'), spanGaps: true,
            fill: s.fill ? { target: 'origin' } : false,
            ...(s.fill ? { backgroundColor: alpha(c, 0.06) } : {}),
            order: i,
          };
        }),
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: baseScales(opts),
        plugins: { tooltip: { callbacks: { label: opts.label || moneyLabel, title: opts.title || ((items) => items[0].label) } } },
      },
    });
  }

  /** Donut with 2px surface gaps between segments; hover highlights legend row via onHover(index|null). */
  function donut(canvas, items, opts = {}) {
    const data = items.map((i) => i.amount);
    return make(canvas, {
      type: 'doughnut',
      data: { labels: items.map((i) => i.label), datasets: [{ data, backgroundColor: items.map((i) => col(i.colorVar)), borderColor: col('--surface'), borderWidth: 2, hoverOffset: 0, borderRadius: 0, spacing: 0 }] },
      options: {
        cutout: '70%', layout: { padding: 2 },
        onHover: (e, els) => opts.onHover && opts.onHover(els.length ? els[0].index : null),
        plugins: { tooltip: { callbacks: { label: (ctx) => ` ${u.money(ctx.parsed)} · ${items[ctx.dataIndex].pct.toFixed(1)}%` } } },
      },
    });
  }

  /** Horizontal bars (category ranking). */
  function hbar(canvas, items, opts = {}) {
    return make(canvas, {
      type: 'bar',
      data: { labels: items.map((i) => i.label), datasets: [
        { label: opts.label || 'This month', data: items.map((i) => i.amount), backgroundColor: items.map((i) => col(i.colorVar)), borderRadius: 4, borderSkipped: 'start', maxBarThickness: 16, categoryPercentage: 0.7, barPercentage: 0.9 },
        ...(opts.compare ? [{ label: opts.compareLabel || 'Previous', data: opts.compare, backgroundColor: col('--chart-3'), borderRadius: 4, borderSkipped: 'start', maxBarThickness: 16, categoryPercentage: 0.7, barPercentage: 0.9 }] : []),
      ] },
      options: {
        indexAxis: 'y', interaction: { mode: 'index', intersect: false },
        scales: {
          x: { beginAtZero: true, grid: { color: col('--chart-grid'), drawTicks: false }, border: { display: false }, ticks: { callback: moneyTick, maxTicksLimit: 5, padding: 6 } },
          y: { grid: { display: false }, border: { display: false }, ticks: { color: col('--text-2') } },
        },
        plugins: { tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${u.money(ctx.parsed.x)}` } } },
      },
    });
  }

  return { make, destroyAll, sparkline, combo, line, donut, hbar, col, alpha, applyDefaults };
})();
