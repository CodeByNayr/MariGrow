document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce && window.Chart) Chart.defaults.animation = false;

  // Collapsible input groups
  document.querySelectorAll('section.in-group').forEach(group => {
    const title = group.querySelector('.in-group-title');
    if (!title) return;
    const name = title.textContent.replace(/^\d+/, '').trim();
    const btn = make('button', 'fold-btn', 'Hide');
    btn.type = 'button';
    const set = folded => {
      group.classList.toggle('folded', folded);
      btn.textContent = folded ? 'Show' : 'Hide';
      btn.setAttribute('aria-expanded', !folded);
      btn.setAttribute('aria-label', (folded ? 'Show ' : 'Hide ') + name);
    };
    btn.onclick = () => set(!group.classList.contains('folded'));
    title.append(btn);
    set(false);
  });

  // Plain-language explanations
  const term = (after, name, text) => {
    if (!after) return;
    const d = make('details', 'term');
    d.append(make('summary', '', name), make('p', '', text));
    after.after(d);
  };
  const label = id => document.querySelector(`label[for="${id}"]`);
  term($('compoundType')?.closest('select'), 'What is compound interest?', 'Interest added to your balance, which then earns interest too. The compounding period is how often it is added.');
  term($('taxRate'), 'What is withholding tax?', 'Tax taken from your interest before you receive it. It does not reduce the money you deposited.');
  term($('monthlyDeposit'), 'What are monthly contributions?', 'Money you plan to add every month. Enter 0 if you will not add any.');
  term($('tier1max'), 'What is tiered interest?', 'Your balance up to the Tier 1 limit earns one rate. Only the part above it earns the Tier 2 rate.');
  term(document.querySelector('.split-table'), 'What do these figures mean?', 'Gross interest is what you earn before tax. Net interest is gross interest minus withholding tax. Projected balance is your starting money, plus deposits, plus net interest. It is an estimate, not a guarantee.');

  // Actionable errors (capture phase runs before the app's own clamping)
  let pending = null;
  const clearError = el => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); $(el.id + 'Error')?.remove(); };
  const isField = el => el.id in LIMITS && el.tagName === 'INPUT';
  document.addEventListener('focus', e => { if (isField(e.target)) e.target.dataset.prev = e.target.value; }, true);
  document.addEventListener('input', e => { if (isField(e.target)) { clearError(e.target); pending = null; } }, true);
  document.addEventListener('blur', e => {
    const el = e.target;
    if (!isField(el)) return;
    const { min, max } = LIMITS[el.id];
    const prev = el.dataset.prev ?? String(min);
    const raw = el.value.trim(), n = parseRawNumber(raw);
    if (raw === '' && parseRawNumber(prev) === 0) return;
    let why = '';
    if (isNaN(n)) why = raw === '' ? 'is empty' : 'is not a number';
    else if (n < min) why = 'is too low';
    else if (n > max) why = 'is too high';
    if (!why) return;
    const name = (label(el.id)?.firstChild?.textContent || el.id).trim();
    el.value = prev;
    clearError(el);
    const msg = make('p', 'field-error', `${name} ${why}. Enter a number from ${min.toLocaleString('en-PH')} to ${max.toLocaleString('en-PH')}. We kept your previous value, ${prev}.`);
    msg.id = el.id + 'Error';
    msg.setAttribute('role', 'alert');
    el.after(msg);
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', msg.id);
    pending = pending || el;
  }, true);
  document.addEventListener('click', e => {
    if (e.target.closest('#resetBtn, .preset-btn')) { document.querySelectorAll('[aria-invalid]').forEach(clearError); pending = null; }
    if (!e.target.closest('#calculateBtn') || !pending) return;
    e.stopImmediatePropagation();
    pending.closest('.in-group')?.querySelector('.fold-btn[aria-expanded="false"]')?.click();
    const fold = pending.closest('details'); if (fold) fold.open = true;
    pending.focus();
    pending = null;
  }, true);

  // Floating Calculate button for small screens
  const calc = $('calculateBtn'), panel = calc?.closest('.action-bar')?.parentElement;
  if (panel && 'IntersectionObserver' in window) {
    const float = make('button', 'calc-float', 'Calculate');
    float.type = 'button';
    float.onclick = () => calc.click();
    document.body.append(float);
    let inPanel = false, seen = false;
    const watch = (el, fn) => new IntersectionObserver(([x]) => { fn(x.isIntersecting); float.classList.toggle('show', inPanel && !seen); }).observe(el);
    watch(panel, v => inPanel = v);
    watch(calc, v => seen = v);
  }

  // Compact settings navigation
  const body = document.querySelector('.settings-panel-body');
  const items = [...document.querySelectorAll('#settingsMenu [data-section]')];
  if (body && items.length) {
    const nav = make('nav', 'set-tabs');
    nav.setAttribute('aria-label', 'Settings sections');
    const tabs = items.map(item => {
      const t = make('button');
      t.type = 'button';
      const text = make('span', 'set-tab-text');
      text.append(make('span', 'set-tab-title', item.dataset.label), make('span', 'set-tab-desc', item.dataset.desc));
      t.append(item.querySelector('.menu-ico').cloneNode(true), text);
      t.onclick = () => { item.click(); body.scrollTop = 0; };
      nav.append(t);
      return t;
    });
    nav.prepend(make('p', 'set-brand', 'MariGrow Settings'));
    body.before(nav);
    // Below 768px the same navigation slides in as a drawer.
    const panelEl = body.closest('.settings-panel'), head = panelEl.querySelector('.settings-panel-header');
    const burger = make('button', 'set-menu-btn', '\u2630'), scrim = make('button', 'set-scrim');
    burger.type = scrim.type = 'button';
    burger.setAttribute('aria-label', 'Settings sections');
    scrim.setAttribute('aria-label', 'Close section menu');
    scrim.tabIndex = -1;
    head.prepend(burger);
    panelEl.append(scrim);
    const drawer = open => {
      open = open && matchMedia('(max-width: 767px)').matches;
      panelEl.classList.toggle('nav-open', open);
      burger.setAttribute('aria-expanded', String(open));
      body.inert = head.inert = open;
      if (open) setTimeout(() => (nav.querySelector('[aria-current="true"]') || tabs[0]).focus(), 60);
    };
    panelEl.addEventListener('set-drawer', e => drawer(e.detail));
    burger.onclick = () => drawer(true);
    scrim.onclick = () => { drawer(false); burger.focus(); };
    nav.addEventListener('click', e => { if (e.target.closest('button') && panelEl.classList.contains('nav-open')) { drawer(false); burger.focus(); } });
    panelEl.addEventListener('keydown', e => { if (e.key === 'Escape' && panelEl.classList.contains('nav-open')) { e.stopPropagation(); drawer(false); burger.focus(); } });
    matchMedia('(max-width: 767px)').addEventListener('change', () => drawer(false));
    const sync = () => tabs.forEach((t, i) => t.setAttribute('aria-current', !!body.querySelector(`[data-section="${items[i].dataset.section}"]:not([hidden])`)));
    new MutationObserver(sync).observe(body, { subtree: true, attributeFilter: ['hidden'] });
    sync();
  }

  // Chart description for screen readers, built from the data table
  const table = $('chartTable'), canvas = $('growthChart');
  if (table && canvas) {
    table.setAttribute('role', 'region');
    table.setAttribute('aria-label', 'Chart figures, scrollable');
    const desc = make('p', 'sr-desc');
    desc.id = 'chartDesc';
    desc.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
    canvas.after(desc);
    canvas.setAttribute('aria-describedby', desc.id);
    const describe = () => {
      const heads = [...table.querySelectorAll('thead th')].map(c => c.textContent.trim());
      const rows = table.querySelectorAll('tbody tr');
      const read = r => [...r.children].map((c, i) => `${heads[i] || ''} ${c.textContent.trim()}`).join(', ');
      desc.textContent = rows.length ? `First point: ${read(rows[0])}. Last point: ${read(rows[rows.length - 1])}.` : '';
    };
    new MutationObserver(describe).observe(table, { childList: true, subtree: true });
    describe();
  }
});
