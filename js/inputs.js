// === INPUT PANEL: TIER DISTRIBUTION + CALCULATION STATUS ===
// Loaded after script.js and uses its globals (LIMITS, parseRawNumber,
// formatDisplay, clamp, calculate). No inline handlers, per the CSP.
(function () {
    'use strict';

    const FIELDS = ['balance', 'monthlyDeposit', 'compoundType', 'tier1max', 'rate1', 'rate2', 'taxRate', 'savingsGoal'];
    const AUTO_DELAY = 600;
    const $ = id => document.getElementById(id);

    let last = null;      // inputs behind the results on screen
    let lastAt = null;    // when they were calculated
    let auto = true;
    let timer = null;

    function read(id) {
        const el = $(id);
        if (id === 'compoundType') return el.value;
        return LIMITS[id].isCurrency ? parseRawNumber(el.value) : parseFloat(el.value);
    }

    function isChanged(id) {
        if (!last) return false;
        const now = read(id);
        const before = id === 'compoundType' ? last.compoundType : last.values[id];
        // A currency field showing 0.00 empties itself on focus; that is not an edit.
        if (Number.isNaN(now) && before === 0 && document.activeElement === $(id)) return false;
        return now !== before;
    }

    // Safe to calculate without correcting anything the person typed.
    function inputsAreComplete() {
        return Object.keys(LIMITS).every(id => {
            const v = read(id);
            return Number.isFinite(v) && v >= LIMITS[id].min && v <= LIMITS[id].max;
        });
    }

    function setText(id, text) {
        const el = $(id);
        if (el.textContent !== text) el.textContent = text; // avoids repeat screen reader announcements
    }

    function timeLabel(date) {
        return date.toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
    }

    function renderStatus() {
        let count = 0;
        FIELDS.forEach(id => {
            const changed = isChanged(id);
            if (changed) count++;
            $(id).classList.toggle('is-changed', changed);
            document.querySelector('label[for="' + id + '"]')?.classList.toggle('is-changed', changed);
        });
        const stale = count > 0;
        $('calcStatus').dataset.state = stale ? 'stale' : 'current';
        setText('calcStatusTitle', stale ? 'Needs recalculation' : (last ? 'Results are up to date' : 'Not calculated yet'));
        const parts = [];
        if (stale) parts.push(count + (count === 1 ? ' field changed' : ' fields changed'));
        if (lastAt) parts.push('Last calculated ' + timeLabel(lastAt));
        setText('calcStatusDetail', parts.join(' · '));
        // With auto-calculate on, a change is only pending for a moment, so the
        // results banner appears just for values that cannot be applied yet.
        $('staleBanner').hidden = !(stale && (!auto || !inputsAreComplete()));
    }

    function renderTiers() {
        const num = id => {
            const v = read(id);
            return Number.isFinite(v) ? clamp(v, LIMITS[id].min, LIMITS[id].max) : 0;
        };
        const balance = num('balance'), max = num('tier1max');
        const part1 = Math.min(balance, max), part2 = Math.max(balance - max, 0);
        const pct = part => balance > 0 ? (part / balance) * 100 : 0;
        const pctText = part => {
            const p = pct(part);
            if (p > 0 && p < 0.1) return 'under 0.1% of balance';
            if (p < 100 && p > 99.9) return 'over 99.9% of balance';
            return (Math.round(p * 10) / 10) + '% of balance';
        };
        [[1, part1], [2, part2]].forEach(([n, part]) => {
            $('tierFill' + n).style.width = pct(part) + '%';
            setText('tierRate' + n, '· ' + num('rate' + n) + '% p.a.');
            setText('tierAmount' + n, '₱' + formatDisplay(part));
            setText('tierPct' + n, pctText(part));
        });
        let note;
        if (balance <= 0) note = 'Enter an account balance to see the split.';
        else if (part2 > 0) note = 'The first ₱' + formatDisplay(max) + ' earns the Tier 1 rate. Only the amount above it earns the Tier 2 rate.';
        else note = '₱' + formatDisplay(max - balance) + ' more before any of your balance reaches Tier 2.';
        setText('tierNote', note);
    }

    function refresh() {
        renderTiers();
        renderStatus();
    }

    function recalculateIfPending(options) {
        clearTimeout(timer);
        if (auto && FIELDS.some(isChanged) && inputsAreComplete()) calculate(options);
    }

    document.addEventListener('marigrow:calculated', e => {
        clearTimeout(timer);
        last = e.detail;
        lastAt = new Date();
        refresh();
    });

    window.InputStatus = {
        isAuto: () => auto,
        setAuto(on) { auto = !!on; clearTimeout(timer); if (last) renderStatus(); },
        isStale: () => FIELDS.some(isChanged),
        refresh
    };

    document.addEventListener('DOMContentLoaded', () => {
        FIELDS.forEach(id => {
            const el = $(id);
            const onEdit = () => {
                refresh();
                clearTimeout(timer);
                if (auto) timer = setTimeout(() => recalculateIfPending({ live: true }), AUTO_DELAY);
            };
            el.addEventListener('input', onEdit);
            el.addEventListener('change', onEdit);
            // Runs after the field's own blur handler has validated and formatted it.
            el.addEventListener('focusout', () => { recalculateIfPending(); refresh(); });
            el.addEventListener('keydown', e => {
                if (e.key === 'Enter') { sanitizeField(id); calculate(); }
            });
        });
        $('staleRecalcBtn').addEventListener('click', () => calculate());
        refresh();
    });
})();
