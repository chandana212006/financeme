/* financeme form modals (transactions, budgets, goals, contributions, recurring payments) */
FM.forms = (function () {
  'use strict';
  const u = FM.u, ui = FM.ui, api = FM.api, S = FM.store, w = FM.w;
  const { esc, icon, money } = u;

  const field = (name, label, control, opts = {}) => `<div class="field ${opts.full ? 'full' : ''}" data-field="${name}">
    <label for="f-${name}">${esc(label)}${opts.optional ? ' <span class="opt">(optional)</span>' : ''}</label>${control}
    ${opts.hint ? `<div class="field-hint">${esc(opts.hint)}</div>` : ''}<div class="field-error"></div></div>`;
  const options = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const moneyInput = (name, value, opts = {}) => `<div class="input-prefix ${opts.lg ? 'lg' : ''}"><span>${esc(u.currencySymbol())}</span>
    <input class="input num ${opts.lg ? 'input-lg' : ''}" id="f-${name}" name="${name}" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${value ?? ''}" ${opts.autofocus ? 'autofocus' : ''}></div>`;

  /** Validate with rules {name: fn(value, data) → error|null}; returns errors map. */
  function validate(data, rules) {
    const errs = {};
    for (const [k, fn] of Object.entries(rules)) { const e = fn(data[k], data); if (e) errs[k] = e; }
    return errs;
  }
  const req = (label, min = 1, max = 120) => (v) => (!v || !String(v).trim() ? `${label} is required.` : String(v).trim().length < min ? `${label} must be at least ${min} characters.` : String(v).length > max ? `${label} is too long.` : null);
  const amt = (label, min = 0.01) => (v) => (v === '' || v === undefined || v === null ? `${label} is required.` : isNaN(Number(v)) ? `${label} must be a number.` : Number(v) < min ? (min > 0 ? `${label} must be greater than 0.` : `${label} cannot be negative.`) : Number(v) > 1e8 ? `${label} is too large.` : null);
  const dateReq = (label) => (v) => (!v ? `${label} is required.` : /^\d{4}-\d{2}-\d{2}$/.test(v) ? null : `${label} must be a valid date.`);

  /** Shared submit handler: client validation → API → errors or success. */
  async function submit(root, btn, { data, rules, call, success, close, onDone }) {
    const form = root.querySelector('form');
    const errs = validate(data, rules || {});
    if (ui.showFieldErrors(form, errs)) return;
    btn.classList.add('loading');
    try {
      const res = await call(data);
      close();
      await FM.app.mutated();
      if (success) ui.toast(typeof success === 'function' ? success(res) : success);
      onDone && onDone(res);
    } catch (err) {
      btn.classList.remove('loading');
      if (err.fields && Object.keys(err.fields).length) ui.showFieldErrors(form, err.fields);
      else ui.errorToast(err);
    }
  }
  const formData = (form) => Object.fromEntries(new FormData(form).entries());

  /* ======================= Transactions ======================= */
  function transaction(existing = null, defaults = {}) {
    const st = S.state;
    const t = existing || { type: defaults.type || 'expense', category: defaults.category || '', date: st.today, method: 'UPI', name: '', amount: '', description: '' };
    let type = t.type;
    const names = [...new Map(st.transactions.map((x) => [x.name, x])).values()].slice(0, 120);

    const catPicker = (ty, sel) => {
      const keys = ty === 'income' ? S.incomeKeys() : S.expenseKeys();
      return keys.map((k) => { const c = S.cat(k); return `<button type="button" class="cat-option ${k === sel ? 'active' : ''}" data-cat="${k}">${w.catIcon(k)}${esc(c.label)}</button>`; }).join('');
    };

    const body = `<form novalidate autocomplete="off">
      <div class="seg block type-toggle" role="group" aria-label="Transaction type" style="margin-bottom:24px">
        <button type="button" data-type="expense" class="${type === 'expense' ? 'active' : ''}" aria-pressed="${type === 'expense'}">Expense</button>
        <button type="button" data-type="income" class="${type === 'income' ? 'active' : ''}" aria-pressed="${type === 'income'}">Income</button>
      </div>
      <div class="form-grid">
        ${field('amount', 'Amount', moneyInput('amount', t.amount, { lg: true, autofocus: true }), { full: true })}
        ${field('name', 'Description', `<input class="input" id="f-name" name="name" list="txn-names" maxlength="120" value="${esc(t.name)}">
          <datalist id="txn-names">${names.map((n) => `<option value="${esc(n.name)}">`).join('')}</datalist>`, { full: true })}
        <div class="field full" data-field="category"><label>Category</label><div class="cat-picker" id="catPicker">${catPicker(type, t.category)}</div><input type="hidden" name="category" value="${esc(t.category)}"><div class="field-error"></div></div>
        ${field('date', 'Date', `<input class="input" id="f-date" name="date" type="date" value="${esc(t.date)}" max="2100-12-31">`)}
        ${field('method', 'Payment method', `<select class="select" id="f-method" name="method">${options(st.catalog.paymentMethods.map((m) => [m, m]), t.method)}</select>`)}
        ${field('description', 'Note', `<textarea class="textarea" id="f-description" name="description" maxlength="500" placeholder="Optional details">${esc(t.description || '')}</textarea>`, { full: true, optional: true })}
      </div></form>`;

    ui.modal({
      title: existing ? 'Edit transaction' : 'Add transaction',
      subtitle: existing && existing.isDemo ? 'Sample record. Changes are saved to your account.' : '',
      body,
      footer: `${existing ? `<button class="btn btn-soft-danger left" type="button" data-delete>Delete transaction</button>` : ''}
        <button class="btn btn-secondary" type="button" data-close>Cancel</button>
        <button class="btn btn-primary" type="button" data-save>${existing ? 'Save transaction' : 'Add transaction'}</button>`,
      onOpen(root, close) {
        const form = root.querySelector('form');
        const hidden = form.querySelector('[name="category"]');
        const bindCats = () => root.querySelectorAll('.cat-option').forEach((b) => b.addEventListener('click', () => {
          root.querySelectorAll('.cat-option').forEach((x) => x.classList.toggle('active', x === b));
          hidden.value = b.dataset.cat;
          b.closest('.field').classList.remove('invalid');
        }));
        bindCats();
        root.querySelectorAll('.type-toggle button').forEach((b) => b.addEventListener('click', () => {
          type = b.dataset.type;
          root.querySelectorAll('.type-toggle button').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
          const keys = type === 'income' ? S.incomeKeys() : S.expenseKeys();
          if (!keys.includes(hidden.value)) hidden.value = '';
          root.querySelector('#catPicker').innerHTML = catPicker(type, hidden.value);
          u.refreshIcons(); bindCats();
        }));
        // Picking a known name fills category + method.
        form.querySelector('[name="name"]').addEventListener('change', (e) => {
          const match = st.transactions.find((x) => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
          if (!match || existing) return;
          if (match.type !== type) root.querySelector(`.type-toggle [data-type="${match.type}"]`).click();
          hidden.value = match.category;
          root.querySelectorAll('.cat-option').forEach((x) => x.classList.toggle('active', x.dataset.cat === match.category));
          form.querySelector('[name="method"]').value = match.method;
          if (!form.querySelector('[name="amount"]').value) form.querySelector('[name="amount"]').value = match.amount;
        });
        form.addEventListener('input', (e) => { const f = e.target.closest('.field'); f && f.classList.remove('invalid'); });
        form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); root.querySelector('[data-save]').click(); } });

        root.querySelector('[data-save]').addEventListener('click', (e) => {
          const data = { ...formData(form), type };
          submit(root, e.currentTarget, {
            data,
            rules: { amount: amt('Amount'), name: req('Description', 2), category: (v) => (v ? null : 'Choose a category.'), date: dateReq('Date') },
            call: (d) => (existing ? api.put(`api/transactions.php?id=${existing.id}`, d) : api.post('api/transactions.php', d)),
            success: existing ? 'Transaction updated' : `${type === 'income' ? 'Income' : 'Expense'} of ${money(data.amount)} added`,
            close,
          });
        });
        const del = root.querySelector('[data-delete]');
        if (del) del.addEventListener('click', () => { close(); deleteTransaction(existing); });
      },
    });
  }

  async function deleteTransaction(t) {
    const ok = await ui.confirm({ title: 'Delete this transaction?', text: `${t.name}, ${money(t.amount)}. Your totals will be recalculated.`, confirmLabel: 'Delete transaction', danger: true,
      action: async () => { FM.forms._lastDeleted = (await api.del(`api/transactions.php?id=${t.id}`)).deleted; } });
    if (!ok) return;
    await FM.app.mutated();
    const snapshot = FM.forms._lastDeleted;
    ui.toast('Transaction deleted', { action: snapshot ? { label: 'Undo', onClick: async () => {
      try { await api.post('api/transactions.php', snapshot); await FM.app.mutated(); ui.toast('Transaction restored'); } catch (e) { ui.errorToast(e); }
    } } : null });
  }

  /* ======================= Budgets ======================= */
  function budget(existing = null, presetCategory = null) {
    const taken = new Set(S.state.budgets.map((b) => b.category));
    const choices = S.expenseKeys().filter((k) => !taken.has(k) || (existing && existing.category === k));
    if (!choices.length) return ui.toast('Every category already has a budget', { type: 'info' });
    const sel = existing ? existing.category : presetCategory && choices.includes(presetCategory) ? presetCategory : choices[0];
    const avg = (k) => {
      const months = [1, 2, 3].map((i) => u.addMonths(u.monthKey(S.state.today), -i));
      return u.sum(months, (m) => S.categoryBreakdown(m).find((c) => c.key === k)?.amount || 0) / 3;
    };
    ui.modal({
      title: existing ? 'Edit budget' : 'New budget', size: 'sm',
      body: `<form novalidate><div class="form-grid">
        ${field('category', 'Category', `<select class="select" id="f-category" name="category" ${existing ? '' : ''}>${options(choices.map((k) => [k, S.cat(k).label]), sel)}</select>`, { full: true })}
        ${field('amount', 'Monthly limit', moneyInput('amount', existing ? existing.amount : '', { lg: true }), { full: true, hint: ' ' })}
      </div></form>`,
      footer: `${existing ? `<button class="btn btn-soft-danger left" type="button" data-delete>Delete</button>` : ''}<button class="btn btn-secondary" type="button" data-close>Cancel</button><button class="btn btn-primary" type="button" data-save>${existing ? 'Save budget' : 'Create budget'}</button>`,
      onOpen(root, close) {
        const form = root.querySelector('form');
        const hint = root.querySelector('[data-field="amount"] .field-hint');
        const upd = () => { const a = avg(form.category.value); hint.textContent = a ? `Average over the last 3 months: ${money(Math.round(a))} a month.` : 'No spending in this category in the last 3 months.'; };
        upd();
        form.category.addEventListener('change', upd);
        root.querySelector('[data-save]').addEventListener('click', (e) => submit(root, e.currentTarget, {
          data: formData(form), rules: { amount: amt('Monthly limit', 1) },
          call: (d) => (existing ? api.put(`api/budgets.php?id=${existing.id}`, d) : api.post('api/budgets.php', d)),
          success: existing ? 'Budget updated' : 'Budget created', close,
        }));
        const del = root.querySelector('[data-delete]');
        del && del.addEventListener('click', () => { close(); deleteBudget(existing); });
      },
    });
  }
  async function deleteBudget(b) {
    const ok = await ui.confirm({ title: `Delete ${S.cat(b.category).label} budget?`, text: 'Only the limit is removed. Your transactions stay.', confirmLabel: 'Delete budget', danger: true, action: () => api.del(`api/budgets.php?id=${b.id}`) });
    if (ok) { await FM.app.mutated(); ui.toast('Budget deleted'); }
  }

  /* ======================= Goals ======================= */
  function goal(existing = null) {
    const icons = S.state.catalog.goalIcons;
    let chosen = existing ? existing.icon : 'target';
    ui.modal({
      title: existing ? 'Edit goal' : 'New savings goal',
      body: `<form novalidate><div class="form-grid">
        ${field('name', 'Goal name', `<input class="input" id="f-name" name="name" maxlength="80" value="${esc(existing ? existing.name : '')}" autofocus>`, { full: true })}
        <div class="field full"><span class="field-label" id="icon-label">Icon</span><div class="icon-picker" role="group" aria-labelledby="icon-label">${icons.map((i) => `<button type="button" data-icon="${i}" class="${i === chosen ? 'active' : ''}" aria-label="${i}" aria-pressed="${i === chosen}">${icon(i)}</button>`).join('')}</div></div>
        ${field('target', 'Target amount', moneyInput('target', existing ? existing.target : ''))}
        ${field('deadline', 'Target date', `<input class="input" id="f-deadline" name="deadline" type="date" value="${esc(existing ? existing.deadline || '' : '')}" min="${S.state.today}">`, { optional: true })}
        ${existing ? '' : field('initial', 'Starting amount', moneyInput('initial', ''), { optional: true, full: true, hint: 'Money already set aside for this goal.' })}
      </div></form>`,
      footer: `${existing ? `<button class="btn btn-soft-danger left" type="button" data-delete>Delete goal</button>` : ''}<button class="btn btn-secondary" type="button" data-close>Cancel</button><button class="btn btn-primary" type="button" data-save>${existing ? 'Save goal' : 'Create goal'}</button>`,
      onOpen(root, close) {
        const form = root.querySelector('form');
        root.querySelectorAll('[data-icon]').forEach((b) => b.addEventListener('click', () => { chosen = b.dataset.icon; root.querySelectorAll('[data-icon]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); }); }));
        root.querySelector('[data-save]').addEventListener('click', (e) => {
          const data = { ...formData(form), icon: chosen };
          submit(root, e.currentTarget, {
            data,
            rules: {
              name: req('Goal name', 2, 80), target: amt('Target amount', 1),
              deadline: (v) => (v && !existing && v < S.state.today ? 'Choose today or a later date.' : null),
              initial: (v, d) => (v && Number(v) < 0 ? 'Starting amount cannot be negative.' : v && Number(v) > Number(d.target) * 10 ? 'That looks too large.' : null),
            },
            call: (d) => (existing ? api.put(`api/goals.php?id=${existing.id}`, d) : api.post('api/goals.php', d)),
            success: existing ? 'Goal saved' : `Goal created: ${data.name}`, close,
            onDone: (res) => { if (res.goalState === 'completed') ui.toast(`Goal reached: ${data.name}`); },
          });
        });
        const del = root.querySelector('[data-delete]');
        del && del.addEventListener('click', () => { close(); deleteGoal(existing); });
      },
    });
  }
  async function deleteGoal(g) {
    const ok = await ui.confirm({ title: `Delete ${g.name}?`, text: `The goal and its ${g.contributions.length} contribution${g.contributions.length === 1 ? '' : 's'} will be removed. ${money(g.saved)} goes back to your balance.`, confirmLabel: 'Delete goal', danger: true, action: () => api.del(`api/goals.php?id=${g.id}`) });
    if (ok) { await FM.app.mutated(); ui.toast('Goal deleted'); }
  }

  function contribute(g, withdraw = false) {
    const gi = S.goalInfo(g);
    const quick = withdraw ? [] : [500, 1000, 2000, Math.round(gi.remaining)].filter((v, i, a) => v > 0 && a.indexOf(v) === i).slice(0, 4);
    ui.modal({
      title: withdraw ? `Withdraw from ${g.name}` : `Add money to ${g.name}`, subtitle: `${money(g.saved)} of ${money(g.target)} saved`, size: 'sm',
      body: `<form novalidate><div class="form-grid">
        ${field('amount', 'Amount', moneyInput('amount', '', { lg: true, autofocus: true }), { full: true })}
        ${quick.length ? `<div class="full" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:-6px">${quick.map((q) => `<button type="button" class="btn btn-secondary btn-sm" data-quick="${q}">${q === Math.round(gi.remaining) ? `${money(q)} (remaining)` : money(q)}</button>`).join('')}</div>` : ''}
        ${field('date', 'Date', `<input class="input" id="f-date" name="date" type="date" value="${S.state.today}">`)}
        ${field('note', 'Note', `<input class="input" id="f-note" name="note" maxlength="160" placeholder="${withdraw ? 'Reason' : 'Freelance payment'}">`, { optional: true })}
      </div></form>`,
      footer: `<button class="btn btn-secondary" type="button" data-close>Cancel</button><button class="btn btn-primary" type="button" data-save>${withdraw ? 'Withdraw money' : 'Add money'}</button>`,
      onOpen(root, close) {
        const form = root.querySelector('form');
        root.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => { form.amount.value = b.dataset.quick; }));
        root.querySelector('[data-save]').addEventListener('click', (e) => {
          const data = { ...formData(form), withdraw };
          submit(root, e.currentTarget, {
            data,
            rules: { amount: (v) => amt('Amount')(v) || (withdraw && Number(v) > g.saved ? `Only ${money(g.saved)} is saved in this goal.` : null), date: dateReq('Date') },
            call: (d) => api.post(`api/goals.php?action=contribute&id=${g.id}`, d),
            success: withdraw ? `${money(data.amount)} withdrawn from ${g.name}` : `${money(data.amount)} added to ${g.name}`, close,
            onDone: (res) => { if (res.goalState === 'completed') ui.toast(`Goal reached: ${g.name}`, { sub: `${money(g.target)} saved` }); },
          });
        });
      },
    });
  }

  function goalHistory(g) {
    const rows = g.contributions;
    ui.modal({
      title: `${g.name}: history`, subtitle: `${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}`,
      body: rows.length ? `<div class="history-list">${rows.map((c) => `<div class="history-row">
          <div class="hr-main"><span>${esc(c.note || (c.amount >= 0 ? 'Contribution' : 'Withdrawal'))}${w.sampleTag(c.isDemo)}</span><small>${u.fmtDate(c.date, { year: true })}</small></div>
          <span class="num">${c.amount >= 0 ? '+' : '−'}${money(Math.abs(c.amount))}</span>
          <button class="icon-btn sm" type="button" data-del-c="${c.id}" aria-label="Remove entry" title="Remove entry">${icon('trash-2')}</button></div>`).join('')}</div>`
        : ui.empty({ title: 'No entries yet', text: 'Money you add to or withdraw from this goal is listed here.', small: true }),
      footer: `<button class="btn btn-secondary" type="button" data-close>Close</button>`,
      onOpen(root, close) {
        root.querySelectorAll('[data-del-c]').forEach((b) => b.addEventListener('click', async () => {
          b.disabled = true;
          try { await api.del(`api/goals.php?action=contribution&id=${b.dataset.delC}`); close(); await FM.app.mutated(); ui.toast('Entry removed'); }
          catch (e) { b.disabled = false; ui.errorToast(e); }
        }));
      },
    });
  }

  /* ======================= Recurring ======================= */
  function recurring(existing = null) {
    const st = S.state;
    const r = existing || { name: '', amount: '', category: 'subscriptions', frequency: 'monthly', nextDue: u.addDays(st.today, 7), method: 'UPI' };
    ui.modal({
      title: existing ? 'Edit recurring payment' : 'New recurring payment',
      body: `<form novalidate><div class="form-grid">
        ${field('name', 'Name', `<input class="input" id="f-name" name="name" maxlength="80" value="${esc(r.name)}" autofocus>`, { full: true })}
        ${field('amount', 'Amount', moneyInput('amount', r.amount))}
        ${field('frequency', 'Repeats', `<select class="select" id="f-frequency" name="frequency">${options(st.catalog.frequencies.map((f) => [f, f[0].toUpperCase() + f.slice(1)]), r.frequency)}</select>`)}
        ${field('category', 'Category', `<select class="select" id="f-category" name="category">${options(S.expenseKeys().map((k) => [k, S.cat(k).label]), r.category)}</select>`)}
        ${field('nextDue', 'Next due date', `<input class="input" id="f-nextDue" name="nextDue" type="date" value="${esc(r.nextDue)}">`)}
        ${field('method', 'Payment method', `<select class="select" id="f-method" name="method">${options(st.catalog.paymentMethods.map((m) => [m, m]), r.method)}</select>`, { full: true })}
      </div></form>`,
      footer: `${existing ? `<button class="btn btn-soft-danger left" type="button" data-delete>Delete payment</button>` : ''}<button class="btn btn-secondary" type="button" data-close>Cancel</button><button class="btn btn-primary" type="button" data-save>${existing ? 'Save payment' : 'Add payment'}</button>`,
      onOpen(root, close) {
        const form = root.querySelector('form');
        root.querySelector('[data-save]').addEventListener('click', (e) => submit(root, e.currentTarget, {
          data: formData(form), rules: { name: req('Name', 2, 80), amount: amt('Amount'), nextDue: dateReq('Next due date') },
          call: (d) => (existing ? api.put(`api/recurring.php?id=${existing.id}`, d) : api.post('api/recurring.php', d)),
          success: existing ? 'Recurring payment saved' : 'Recurring payment added', close,
        }));
        const del = root.querySelector('[data-delete]');
        del && del.addEventListener('click', () => { close(); deleteRecurring(existing); });
      },
    });
  }
  async function deleteRecurring(r) {
    const ok = await ui.confirm({ title: `Delete ${r.name}?`, text: 'Past payments stay in your transactions.', confirmLabel: 'Delete payment', danger: true, action: () => api.del(`api/recurring.php?id=${r.id}`) });
    if (ok) { await FM.app.mutated(); ui.toast('Recurring payment deleted'); }
  }
  async function payRecurring(r) {
    const ok = await ui.confirm({
      title: `Mark ${r.name} as paid?`, text: `This logs a ${money(r.amount)} expense for today and moves the next due date to ${u.fmtDate(S.nextDate(r.nextDue, r.frequency), { year: true })}.`,
      confirmLabel: 'Mark as paid', action: () => api.post(`api/recurring.php?action=pay&id=${r.id}`, { date: S.state.today }),
    });
    if (ok) { await FM.app.mutated(); ui.toast(`${r.name} marked as paid`, { sub: `${money(r.amount)} logged as an expense` }); }
  }

  return { transaction, deleteTransaction, budget, deleteBudget, goal, deleteGoal, contribute, goalHistory, recurring, deleteRecurring, payRecurring };
})();
