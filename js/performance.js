// === SAVINGS PERFORMANCE + GOAL TRACKER ===
// Redraws after every calculation using the same engine as the rest of the
// app (script.js). Text is set with textContent only, per the CSP.
(function () {
    'use strict';

    const PERIODS = [[1, '1 yr'], [5, '5 yrs'], [10, '10 yrs'], [20, '20 yrs']];
    const MILESTONES = [25, 50, 75, 100];
    const $ = id => document.getElementById(id);

    let years = 1;
    let inputs = null; // { values, compoundType } behind the results on screen

    const peso = v => '₱' + formatDisplay(v);
    const set = (id, text) => { $(id).textContent = text; };

    function percent(part, whole) {
        const p = whole > 0 ? (part / whole) * 100 : 0;
        if (p > 0 && p < 0.1) return 'under 0.1%';
        if (p < 100 && p > 99.9) return 'over 99.9%';
        return (Math.round(p * 10) / 10) + '%';
    }

    function simulate(months) {
        const v = inputs.values;
        return simulateMonthByMonth(v.balance, v.monthlyDeposit, months, inputs.compoundType, v.tier1max, v.rate1, v.rate2, v.taxRate);
    }

    function duration(months) {
        const y = Math.floor(months / 12), m = months % 12;
        return [y ? y + ' yr' : '', m ? m + ' mo' : ''].filter(Boolean).join(' ');
    }

    function monthName(monthsAhead) {
        const d = new Date();
        d.setDate(1); // avoids 31 Jan + 1 month landing in March
        d.setMonth(d.getMonth() + monthsAhead);
        return d.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
    }

    function renderPerformance() {
        const months = years * 12;
        const r = simulate(months);
        const start = inputs.values.balance;
        const ids = ['perfFinal', 'perfDeposited', 'perfGross', 'perfTax', 'perfNet', 'perfGrowth'];
        const ok = [r.total, r.grossInterest, r.totalInterest, r.totalDeposits].every(Number.isFinite);

        set('perfCaption', 'Projection over ' + years + (years === 1 ? ' year' : ' years') + ', assuming rates and deposits stay the same.');
        if (!ok) ids.forEach(id => set(id, 'Not available'));

        const deposited = ok ? r.totalDeposits : 0;
        const net = ok ? r.totalInterest : 0;
        const gross = ok ? r.grossInterest : 0;
        const tax = Math.max(gross - net, 0);
        const beforeTax = deposited + gross;
        const final = deposited + net;

        if (ok) {
            set('perfFinal', peso(r.total));
            set('perfDeposited', peso(deposited));
            set('perfGross', peso(gross));
            set('perfTax', peso(tax));
            set('perfNet', peso(net));
            set('perfGrowth', peso((r.total - start) / months));
        }
        set('perfDepositedNote', peso(start) + ' starting + ' + peso(deposited - start) + ' added');
        set('perfTaxNote', inputs.values.taxRate + '% of interest');
        set('perfGrowthNote', 'Deposits and net interest. Interest alone: ' + peso(net / months));

        [['Deposit', deposited], ['Net', net], ['Tax', tax]].forEach(([name, amount]) => {
            const share = beforeTax > 0 ? (amount / beforeTax) * 100 : 0;
            const bar = $('split' + name);
            bar.style.flex = share > 0 ? share + ' 1 0' : '0 0 0';
            bar.style.display = share > 0 ? 'block' : 'none';
            bar.title = percent(amount, beforeTax);
        });
        [['Deposit', deposited], ['Gross', gross], ['Net', net], ['Tax', tax]].forEach(([name, amount]) => {
            set('split' + name + 'Amt', peso(amount));
            set('split' + name + 'Pct', percent(amount, beforeTax));
        });
        set('splitSummary', final > 0
            ? 'Of your ' + peso(final) + ' final balance, ' + peso(deposited) + ' is money you put in and ' + peso(net) + ' is interest after tax.'
            : 'Enter a balance or monthly deposit to see the split.');
        set('splitCaption', 'Shares are of ' + peso(beforeTax) + ' (contributions plus gross interest, before tax). Gross interest is net interest plus tax.');
    }

    function renderGoal() {
        const v = inputs.values;
        const goal = v.savingsGoal, balance = v.balance;
        $('goalEmpty').hidden = goal > 0;
        $('goalBody').hidden = !(goal > 0);
        if (!(goal > 0)) return;

        const progress = Math.min(balance / goal, 1) * 100;
        // Round down so 99.96% never reads as 100%.
        const shown = Math.floor(progress * 10) / 10;
        set('goalPercent', shown + '%');
        set('goalOfTarget', 'of your ' + peso(goal) + ' goal saved today');
        $('goalFill').style.width = progress + '%';
        $('goalTrack').setAttribute('aria-valuenow', String(shown));
        set('goalCurrent', peso(balance));
        set('goalTarget', peso(goal));
        set('goalRemaining', peso(Math.max(goal - balance, 0)));

        const result = calculateTimeToGoal(balance, v.monthlyDeposit, goal, inputs.compoundType, v.tier1max, v.rate1, v.rate2, v.taxRate);
        const months = result.reachable ? result.years * 12 + result.months : null;
        const reached = balance >= goal;

        $('goalPlan').hidden = reached || !result.reachable;
        if (reached) {
            set('goalDate', 'Reached');
            set('goalDuration', 'Your balance already meets the target');
            return;
        }
        if (!result.reachable) {
            set('goalDate', 'Not reachable');
            set('goalDuration', result.message);
            return;
        }
        set('goalDate', monthName(months));
        set('goalDuration', 'In ' + duration(months));

        const history = simulate(months).history;
        const list = $('goalTimeline');
        list.textContent = '';
        MILESTONES.forEach(mark => {
            const amount = goal * mark / 100;
            const done = balance >= amount;
            const hit = done ? null : history.find(p => p.balance >= amount);
            const item = document.createElement('li');
            if (done) item.className = 'done';
            const what = document.createElement('span');
            const strong = document.createElement('b');
            strong.textContent = mark + '%';
            what.append(strong, ' · ' + peso(amount));
            const when = document.createElement('span');
            when.textContent = done ? 'Already reached' : monthName(hit.month) + ' (' + duration(hit.month) + ')';
            item.append(what, when);
            list.appendChild(item);
        });
        set('goalAtEnd', 'At completion: ' + peso(result.finalBalance) + ' balance, made of ' +
            peso(result.totalContributions) + ' contributions and ' + peso(result.totalInterest) + ' interest after tax. Dates count monthly deposits from this month.');
    }

    function buildPeriods() {
        const holder = $('perfPeriod');
        PERIODS.forEach(([value, label]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            b.setAttribute('aria-pressed', String(value === years));
            b.addEventListener('click', () => {
                years = value;
                [...holder.children].forEach(c => c.setAttribute('aria-pressed', String(c === b)));
                if (inputs) renderPerformance();
            });
            holder.appendChild(b);
        });
    }

    buildPeriods();
    document.addEventListener('marigrow:calculated', e => {
        inputs = e.detail;
        renderPerformance();
        renderGoal();
    });
})();
