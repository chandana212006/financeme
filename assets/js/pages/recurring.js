/* Recurring payments: bills, fees and subscriptions */
FM.pages.recurring = (function () {
  'use strict';
  const u = FM.u, S = FM.store, ui = FM.ui, w = FM.w;
  const { esc, icon, money } = u;

  function render(root) {
    const st = S.state;
    const list = st.recurring.slice().sort((a, b) => a.nextDue.localeCompare(b.nextDue));
    const overdue = list.filter((r) => S.billStatus(r).key === 'overdue');
    const rem = S.billsRemaining(u.monthKey(st.today));
    const next = list.find((r) => r.nextDue >= st.today);

    // next 30 days, grouped by date
    const end = u.addDays(st.today, 29);
    const byDay = {};
    for (const r of list) for (const d of S.occurrences(r, st.today, end)) (byDay[d < st.today ? st.today : d] ||= []).push(r);
    const days = Object.keys(byDay).sort();
    const cap = (x) => x[0].toUpperCase() + x.slice(1);

    root.innerHTML = `<div class="page">
      <header class="page-head">
        <h1>Recurring payments</h1>
        <div class="actions"><button class="btn btn-primary" type="button" data-new>${icon('plus')} Add payment</button></div>
      </header>

      ${list.length ? `
      <p class="summary-line" style="margin-bottom:32px">
        <span><b class="num">${money(Math.round(S.monthlyCommitment()))}</b> a month across ${list.length} payment${list.length === 1 ? '' : 's'}</span>
        <span><b class="num">${money(rem.total)}</b> still due in ${u.monthName(u.monthKey(st.today))}</span>
        ${overdue.length ? `<span class="status danger">${icon('triangle-alert')}${overdue.length} overdue, ${money(u.sum(overdue, (r) => r.amount))}</span>` : '<span>Nothing overdue</span>'}
      </p>

      <section aria-labelledby="h-next">
        <div class="section-head"><div><h2 id="h-next">Next 30 days</h2>${next ? `<div class="meta">Next: ${esc(next.name)}, ${esc(u.relativeDue(next.nextDue).toLowerCase())}</div>` : ''}</div></div>
        ${days.length ? `<div class="list">${days.map((d) => { const dt = u.parse(d); return `<div class="day-row ${d === st.today ? 'today' : ''}">
          <span class="d">${d === st.today ? 'Today' : `${u.DOW[dt.getDay()]} ${dt.getDate()} ${u.MON[dt.getMonth()]}`}</span>
          <span class="items">${byDay[d].map((r) => esc(r.name)).join(', ')}</span>
          <span class="num">${money(u.sum(byDay[d], (r) => r.amount))}</span></div>`; }).join('')}</div>`
          : `<div class="empty-block">${ui.empty({ title: 'Nothing due in the next 30 days', small: true })}</div>`}
      </section>

      <section class="mt" aria-labelledby="h-all">
        <div class="section-head"><h2 id="h-all">All payments</h2></div>
        <div class="table-wrap"><table class="table stack">
          <thead><tr><th>Payment</th><th>Category</th><th>Repeats</th><th>Next due</th><th>Status</th><th class="right">Amount</th><th class="right"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>${list.map((r) => { const s = S.billStatus(r); return `<tr>
            <td class="primary" data-label="Payment">${esc(r.name)}${w.sampleTag(r.isDemo)}<small>${esc(r.method)}${r.lastPaidOn ? ', last paid ' + u.fmtDate(r.lastPaidOn) : ''}</small></td>
            <td data-label="Category">${w.catPill(r.category)}</td>
            <td data-label="Repeats">${esc(cap(r.frequency))}</td>
            <td class="num nowrap" data-label="Next due">${u.fmtDate(r.nextDue, { year: true })}</td>
            <td data-label="Status">${w.status({ ...s, label: s.key === 'scheduled' ? u.relativeDue(r.nextDue) : s.key === 'overdue' ? u.relativeDue(r.nextDue) : s.label })}</td>
            <td class="right num" data-label="Amount">${money(r.amount)}</td>
            <td class="actions-cell"><div class="row-actions">
              <button class="btn btn-secondary btn-sm" type="button" data-pay="${r.id}">Mark as paid</button>
              <button class="icon-btn sm" type="button" data-edit="${r.id}" aria-label="Edit ${esc(r.name)}" title="Edit">${icon('pencil')}</button>
              <button class="icon-btn sm" type="button" data-del="${r.id}" aria-label="Delete ${esc(r.name)}" title="Delete">${icon('trash-2')}</button>
            </div></td></tr>`; }).join('')}</tbody></table></div>
      </section>` : `<div class="empty-block">${ui.empty({ title: 'No recurring payments yet', text: 'Add hostel fees, rent, phone recharges or subscriptions. Payments still due this month are subtracted from Available to spend.', action: 'Add payment', actionAttr: 'data-new' })}</div>`}
    </div>`;

    const find = (id) => st.recurring.find((r) => r.id === Number(id));
    root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => FM.forms.recurring()));
    root.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', () => FM.forms.payRecurring(find(b.dataset.pay))));
    root.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => FM.forms.recurring(find(b.dataset.edit))));
    root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => FM.forms.deleteRecurring(find(b.dataset.del))));
    u.refreshIcons();
  }

  return { title: 'Recurring payments', render };
})();
