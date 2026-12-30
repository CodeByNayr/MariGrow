// === GROWTH CHART ===
// Periods, monthly/yearly views, tooltips, legend, scenario comparison and a
// data table. Draws with the bundled Chart.js (js/vendor) and falls back to a
// plain SVG chart if that is unavailable. Listens for 'marigrow:calculated',
// so a chart problem can never stop the calculator results from showing.
// Text is set with textContent only, per the CSP.
(function () {
    'use strict';

    const PERIODS = [[1, '1 yr'], [3, '3 yrs'], [5, '5 yrs'], [10, '10 yrs'], [20, '20 yrs']];
    const VIEWS = [['month', 'Monthly'], ['year', 'Yearly']];
    const SERIES = [
        { key: 'balance', name: 'Total balance', slot: 1, dash: [], about: 'Everything in the account: contributions plus interest after tax.' },
        { key: 'contributions', name: 'Contributions', slot: 2, dash: [7, 4], about: 'Money you put in: starting balance plus monthly deposits.' },
        { key: 'interest', name: 'Interest earned', slot: 3, dash: [2, 3], about: 'Interest added so far, after withholding tax.' }
    ];
    const MAX_SAVED = 2;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const $ = id => document.getElementById(id);

    let years = 5;
    let view = 'year';
    let metric = 'balance';     // what is plotted while comparing
    const hidden = new Set();   // series switched off in the legend
    let saved = [];             // comparison scenarios, kept in memory only
    let nextNumber = 1;
    let current = null;         // { values, compoundType } behind the results
    let chart = null;

    const peso = v => '₱' + formatDisplay(v);
    const signed = v => (v < 0 ? '−' : '+') + peso(Math.abs(v));
    const colour = slot => getComputedStyle(document.documentElement).getPropertyValue('--series-' + slot).trim();
    const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const comparing = () => saved.length > 0;

    function el(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function svg(tag, attrs) {
        const node = document.createElementNS(SVG_NS, tag);
        Object.keys(attrs || {}).forEach(k => node.setAttribute(k, attrs[k]));
        return node;
    }

    function historyOf(s) {
        const v = s.values;
        return simulateMonthByMonth(v.balance, v.monthlyDeposit, years * 12, s.compoundType, v.tier1max, v.rate1, v.rate2, v.taxRate).history;
    }

    function describe(s) {
        const v = s.values;
        const rate = v.rate1 === v.rate2 ? v.rate1 + '%' : v.rate1 + '% / ' + v.rate2 + '%';
        const compound = { daily: 'daily', monthly: 'monthly', annually: 'annual' }[s.compoundType];
        return peso(v.balance) + ' start, ' + peso(v.monthlyDeposit) + ' a month, ' + rate + ' p.a., ' +
            compound + ' compounding, ' + v.taxRate + '% tax';
    }

    const signature = s => JSON.stringify([s.compoundType, ...['balance', 'monthlyDeposit', 'tier1max', 'rate1', 'rate2', 'taxRate'].map(k => s.values[k])]);

    function calendar(month) {
        const d = new Date();
        d.setDate(1); // avoids 31 Jan + 1 month landing in March
        d.setMonth(d.getMonth() + month);
        return d.toLocaleDateString('en-PH', { month: 'short', year: 'numeric' });
    }

    const shortLabel = m => m === 0 ? 'Start' : (view === 'year' ? 'Yr ' + m / 12 : 'Mo ' + m);
    const longLabel = m => m === 0 ? 'Start (today)' :
        (view === 'year' ? 'Year ' + m / 12 : 'Month ' + m) + ' · ' + calendar(m);

    // Everything the chart, tooltip and table need, computed once per redraw.
    function build() {
        const step = view === 'year' ? 12 : 1;
        const scenarios = [{ name: 'Current', values: current.values, compoundType: current.compoundType }, ...saved];
        const runs = scenarios.map(s => ({ ...s, points: historyOf(s).filter(p => p.month % step === 0) }));
        if (!runs.every(r => r.points.every(p => Number.isFinite(p.balance)))) return null;

        const months = runs[0].points.map(p => p.month);
        const lines = comparing()
            ? runs.map((r, i) => ({ name: r.name, slot: i + 1, dash: [[], [7, 4], [2, 3]][i], data: r.points.map(p => p[metric]) }))
            : SERIES.filter(s => !hidden.has(s.key))
                .map(s => ({ name: s.name, slot: s.slot, dash: s.dash, data: runs[0].points.map(p => p[s.key]) }));
        return { runs, months, lines };
    }

    // Extra tooltip lines, shared by Chart.js and the simple chart.
    function details(model, i) {
        const points = model.runs[0].points;
        const p = points[i];
        if (comparing()) {
            return model.runs.slice(1).map(r => r.name + ' vs Current: ' + signed(r.points[i][metric] - p[metric]));
        }
        const out = [];
        if (p.balance > 0) out.push('Interest is ' + (Math.round(p.interest / p.balance * 1000) / 10) + '% of the balance');
        if (i > 0) {
            const prev = points[i - 1];
            out.push('Since ' + (view === 'year' ? 'last year' : 'last month') + ':',
                '  ' + signed(p.contributions - prev.contributions) + ' deposits',
                '  ' + signed(p.interest - prev.interest) + ' interest');
        }
        return out;
    }

    function compact(v) {
        return '₱' + v.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 });
    }

    function drawChartJs(model) {
        const canvas = $('growthChart');
        const text = cssVar('--text-muted'), grid = cssVar('--border');
        const dense = model.months.length > 25;
        chart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: model.months.map(shortLabel),
                datasets: model.lines.map(l => ({
                    label: l.name, data: l.data, borderColor: colour(l.slot), backgroundColor: colour(l.slot),
                    borderDash: l.dash, borderWidth: 2, pointRadius: dense ? 0 : 4, pointHoverRadius: 5, pointHitRadius: 8
                }))
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false }, // the HTML legend below also serves the simple chart
                    tooltip: {
                        padding: 10,
                        callbacks: {
                            title: items => longLabel(model.months[items[0].dataIndex]),
                            label: item => item.dataset.label + ': ' + peso(item.raw),
                            footer: items => details(model, items[0].dataIndex)
                        }
                    }
                },
                scales: {
                    x: { ticks: { color: text, maxRotation: 0, autoSkipPadding: 14 }, grid: { display: false } },
                    y: { beginAtZero: true, ticks: { color: text, callback: compact }, grid: { color: grid } }
                }
            }
        });
    }

    function niceStep(max) {
        const raw = max / 4;
        const power = Math.pow(10, Math.floor(Math.log10(raw)));
        return power * [1, 2, 2.5, 5, 10].find(n => n * power >= raw);
    }

    function drawSimple(model) {
        const holder = $('simpleChart');
        holder.textContent = '';
        holder.hidden = false;
        const w = Math.max(holder.clientWidth, 240), h = Math.max(holder.clientHeight - 56, 220);
        const left = 52, right = 10, top = 10, bottom = 24;
        const max = Math.max(1, ...model.lines.flatMap(l => l.data));
        const step = niceStep(max), ceiling = Math.ceil(max / step) * step;
        const count = model.months.length;
        const x = i => left + (count > 1 ? i / (count - 1) : 0) * (w - left - right);
        const y = v => top + (1 - v / ceiling) * (h - top - bottom);
        const root = svg('svg', { viewBox: '0 0 ' + w + ' ' + h, width: '100%', height: h, role: 'img',
            'aria-label': 'Line chart of savings growth over ' + years + (years === 1 ? ' year' : ' years') + '. The table below has the figures.' });

        for (let v = 0; v <= ceiling + step / 2; v += step) {
            root.appendChild(svg('line', { x1: left, x2: w - right, y1: y(v), y2: y(v), class: 'simple-grid' }));
            const t = svg('text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'simple-tick' });
            t.textContent = compact(v);
            root.appendChild(t);
        }
        const every = Math.max(1, Math.ceil((count - 1) / Math.max(1, Math.floor((w - left) / 56))));
        for (let i = 0; i < count; i += every) {
            const t = svg('text', { x: x(i), y: h - 6, 'text-anchor': i === 0 ? 'start' : (i === count - 1 ? 'end' : 'middle'), class: 'simple-tick' });
            t.textContent = shortLabel(model.months[i]);
            root.appendChild(t);
        }
        model.lines.forEach(l => root.appendChild(svg('polyline', {
            points: l.data.map((v, i) => x(i) + ',' + y(v)).join(' '),
            fill: 'none', stroke: colour(l.slot), 'stroke-width': 2, 'stroke-dasharray': l.dash.join(' ')
        })));
        const cursor = svg('line', { y1: top, y2: h - bottom, x1: 0, x2: 0, class: 'simple-cursor', visibility: 'hidden' });
        root.appendChild(cursor);

        const readout = el('p', 'Tap or point at the chart to see figures.', 'simple-readout');
        const show = event => {
            const box = root.getBoundingClientRect();
            const px = (event.clientX - box.left) * (w / box.width);
            const i = clamp(Math.round((px - left) / (w - left - right) * (count - 1)), 0, count - 1);
            cursor.setAttribute('x1', x(i));
            cursor.setAttribute('x2', x(i));
            cursor.setAttribute('visibility', 'visible');
            readout.textContent = [longLabel(model.months[i]), ...model.lines.map(l => l.name + ' ' + peso(l.data[i]))].join(' · ');
        };
        root.addEventListener('pointermove', show);
        root.addEventListener('pointerdown', show);
        holder.append(root, readout);
    }

    function renderPlot(model) {
        const canvas = $('growthChart');
        if (chart) { chart.destroy(); chart = null; }
        $('simpleChart').hidden = true;
        canvas.hidden = false;
        let failed = typeof Chart === 'undefined';
        if (!failed) {
            try { drawChartJs(model); } catch (e) { failed = true; }
        }
        if (failed) {
            canvas.hidden = true;
            drawSimple(model);
        }
        $('chartFallbackNote').hidden = !failed;
    }

    function swatch(slot, dash) {
        const s = svg('svg', { width: 28, height: 10, 'aria-hidden': 'true', class: 'legend-line' });
        s.appendChild(svg('line', { x1: 0, x2: 28, y1: 5, y2: 5, stroke: colour(slot), 'stroke-width': 3, 'stroke-dasharray': dash.join(' ') }));
        return s;
    }

    function renderLegend(model) {
        const list = $('chartLegend');
        const focused = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
        list.textContent = '';
        const item = (slot, dash, name, about) => {
            const words = el('span');
            words.append(el('b', name), el('small', about));
            return [swatch(slot, dash), words];
        };
        if (comparing()) {
            model.lines.forEach((l, i) => {
                const li = el('li');
                const row = el('div', undefined, 'legend-item');
                row.append(...item(l.slot, l.dash, l.name, describe(model.runs[i])));
                li.appendChild(row);
                if (i > 0) {
                    const remove = el('button', 'Remove', 'legend-remove');
                    remove.type = 'button';
                    remove.setAttribute('aria-label', 'Remove ' + l.name);
                    remove.addEventListener('click', () => {
                        saved.splice(i - 1, 1);
                        render();
                        $('pinScenarioBtn').focus();
                    });
                    li.appendChild(remove);
                }
                list.appendChild(li);
            });
            return;
        }
        SERIES.forEach(s => {
            const li = el('li');
            const b = el('button', undefined, 'legend-item');
            b.type = 'button';
            b.dataset.key = s.key;
            b.setAttribute('aria-pressed', String(!hidden.has(s.key)));
            b.append(...item(s.slot, s.dash, s.name, s.about));
            b.addEventListener('click', () => {
                if (hidden.has(s.key)) hidden.delete(s.key);
                else if (hidden.size < SERIES.length - 1) hidden.add(s.key); // keep at least one line
                render();
            });
            li.appendChild(b);
            list.appendChild(li);
            if (focused === s.key) b.focus();
        });
    }

    function table(caption, head, rows) {
        const t = el('table', undefined, 'data-table');
        t.appendChild(el('caption', caption));
        const headRow = el('tr');
        head.forEach(h => { const th = el('th', h); th.scope = 'col'; headRow.appendChild(th); });
        const thead = el('thead');
        thead.appendChild(headRow);
        const body = el('tbody');
        rows.forEach(cells => {
            const tr = el('tr');
            cells.forEach((c, i) => {
                const cell = el(i === 0 ? 'th' : 'td', c);
                if (i === 0) cell.scope = 'row';
                tr.appendChild(cell);
            });
            body.appendChild(tr);
        });
        t.append(thead, body);
        return t;
    }

    function renderTables(model) {
        const span = years + (years === 1 ? ' year' : ' years');
        const summary = $('compareSummary');
        summary.textContent = '';
        summary.hidden = !comparing();
        if (comparing()) {
            const base = model.runs[0].points.at(-1).balance;
            summary.appendChild(table('After ' + span, ['Scenario', 'Balance', 'vs Current', 'Contributions', 'Interest'],
                model.runs.map((r, i) => {
                    const p = r.points.at(-1);
                    return [r.name, peso(p.balance), i ? signed(p.balance - base) : '—', peso(p.contributions), peso(p.interest)];
                })));
        }

        const holder = $('chartTable');
        holder.textContent = '';
        const when = view === 'year' ? 'Year' : 'Month';
        const head = comparing()
            ? [when, ...model.runs.map(r => r.name)]
            : [when, ...SERIES.map(s => s.name)];
        const rows = model.months.map((m, i) => [shortLabel(m), ...(comparing()
            ? model.runs.map(r => peso(r.points[i][metric]))
            : SERIES.map(s => peso(model.runs[0].points[i][s.key])))]);
        holder.appendChild(table((comparing() ? SERIES.find(s => s.key === metric).name : 'Savings growth') + ' over ' + span, head, rows));
    }

    function renderControls() {
        const isSaved = current && saved.some(s => signature(s) === signature(current));
        const full = saved.length >= MAX_SAVED;
        $('pinScenarioBtn').disabled = !current || full || isSaved;
        $('metricPicker').hidden = !comparing();
        $('clearScenariosBtn').hidden = !comparing();
        $('compareHint').textContent = !comparing()
            ? 'Save the current numbers, then change any input and calculate to see both side by side.'
            : (isSaved ? 'Now change an input (for example the monthly deposit) to see the difference.'
                : (full ? 'You can compare up to ' + MAX_SAVED + ' saved scenarios. Remove one to save another.'
                    : 'You can save one more scenario.')) + ' Saved scenarios are cleared when you close or reload the page.';
    }

    function render() {
        if (!current) return;
        renderControls();
        const model = build();
        $('chartError').hidden = !!model;
        $('chartBody').hidden = !model;
        if (!model) return;
        const note = [];
        note.push(comparing()
            ? 'Each line is one scenario’s ' + SERIES.find(s => s.key === metric).name.toLowerCase() + '.'
            : 'The gap between Total balance and Contributions is the interest you earned.');
        if (view === 'month' && model.runs.some(r => r.compoundType === 'annually')) note.push('Annual compounding adds interest once every 12 months, so the line steps.');
        note.push('Projections assume rates and deposits stay the same.');
        $('chartDescription').textContent = note.join(' ');
        renderLegend(model);
        renderTables(model);
        renderPlot(model);
    }

    function choices(holderId, options, selected, pick) {
        const holder = $(holderId);
        options.forEach(([value, label]) => {
            const b = el('button', label);
            b.type = 'button';
            b.setAttribute('aria-pressed', String(value === selected));
            b.addEventListener('click', () => {
                pick(value);
                [...holder.children].forEach(c => c.setAttribute('aria-pressed', String(c === b)));
                render();
            });
            holder.appendChild(b);
        });
    }

    choices('chartPeriod', PERIODS, years, v => { years = v; });
    choices('chartView', VIEWS, view, v => { view = v; });
    choices('chartMetric', SERIES.map(s => [s.key, s.name]), metric, v => { metric = v; });

    $('pinScenarioBtn').addEventListener('click', () => {
        // Apply any edit that auto-calculate has not picked up yet.
        if (window.InputStatus && window.InputStatus.isStale()) calculate();
        if (!current || saved.length >= MAX_SAVED || saved.some(s => signature(s) === signature(current))) return;
        saved.push({ name: 'Saved ' + nextNumber++, values: { ...current.values }, compoundType: current.compoundType });
        render();
    });

    function clearScenarios() {
        saved = [];
        nextNumber = 1;
        render();
    }
    $('clearScenariosBtn').addEventListener('click', () => { clearScenarios(); $('pinScenarioBtn').focus(); });
    window.GrowthChart = { clearScenarios };

    document.addEventListener('marigrow:calculated', e => {
        current = e.detail;
        render();
    });

    // Follow an operating-system theme change, and keep the simple chart sized.
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { if (!$('simpleChart').hidden) render(); }, 150);
    });
})();
