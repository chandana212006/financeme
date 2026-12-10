/* financeme UI primitives: toasts, modals, confirm, dropdowns, segmented controls, empty states */
FM.ui = (function () {
  'use strict';
  const { esc, icon, refreshIcons, $ } = FM.u;

  /* ---------- toasts ---------- */
  function toast(message, opts = {}) {
    const type = opts.type || 'success';
    const ico = { success: 'check', error: 'circle-alert', info: 'info' }[type];
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span class="t-icon">${icon(ico)}</span>
      <div class="t-body">${esc(message)}${opts.sub ? `<small>${esc(opts.sub)}</small>` : ''}</div>
      ${opts.action ? `<button class="t-action" type="button">${esc(opts.action.label)}</button>` : ''}
      <button class="t-close" type="button" aria-label="Dismiss">${icon('x')}</button>`;
    $('#toasts').appendChild(el);
    refreshIcons();
    let timer;
    const close = () => {
      clearTimeout(timer);
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    };
    el.querySelector('.t-close').onclick = close;
    if (opts.action) el.querySelector('.t-action').onclick = () => { opts.action.onClick(); close(); };
    timer = setTimeout(close, opts.duration || (opts.action ? 6500 : 3800));
    return close;
  }
  const errorToast = (err) => toast(err && err.message ? err.message : 'Something went wrong.', { type: 'error' });

  /* ---------- modal ---------- */
  const stack = [];
  /**
   * modal({ title, subtitle, body, footer, size, onOpen(root, close), onClose })
   * returns { root, close }
   */
  function modal(opts) {
    const root = document.createElement('div');
    root.className = 'modal-root';
    root.innerHTML = `<div class="modal-backdrop"></div>
      <div class="modal ${opts.size || ''}" role="dialog" aria-modal="true" aria-labelledby="mt-${stack.length}">
        ${opts.title ? `<div class="modal-head"><div><h3 id="mt-${stack.length}">${esc(opts.title)}</h3>${opts.subtitle ? `<p>${esc(opts.subtitle)}</p>` : ''}</div>
        <button class="icon-btn sm ghost" type="button" data-close aria-label="Close">${icon('x')}</button></div>` : ''}
        <div class="modal-body">${opts.body || ''}</div>
        ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ''}
      </div>`;
    const prevFocus = document.activeElement;
    $('#modals').appendChild(root);
    document.body.style.overflow = 'hidden';
    refreshIcons();
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      root.classList.add('closing');
      stack.splice(stack.indexOf(api), 1);
      setTimeout(() => {
        root.remove();
        if (!stack.length) document.body.style.overflow = '';
        prevFocus && prevFocus.focus && prevFocus.focus();
      }, 120);
      opts.onClose && opts.onClose();
    };
    const api = { root, close };
    stack.push(api);
    root.querySelector('.modal-backdrop').addEventListener('click', close);
    root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    opts.onOpen && opts.onOpen(root, close);
    setTimeout(() => {
      const f = root.querySelector('[autofocus], .modal-body input:not([type=hidden]):not([type=checkbox]), .modal-body select, .modal-body button');
      f && f.focus();
    }, 60);
    return api;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) { e.preventDefault(); stack[stack.length - 1].close(); }
    if (e.key === 'Tab' && stack.length) {
      const m = stack[stack.length - 1].root.querySelector('.modal');
      const els = Array.from(m.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((x) => !x.disabled && x.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /** confirm({title, text, confirmLabel, danger}) → Promise<boolean>. Optional `action` async fn runs with a loading state. */
  function confirm(opts) {
    return new Promise((resolve) => {
      let result = false;
      const m = modal({
        size: 'sm',
        body: `<h3>${esc(opts.title)}</h3>
          ${opts.text ? `<p>${esc(opts.text)}</p>` : ''}${opts.extra || ''}`,
        footer: `<button class="btn btn-secondary" data-close type="button">Cancel</button>
          <button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-ok type="button">${esc(opts.confirmLabel || 'Confirm')}</button>`,
        onClose: () => resolve(result),
        onOpen: (root, close) => {
          root.querySelector('[data-ok]').addEventListener('click', async (e) => {
            if (opts.action) {
              const btn = e.currentTarget;
              btn.classList.add('loading');
              try { await opts.action(root); } catch (err) { btn.classList.remove('loading'); errorToast(err); return; }
            }
            result = true;
            close();
          });
        },
      });
      setTimeout(() => m.root.querySelector('[data-ok]').focus(), 70);
    });
  }

  /* ---------- dropdowns ---------- */
  let openDd = null;
  function toggleDropdown(dd, trigger) {
    if (openDd && openDd !== dd) openDd.classList.remove('open');
    const willOpen = !dd.classList.contains('open');
    dd.classList.toggle('open', willOpen);
    trigger && trigger.setAttribute('aria-expanded', willOpen);
    openDd = willOpen ? dd : null;
  }
  function closeDropdowns() { if (openDd) { openDd.classList.remove('open'); openDd = null; } }
  document.addEventListener('click', (e) => {
    if (openDd && !openDd.contains(e.target) && !openDd.parentElement.contains(e.target)) closeDropdowns();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDropdowns(); });

  /* ---------- segmented control ---------- */
  function segmented(options, active, name = '') {
    return `<div class="seg" role="group" data-seg="${esc(name)}">${options
      .map(([v, l]) => `<button type="button" data-v="${esc(v)}" class="${v === active ? 'active' : ''}" aria-pressed="${v === active}">${esc(l)}</button>`).join('')}</div>`;
  }
  function bindSegmented(root, onChange) {
    root.querySelectorAll('.seg').forEach((seg) => {
      seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
        seg.querySelectorAll('button').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
        onChange && onChange(seg.dataset.seg, b.dataset.v);
      }));
    });
  }

  /* ---------- states ---------- */
  function empty({ title, text, action, actionAttr = '', small = false, error = false, secondary = false }) {
    return `<div class="empty ${small ? 'sm' : ''} ${error ? 'error-state' : ''}" ${error ? 'role="alert"' : ''}>
      <h4>${esc(title)}</h4>${text ? `<p>${esc(text)}</p>` : ''}
      ${action ? `<button class="btn ${secondary ? 'btn-secondary' : 'btn-primary'} btn-sm" type="button" ${actionAttr}>${esc(action)}</button>` : ''}
    </div>`;
  }

  /* ---------- inline form errors ---------- */
  function showFieldErrors(form, fields) {
    form.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'));
    let first = null;
    Object.entries(fields || {}).forEach(([name, msg]) => {
      const input = form.querySelector(`[name="${name}"]`);
      const field = input ? input.closest('.field') : form.querySelector(`[data-field="${name}"]`);
      if (!field) return;
      field.classList.add('invalid');
      const box = field.querySelector('.field-error');
      if (box) box.innerHTML = `${icon('circle-alert')} ${esc(msg)}`;
      first = first || input;
    });
    refreshIcons();
    first && first.focus && first.focus();
    return Object.keys(fields || {}).length > 0;
  }

  return { toast, errorToast, modal, confirm, toggleDropdown, closeDropdowns, segmented, bindSegmented, empty, showFieldErrors };
})();
