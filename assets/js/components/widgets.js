/* financeme: reusable HTML building blocks (rows, tables, figures, progress) */
FM.w = (function () {
  'use strict';
  const u = FM.u;
  const S = () => FM.store;
  const { esc, icon, money } = u;

  const METHOD_ICONS = { UPI: 'smartphone', Cash: 'banknote', 'Debit Card': 'credit-card', 'Credit Card': 'credit-card', 'Net Banking': 'landmark', Wallet: 'wallet', 'Bank Transfer': 'landmark' };

  /** Category identity is a small dot in the same colour the charts use. */
  const catDot = (key) => `<span class="cat-dot" style="background:${S().cat(key).color}" aria-hidden="true"></span>`;
  const catIcon = catDot;
  const catPill = (key) => `<span class="cat-label">${catDot(key)}${esc(S().cat(key).label)}</span>`;
  const methodPill = (m) => esc(m);
  const sampleTag = (isDemo) => (isDemo ? '<span class="tag" title="Sample data">Sample</span>' : '');
  const amount = (t) => `<span class="num">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</span>`;

  function avatar(user, cls = '') {
    if (user.avatar) return `<span class="avatar ${cls}"><img src="${esc(user.avatar)}" alt=""></span>`;
    return `<span class="avatar ${cls}">${esc(u.initials(user.name))}</span>`;
  }

  /** A key figure: label, big number, one line of context. */
  function figure({ id, label }) {
    return `<div class="figure" id="${id}">
      <div class="f-label">${esc(label)}</div>
      <div class="f-value num" data-value="0"></div>
      <div class="f-meta" data-meta></div>
    </div>`;
  }
  const kpi = figure;

  function status(s) {
    return `<span class="status ${s.cls}">${icon(s.icon)}${esc(s.label)}</span>`;
  }

  function txnRow(t) {
    const c = S().cat(t.category);
    return `<div class="row clickable" data-edit-txn="${t.id}" tabindex="0" role="button" aria-label="Edit ${esc(t.name)}">
      <div class="row-main"><span class="row-title">${esc(t.name)}${sampleTag(t.isDemo)}</span>
        <span class="row-sub">${catDot(t.category)}${esc(c.label)} · ${esc(t.method)}</span></div>
      <div class="row-end"><span>${amount(t)}</span><small>${u.fmtDate(t.date, { relative: true })}</small></div>
    </div>`;
  }

  function txnTable(rows, sort) {
    const th = (key, label, cls = '') => {
      const sorted = sort && sort.key === key;
      const ic = sorted ? (sort.dir === 'asc' ? 'arrow-up' : 'arrow-down') : 'arrow-up-down';
      return `<th class="sortable ${cls} ${sorted ? 'sorted' : ''}" data-sort="${key}" tabindex="0" aria-sort="${sorted ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}">${label}<span class="sort-ind">${icon(ic)}</span></th>`;
    };
    return `<div class="table-wrap responsive"><table class="table">
      <thead><tr>${th('date', 'Date')}${th('name', 'Description')}<th>Category</th><th>Method</th>${th('amount', 'Amount', 'right')}<th class="right"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${rows.map((t) => `<tr>
        <td class="num nowrap">${u.fmtDate(t.date, { year: true })}</td>
        <td class="t-name">${esc(t.name)}${sampleTag(t.isDemo)}${t.description ? `<small>${esc(t.description)}</small>` : ''}</td>
        <td>${catPill(t.category)}</td>
        <td class="muted">${esc(t.method)}</td>
        <td class="right nowrap">${amount(t)}</td>
        <td><div class="row-actions">
          <button class="icon-btn sm" type="button" data-edit-txn="${t.id}" aria-label="Edit ${esc(t.name)}" title="Edit">${icon('pencil')}</button>
          <button class="icon-btn sm" type="button" data-del-txn="${t.id}" aria-label="Delete ${esc(t.name)}" title="Delete">${icon('trash-2')}</button>
        </div></td></tr>`).join('')}</tbody></table></div>
      <div class="txn-list">${rows.map(txnRow).join('')}</div>`;
  }

  function progress(pct, statusCls = '', cls = '') {
    const w = u.clamp(pct, 0, 100).toFixed(1);
    return `<div class="progress ${cls} ${statusCls}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${w}%"></i></div>`;
  }
  /** Bars render at their final width; kept for callers. */
  function animateBars() {}

  function billRow(r) {
    const s = S().billStatus(r);
    return `<div class="row">
      <div class="row-main"><span class="row-title">${esc(r.name)}${sampleTag(r.isDemo)}</span>
        <span class="row-sub">${esc(r.frequency[0].toUpperCase() + r.frequency.slice(1))} · ${esc(r.method)}</span></div>
      <div class="row-end"><span class="num">${money(r.amount)}</span>${status({ ...s, label: s.key === 'paid' ? 'Paid' : u.relativeDue(r.nextDue) })}</div>
    </div>`;
  }

  function goalMini(g) {
    const gi = S().goalInfo(g);
    return `<div class="meter-row">
      <div class="meter-top"><span>${esc(g.name)}${sampleTag(g.isDemo)}</span><span class="num">${Math.round(gi.pct)}%</span></div>
      ${progress(gi.pct, gi.done ? 'done' : '')}
      <div class="meter-bot"><span class="num">${money(g.saved)} of ${money(g.target)}</span><span>${g.deadline ? 'By ' + u.fmtDate(g.deadline) : 'No target date'}</span></div>
    </div>`;
  }

  return { catIcon, catDot, catPill, methodPill, sampleTag, amount, avatar, kpi, figure, status, txnRow, txnTable, progress, animateBars, billRow, goalMini, METHOD_ICONS };
})();
