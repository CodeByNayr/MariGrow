// === DASHBOARD: SIMPLE / DETAILED MODE, SECTION SHORTCUTS, BACK TO TOP ===
// Loaded after script.js and before settings.js, which saves the chosen mode.
(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const nav = $('dashNav'), toTop = $('toTopBtn');
    const links = [...nav.querySelectorAll('[data-target]')];
    const folds = [...document.querySelectorAll('details[data-adv]')];
    const modeButtons = [...document.querySelectorAll('[data-mode]')];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const behavior = () => reduceMotion.matches ? 'auto' : 'smooth';
    let onMode = () => {};

    // Simple closes the advanced sections and Detailed opens them. Each one can
    // still be opened or closed by hand afterwards.
    function setMode(mode) {
        modeButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
        folds.forEach(d => { d.open = mode === 'detailed'; });
    }

    modeButtons.forEach(b => b.addEventListener('click', () => {
        setMode(b.dataset.mode);
        onMode(b.dataset.mode);
        update();
    }));

    window.Dashboard = { setMode, onModeChange(fn) { onMode = fn; } };

    links.forEach(link => link.addEventListener('click', () => {
        const target = $(link.dataset.target);
        if (target.tagName === 'DETAILS') target.open = true;
        target.scrollIntoView({ behavior: behavior(), block: 'start' });
    }));

    function update() {
        const line = nav.getBoundingClientRect().bottom + 24;
        let active = null;
        links.forEach(link => {
            if ($(link.dataset.target).getBoundingClientRect().top <= line) active = link;
        });
        links.forEach(link => {
            if (link === active) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
        toTop.hidden = window.scrollY < 500;
        // The second gear is only needed once the header has scrolled away.
        nav.classList.toggle('is-stuck', window.scrollY > 0 && nav.getBoundingClientRect().top <= 0);
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: behavior() }));

    // A warning about a hidden field is no use, so open the section holding it.
    // Also keeps the one-line summary of the advanced inputs current.
    document.addEventListener('marigrow:calculated', e => {
        const v = e.detail.values;
        const period = { daily: 'Daily', monthly: 'Monthly', annually: 'Annual' }[e.detail.compoundType];
        $('advSummary').textContent = v.rate1 + '% / ' + v.rate2 + '% p.a. · ' + period + ' · ' + v.taxRate + '% tax';
        const warning = $('inputWarning').textContent;
        if ($('inputWarning').style.display === 'block' && /Tier|Tax/.test(warning)) $('advInputs').open = true;
    });

    // PDF export and printing always include every section.
    let closedBeforePrint = [];
    window.addEventListener('beforeprint', () => {
        closedBeforePrint = folds.filter(d => !d.open);
        closedBeforePrint.forEach(d => { d.open = true; });
    });
    window.addEventListener('afterprint', () => closedBeforePrint.forEach(d => { d.open = false; }));

    update();
})();
