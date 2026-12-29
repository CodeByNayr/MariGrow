// === SETTINGS / ABOUT PANEL ===
function openSettings() {
    document.getElementById('settingsOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
    document.getElementById('closeSettingsBtn')?.focus();
}

function closeSettings() {
    document.getElementById('settingsOverlay').classList.remove('open');
    document.body.style.overflow = '';
    document.getElementById('settingsBtn')?.focus();
}

function closeSettingsOnOverlay(event) {
    if (event.target.id === 'settingsOverlay') closeSettings();
}

// === DEFAULTS, PRESETS & LOCAL STORAGE ===
// The factory defaults (matches the values baked into index.html), used by
// both the Reset button and as a fallback wherever a stored/preset value
// is missing.
const DEFAULT_VALUES = {
    balance: 0,
    monthlyDeposit: 0,
    tier1max: 1000000,
    rate1: 3.25,
    rate2: 3.75,
    taxRate: 20,
    savingsGoal: 0,
    compoundType: 'monthly'
};

// Illustrative example scenarios only — NOT official MariBank products or
// recommendations. They just pre-fill plausible numbers so people have a
// starting point to explore from.
const PRESETS = {
    beginner:  { balance: 1000,  monthlyDeposit: 500,  tier1max: 1000000, rate1: 3.25, rate2: 3.75, taxRate: 20, savingsGoal: 10000,   compoundType: 'monthly' },
    emergency: { balance: 5000,  monthlyDeposit: 1500, tier1max: 1000000, rate1: 3.25, rate2: 3.75, taxRate: 20, savingsGoal: 30000,   compoundType: 'daily' },
    shortterm: { balance: 2000,  monthlyDeposit: 3000, tier1max: 1000000, rate1: 3.25, rate2: 3.75, taxRate: 20, savingsGoal: 60000,   compoundType: 'monthly' },
    longterm:  { balance: 20000, monthlyDeposit: 5000, tier1max: 1000000, rate1: 3.25, rate2: 3.75, taxRate: 20, savingsGoal: 1000000, compoundType: 'daily' }
};

const STORAGE_KEY = 'marigrow_inputs_v1';

// Preferences (theme, number format, auto-save, ...) live under this key.
// It is declared here, not in settings.js, so the storage helpers below and
// the Settings panels agree on exactly one name.
const SETTINGS_KEY = 'marigrow_settings_v1';

// Shown in Settings > About & Help. Edit these when you ship a new version.
const APP_INFO = {
    name: 'MariGrow',
    version: '1.0.6',
    developer: 'Independent developer',
    contact: ''   // optional: add a public email or link and it appears in About
};

// === SAFE LOCAL STORAGE ===
// Every read/write of Local Storage goes through these helpers so failures
// (private browsing, blocked site data, a full quota) are noticed, shown in
// Settings > Presets & Default > Storage status, and never crash the app.
let storageError = null;        // { kind: 'full' | 'blocked', message } | null
let storageErrorToasted = false;

function describeStorageError(e) {
    const full = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    return full
        ? { kind: 'full', message: 'Browser storage is full, so MariGrow could not save.' }
        : { kind: 'blocked', message: 'Browser storage is blocked or unavailable (private browsing or disabled site data).' };
}

function noteStorageChange() {
    document.dispatchEvent(new Event('marigrow:storage'));
}

function noteStorageFailure(e) {
    storageError = describeStorageError(e);
    if (!storageErrorToasted) {
        storageErrorToasted = true;
        showToast('Could not save to this browser. Your numbers will not be remembered.');
    }
    noteStorageChange();
}

function storageSet(key, value) {
    try {
        localStorage.setItem(key, value);
        storageError = null;
        noteStorageChange();
        return true;
    } catch (e) {
        noteStorageFailure(e);
        return false;
    }
}

function storageRemove(key) {
    try {
        localStorage.removeItem(key);
        noteStorageChange();
        return true;
    } catch (e) {
        noteStorageFailure(e);
        return false;
    }
}

// Writes and removes a throwaway key to prove storage really works.
function checkStorageAvailable() {
    try {
        const k = '__marigrow_test__';
        localStorage.setItem(k, '1');
        localStorage.removeItem(k);
        storageError = null;
        return true;
    } catch (e) {
        storageError = describeStorageError(e);
        return false;
    }
}

// "Save current calculator inputs automatically" (Settings > Presets & Default).
// Read once at startup so it is known before the first calculate(); the
// Settings panel keeps it in sync through setAutoSave().
let autoSaveOn = (function () {
    try {
        const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        return !(raw && raw.autoSave === false);
    } catch (e) { return true; }
})();
function setAutoSave(on) { autoSaveOn = !!on; }
function isAutoSaveOn() { return autoSaveOn; }

// Asks first when "Confirm before destructive actions" is on. settings.js
// supplies the real dialog; until it loads, actions simply go ahead.
function confirmAction(options) {
    return typeof window.confirmDestructive === 'function'
        ? window.confirmDestructive(options)
        : Promise.resolve(true);
}

// The user's own custom preset — separate from STORAGE_KEY (which just
// remembers whatever was last on screen). Once this is set, it's what
// loads when the app is opened, instead of the last-session inputs.
const DEFAULT_STORAGE_KEY = 'marigrow_default_v1';

// Writes a plain object of field values into the actual form controls,
// formatting currency fields the same way sanitizeField does.
function applyValuesToForm(vals) {
    Object.keys(LIMITS).forEach(id => {
        if (vals[id] === undefined) return;
        const el = document.getElementById(id);
        if (!el) return;
        el.value = LIMITS[id].isCurrency ? formatNumber(vals[id]) : String(vals[id]);
    });
    if (vals.compoundType) {
        const sel = document.getElementById('compoundType');
        if (sel && ['daily', 'monthly', 'annually'].includes(vals.compoundType)) {
            sel.value = vals.compoundType;
        }
    }
}

function resetToDefaults() {
    applyValuesToForm(DEFAULT_VALUES);
    clearStoredInputs();
    calculate();
}

// Same factory-defaults reset as the main Reset button, but reachable from
// Quick Presets — it does NOT touch the user's saved "My Default" preset,
// just the values currently on screen.
async function resetPresetsToFactory() {
    const ok = await confirmAction({
        title: 'Reset calculator values?',
        message: 'This puts every calculator field back to its factory value and removes the automatically saved inputs. Your My Default and settings are not touched.',
        confirmLabel: 'Reset values'
    });
    if (!ok) return;
    resetToDefaults();
    showToast('↺ Reset to factory defaults');
    closeSettings();
}

// The main-screen Reset button: same action, same confirmation.
async function resetFromMainButton() {
    const ok = await confirmAction({
        title: 'Reset calculator values?',
        message: 'Every calculator field goes back to its factory value. Your My Default and settings are not touched.',
        confirmLabel: 'Reset values'
    });
    if (ok) resetToDefaults();
}

function applyPreset(name) {
    if (name === 'default') {
        applyUserDefault();
        return;
    }
    const preset = PRESETS[name];
    if (!preset) return;
    applyValuesToForm(preset);
    calculate(); // also re-saves to storage
    closeSettings(); // Quick Presets now lives in Settings — close it so the result is visible
}

// === USER-DEFINED "MY DEFAULT" PRESET ===
// Unlike the fixed PRESETS above, this one's values come from the user's
// own inputs. Stored separately from the plain last-session snapshot so
// it survives Reset and takes priority over it on load.
function saveUserDefaultToStorage(values, compoundType) {
    return storageSet(DEFAULT_STORAGE_KEY, JSON.stringify({ ...values, compoundType }));
}

function loadUserDefaultFromStorage() {
    try {
        const raw = localStorage.getItem(DEFAULT_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function hasUserDefault() {
    try {
        return localStorage.getItem(DEFAULT_STORAGE_KEY) !== null;
    } catch (e) {
        return false;
    }
}

// Captures whatever is currently in the form (validated the same way
// Calculate does) and saves it as the user's Default preset.
async function saveCurrentAsDefault() {
    if (hasUserDefault()) {
        const ok = await confirmAction({
            title: 'Replace My Default?',
            message: 'Your saved My Default will be overwritten with the values currently in the calculator.',
            confirmLabel: 'Replace',
            danger: false
        });
        if (!ok) return;
    }
    const { values, compoundType } = collectSanitizedValues();
    const ok = saveUserDefaultToStorage(values, compoundType);
    calculate();
    showToast(ok ? '⭐ Saved as your Default' : 'Could not save: browser storage is unavailable');
    updateDefaultPresetUI();
}

function applyUserDefault() {
    const def = loadUserDefaultFromStorage();
    if (!def) {
        showToast('No Default saved yet');
        return;
    }
    applyValuesToForm(def);
    calculate();
    closeSettings();
}

// Reflects whether a Default has been saved yet, both on the preset
// button itself and in the hint text underneath the Save button.
function updateDefaultPresetUI() {
    const has = hasUserDefault();
    const btn = document.getElementById('defaultPresetBtn');
    if (btn) btn.classList.toggle('preset-btn-default-set', has);

    const hintEl = document.getElementById('saveDefaultHint');
    if (hintEl) {
        hintEl.textContent = has
            ? 'Loads automatically every time you open MariGrow. Tap the button above again to update it.'
            : 'Not set yet — fill in your numbers on the main screen, then come back here and tap the button above. It will load automatically next time you open MariGrow.';
    }
}

// Everything here runs entirely in the browser — nothing is ever sent to a
// server. localStorage is wrapped in try/catch since it can throw in
// private-browsing modes or when the user has disabled it.
function saveInputsToStorage(values, compoundType) {
    if (!autoSaveOn) return;
    storageSet(STORAGE_KEY, JSON.stringify({ ...values, compoundType }));
}

function loadInputsFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        applyValuesToForm(data);
    } catch (e) {
        // Corrupt or inaccessible storage — ignore and keep the page defaults.
    }
}

function clearStoredInputs() {
    storageRemove(STORAGE_KEY);
}

// On open: if the user has saved their own Default, that's what loads —
// otherwise fall back to restoring whatever was last on screen. Runs
// before the very first calculate().
document.addEventListener('DOMContentLoaded', () => {
    const userDefault = loadUserDefaultFromStorage();
    if (userDefault) {
        applyValuesToForm(userDefault);
    } else if (autoSaveOn) {
        loadInputsFromStorage();
    }
});

// === WIRE UP EVENTS (no inline handlers, per CSP) ===
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('closeSettingsBtn')?.addEventListener('click', closeSettings);
    document.getElementById('settingsOverlay')?.addEventListener('click', closeSettingsOnOverlay);
    document.getElementById('calculateBtn')?.addEventListener('click', calculate);
    document.getElementById('exportBtn')?.addEventListener('click', exportToPDF);
    document.getElementById('resetBtn')?.addEventListener('click', resetFromMainButton);
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });
    document.getElementById('saveDefaultBtn')?.addEventListener('click', saveCurrentAsDefault);
    document.getElementById('resetPresetsBtn')?.addEventListener('click', resetPresetsToFactory);
    updateDefaultPresetUI();
});

// === INPUT VALIDATION CONFIG ===
// Strict min/max bounds for every numeric input. Adjust these to match
// your institution's real product limits.
const LIMITS = {
    balance:        { min: 0, max: 100000000, isCurrency: true },
    monthlyDeposit: { min: 0, max: 1000000,   isCurrency: true },
    tier1max:       { min: 0, max: 999999999, isCurrency: true },
    rate1:          { min: 0, max: 100,       isCurrency: false },
    rate2:          { min: 0, max: 100,       isCurrency: false },
    taxRate:        { min: 0, max: 100,       isCurrency: false },
    savingsGoal:    { min: 0, max: 999999999, isCurrency: true }
};

const FIELD_LABELS = {
    balance: 'Account Balance',
    monthlyDeposit: 'Monthly Deposit',
    tier1max: 'Tier 1 Max Balance',
    rate1: 'Tier 1 Rate',
    rate2: 'Tier 2 Rate',
    taxRate: 'Withholding Tax',
    savingsGoal: 'Savings Goal'
};

// === NUMBER FORMATTING ===
function formatNumber(num) {
    return num.toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// Display-only formatting for results, summary and chart. Follows the number
// format chosen in Settings > General (js/settings.js). Inputs keep using
// formatNumber above so typing and parsing always stay en-PH.
let displayLocale = 'en-PH';
function setDisplayLocale(locale) {
    displayLocale = locale;
}
function formatDisplay(num) {
    return num.toLocaleString(displayLocale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// Parses a string to a number, preserving NaN when the value is not a
// usable number (used to detect invalid input rather than silently hiding it).
function parseRawNumber(str) {
    if (typeof str !== 'string') return NaN;
    const cleaned = str.replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return parseFloat(cleaned);
}

// Backwards-compatible helper: same as parseRawNumber but defaults to 0.
function parseFormattedNumber(str) {
    const val = parseRawNumber(str);
    return isNaN(val) ? 0 : val;
}

function clamp(value, min, max) {
    if (isNaN(value)) return min;
    return Math.min(Math.max(value, min), max);
}

// === TOAST (shadowed pop-up indicator) ===
let toastTimeoutId = null;
function showToast(message) {
    const toast = document.getElementById('maxToast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
        toast.classList.remove('show');
    }, 1500);
}

// Reads a field's current value, validates it against LIMITS, clamps it
// into range, writes the corrected value back into the input, and reports
// whether the original input was invalid or out of range.
function sanitizeField(id, writeBack = true) {
    const el = document.getElementById(id);
    const limits = LIMITS[id];
    if (!el || !limits) return { value: 0, wasAdjusted: false, reason: null };

    const raw = limits.isCurrency ? parseRawNumber(el.value) : parseFloat(el.value);
    const wasNaN = isNaN(raw);
    const numeric = wasNaN ? limits.min : raw;
    const clamped = clamp(numeric, limits.min, limits.max);

    let reason = null;
    if (wasNaN) reason = 'invalid';
    else if (numeric > limits.max) reason = 'max';
    else if (numeric < limits.min) reason = 'min';
    const wasAdjusted = reason !== null;

    if (writeBack) el.value = limits.isCurrency ? formatNumber(clamped) : String(clamped);
    return { value: clamped, wasAdjusted, reason };
}

function maxBalanceToastMessage() {
    return `Maximum balance is ₱${LIMITS.balance.max.toLocaleString('en-PH')}`;
}

// Auto-format and validate inputs on blur; restrict live typing to numeric characters
document.addEventListener('DOMContentLoaded', () => {
    Object.keys(LIMITS).forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const limits = LIMITS[id];

        el.addEventListener('blur', () => {
            const result = sanitizeField(id);
            if (id === 'balance' && result.reason === 'max') {
                showToast(maxBalanceToastMessage());
            }
        });

        if (limits.isCurrency) {
            el.addEventListener('focus', () => {
                const val = parseRawNumber(el.value);
                // Treat 0 the same as "no value yet" so typing starts fresh
                // instead of appending after a leading 0 (e.g. "0" + "1" = "01").
                el.value = (isNaN(val) || val === 0) ? '' : val;
            });

            // Strip anything that isn't a digit or a single decimal point
            el.addEventListener('input', () => {
                let v = el.value.replace(/[^0-9.]/g, '');
                const firstDot = v.indexOf('.');
                if (firstDot !== -1) {
                    v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
                }

                // Remove leading zeros not part of a decimal (e.g. "01000" -> "1000",
                // but keep "0.5" and a lone "0" while the user is still typing).
                if (/^0[0-9]/.test(v)) {
                    v = v.replace(/^0+/, '');
                }

                // Enforce the balance ceiling live, not just on blur
                if (id === 'balance') {
                    const numeric = parseFloat(v);
                    if (!isNaN(numeric) && numeric > LIMITS.balance.max) {
                        v = String(LIMITS.balance.max);
                        showToast(maxBalanceToastMessage());
                    }
                }

                el.value = v;
            });
        }
    });
    calculate();
});

// === TIERED RATE CALCULATION ===
function getTieredRate(balance, tier1Max, rate1, rate2) {
    if (balance <= tier1Max) {
        return { rate: rate1, interest: balance * rate1 };
    } else {
        const tier1Interest = tier1Max * rate1;
        const tier2Interest = (balance - tier1Max) * rate2;
        return { rate: rate2, interest: tier1Interest + tier2Interest };
    }
}

// === MONTH-BY-MONTH SIMULATION ===
// Realistic engine: each month, interest is credited on the balance that
// actually existed that month, THEN the monthly deposit is added — so a
// deposit only starts earning interest from the following month, instead
// of being lumped in at the very end as if it had been there all along.
// Returns per-month history so the chart/goal calculator can show
// contributions vs. interest vs. total balance over time.
function simulateMonthByMonth(principal, monthlyDeposit, totalMonths, compoundType, tier1Max, rate1, rate2, taxRate) {
    const DAYS_PER_MONTH = 365 / 12; // average, used for daily-compounding sub-steps

    let balance = principal;
    let totalContributions = principal;
    let totalInterestNet = 0;
    const history = [{ month: 0, balance, contributions: totalContributions, interest: totalInterestNet }];

    for (let m = 1; m <= totalMonths; m++) {
        // Re-evaluate the tiered rate every month, since the balance (and
        // therefore which tier applies) can change as deposits/interest come in.
        const { interest: annualInterestAtBalance } = getTieredRate(balance, tier1Max, rate1 / 100, rate2 / 100);
        const annualRate = balance > 0 ? annualInterestAtBalance / balance : 0;

        let grossInterest = 0;
        if (compoundType === 'daily') {
            const dailyRate = annualRate / 365;
            grossInterest = balance * (Math.pow(1 + dailyRate, DAYS_PER_MONTH) - 1);
        } else if (compoundType === 'monthly') {
            grossInterest = balance * (annualRate / 12);
        } else { // annually — credited only once every 12 months
            grossInterest = (m % 12 === 0) ? balance * annualRate : 0;
        }

        const netInterest = grossInterest * (1 - taxRate / 100);
        balance += netInterest;
        totalInterestNet += netInterest;

        // Deposit lands after this month's interest — it starts earning next month.
        balance += monthlyDeposit;
        totalContributions += monthlyDeposit;

        history.push({ month: m, balance, contributions: totalContributions, interest: totalInterestNet });
    }

    return { total: balance, totalInterest: totalInterestNet, totalDeposits: totalContributions, history };
}

// For spans shorter than a month (12 hours / 1 day / 30 days) there's no
// monthly-deposit event to simulate — just compound the starting balance
// daily for that many days.
function calculateShortPeriod(principal, years, tier1Max, rate1, rate2, taxRate) {
    const { interest: annualInterest } = getTieredRate(principal, tier1Max, rate1 / 100, rate2 / 100);
    const annualRate = principal > 0 ? annualInterest / principal : 0;
    const dailyRate = annualRate / 365;
    const days = years * 365;

    const grossInterest = principal * (Math.pow(1 + dailyRate, days) - 1);
    const netInterest = grossInterest * (1 - taxRate / 100);

    return { total: principal + netInterest, totalInterest: netInterest, totalDeposits: principal };
}

// Dispatches to the short-period formula or the full month-by-month
// simulation depending on how long the period is.
function calculatePeriodResult(principal, monthlyDeposit, years, compoundType, tier1Max, rate1, rate2, taxRate) {
    if (years < 1 / 12) {
        return calculateShortPeriod(principal, years, tier1Max, rate1, rate2, taxRate);
    }
    const totalMonths = Math.round(years * 12);
    return simulateMonthByMonth(principal, monthlyDeposit, totalMonths, compoundType, tier1Max, rate1, rate2, taxRate);
}

// === MAIN CALCULATE — ALL PERIODS WORK! ===
// Validates + clamps every numeric field (writing corrected values back
// into the inputs, same as before) and reads the compounding period.
// Shared by calculate() and Save-as-Default so both read the form the
// same way.
function collectSanitizedValues(writeBack = true) {
    const adjustedFields = [];
    const values = {};
    Object.keys(LIMITS).forEach(id => {
        const result = sanitizeField(id, writeBack);
        values[id] = result.value;
        if (result.wasAdjusted) adjustedFields.push(FIELD_LABELS[id]);
        if (id === 'balance' && result.reason === 'max') {
            showToast(maxBalanceToastMessage());
        }
    });

    let compoundType = document.getElementById('compoundType').value;
    if (!['daily', 'monthly', 'annually'].includes(compoundType)) {
        compoundType = 'monthly';
    }

    return { values, compoundType, adjustedFields };
}

// { live: true } is used by auto-calculate: it reads the fields without
// reformatting them, so the number being typed is left alone.
function calculate(options) {
    const live = !!options && options.live === true;
    const { values, compoundType, adjustedFields } = collectSanitizedValues(!live);

    const balance = values.balance;
    const monthlyDeposit = values.monthlyDeposit;
    const tier1Max = values.tier1max;
    const rate1 = values.rate1;
    const rate2 = values.rate2;
    const taxRate = values.taxRate;
    const savingsGoal = values.savingsGoal;

    // Remember these inputs locally (this device only) so they're still
    // here next time the page loads.
    saveInputsToStorage(values, compoundType);

    const periods = [
        ['12 Hours', 0.5/365],
        ['1 Day', 1/365],
        ['30 Days', 30/365],
        ['6 Months', 0.5],
        ['1 Year', 1],
        ['2 Years', 2],
        ['5 Years', 5],
        ['10 Years', 10],
        ['20 Years', 20]
    ];

    // Build the results list with safe DOM APIs (textContent only — no
    // innerHTML — so nothing here can ever be interpreted as markup).
    const resultsEl = document.getElementById('results');
    resultsEl.textContent = ''; // clear previous results without innerHTML
    const resultsFragment = document.createDocumentFragment();

    // === INPUT SUMMARY ===
    // A quick recap of exactly what was calculated, shown right after the
    // results so it's clear which numbers produced them.
    const summaryEl = document.getElementById('inputSummary');
    if (summaryEl) {
        summaryEl.textContent = '';
        const summaryFragment = document.createDocumentFragment();

        const heading = document.createElement('h3');
        heading.textContent = 'Input Summary';
        summaryFragment.appendChild(heading);

        const compoundLabelMap = { daily: 'Daily', monthly: 'Monthly', annually: 'Annually' };
        const rateLabel = tier1Max > 0 && rate1 !== rate2
            ? `${rate1}% up to ₱${formatDisplay(tier1Max)}, ${rate2}% above`
            : `${rate1}%`;

        const summaryItems = [
            ['Starting Balance', `₱${formatDisplay(balance)}`],
            ['Monthly Deposit', `₱${formatDisplay(monthlyDeposit)}`],
            ['Interest Rate', rateLabel],
            ['Compounding', compoundLabelMap[compoundType] || compoundType],
            ['Tax', `${taxRate}%`]
        ];

        summaryItems.forEach(([label, value]) => {
            const row = document.createElement('div');
            row.className = 'summary-row';
            const l = document.createElement('span');
            l.className = 'summary-label';
            l.textContent = label;
            const v = document.createElement('span');
            v.className = 'summary-value';
            v.textContent = value;
            row.appendChild(l);
            row.appendChild(v);
            summaryFragment.appendChild(row);
        });

        summaryEl.appendChild(summaryFragment);
    }

    let calculationFailed = false;

    periods.forEach(([label, years]) => {
        // ONE formula for EVERY period — no more zero!
        const result = calculatePeriodResult(balance, monthlyDeposit, years, compoundType, tier1Max, rate1, rate2, taxRate);

        // Defense in depth: inputs are already clamped above, but if a
        // future edit ever lets an unsafe value through, refuse to render
        // Infinity/NaN rather than showing a broken or misleading result.
        if (!Number.isFinite(result.total) || !Number.isFinite(result.totalInterest)) {
            calculationFailed = true;
            return;
        }

        const row = document.createElement('div');
        row.className = 'row';

        const left = document.createElement('div');
        const title = document.createElement('div');
        title.className = 'title';
        title.textContent = label;
        const interestLine = document.createElement('div');
        interestLine.textContent = `Interest: ₱${formatDisplay(result.totalInterest)}`;
        left.appendChild(title);
        left.appendChild(interestLine);

        const money = document.createElement('div');
        money.className = 'money';
        money.textContent = `₱${formatDisplay(result.total)}`;

        row.appendChild(left);
        row.appendChild(money);
        resultsFragment.appendChild(row);
    });

    // Savings Goal
    let goalMonthsForChart = null;
    if (savingsGoal > 0) {
        const goalResult = calculateTimeToGoal(balance, monthlyDeposit, savingsGoal, compoundType, tier1Max, rate1, rate2, taxRate);

        const goalBox = document.createElement('div');
        goalBox.className = 'goal-box';

        const goalHeading = document.createElement('h3');
        goalHeading.textContent = `Savings Goal: ₱${formatDisplay(savingsGoal)}`;
        goalBox.appendChild(goalHeading);

        if (!goalResult.reachable) {
            const msg = document.createElement('div');
            msg.textContent = goalResult.message;
            goalBox.appendChild(msg);
        } else {
            goalMonthsForChart = goalResult.years * 12 + goalResult.months;

            const timeLine = document.createElement('div');
            timeLine.textContent = 'Time to reach goal: ';
            const timeStrong = document.createElement('strong');
            timeStrong.textContent = goalResult.years > 0
                ? `${goalResult.years} yr ${goalResult.months} mo`
                : `${goalResult.months} months`;
            timeLine.appendChild(timeStrong);
            goalBox.appendChild(timeLine);

            const goalDetails = [
                ['Years', String(goalResult.years)],
                ['Months', String(goalResult.months)],
                ['Estimated Final Balance', `₱${formatDisplay(goalResult.finalBalance)}`],
                ['Total Contributions', `₱${formatDisplay(goalResult.totalContributions)}`],
                ['Estimated Interest', `₱${formatDisplay(goalResult.totalInterest)}`]
            ];
            goalDetails.forEach(([label, value]) => {
                const row = document.createElement('div');
                row.className = 'goal-detail-row';
                const l = document.createElement('span');
                l.textContent = label;
                const v = document.createElement('strong');
                v.textContent = value;
                row.appendChild(l);
                row.appendChild(v);
                goalBox.appendChild(row);
            });
        }

        resultsFragment.appendChild(goalBox);
    }

    resultsEl.appendChild(resultsFragment);

    // === SUMMARY CARDS (desktop dashboard) ===
    const project = years => calculatePeriodResult(balance, monthlyDeposit, years, compoundType, tier1Max, rate1, rate2, taxRate);
    const oneYear = project(1);
    const fiveYears = project(5);
    const money = v => Number.isFinite(v) ? `₱${formatDisplay(v)}` : 'Not available';
    let goalText = 'No goal set';
    if (savingsGoal > 0) {
        if (goalMonthsForChart === null) goalText = 'Not reachable';
        else if (goalMonthsForChart === 0) goalText = 'Reached';
        else {
            const y = Math.floor(goalMonthsForChart / 12);
            const m = goalMonthsForChart % 12;
            goalText = y > 0 ? `${y} yr ${m} mo` : `${m} mo`;
        }
    }
    [['kpiBalance1', money(oneYear.total)],
     ['kpiInterest1', money(oneYear.totalInterest)],
     ['kpiBalance5', money(fiveYears.total)],
     ['kpiGoal', goalText]].forEach(([id, text]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    });

    // === GROWTH CHART ===
    // A real month-by-month projection (not just the snapshot periods above)
    // so the chart shows contributions, interest, and total balance as
    // smooth, continuous lines over time. Runs out to the savings-goal
    // date if one was reachable, otherwise a fixed 20-year horizon.
    const chartMonths = Math.min(Math.max(goalMonthsForChart || 240, 12), 1200);
    const chartSim = simulateMonthByMonth(balance, monthlyDeposit, chartMonths, compoundType, tier1Max, rate1, rate2, taxRate);
    const sampleEveryMonths = chartMonths > 60 ? 12 : (chartMonths > 24 ? 3 : 1);
    const chartPoints = chartSim.history.filter((pt, idx) => idx % sampleEveryMonths === 0 || idx === chartSim.history.length - 1);

    const chartLabels = chartPoints.map(pt => {
        const y = Math.floor(pt.month / 12);
        const m = pt.month % 12;
        if (pt.month === 0) return 'Start';
        return m === 0 ? `Yr ${y}` : `Yr ${y}, Mo ${m}`;
    });
    const chartContributions = chartPoints.map(pt => Number(pt.contributions.toFixed(2)));
    const chartInterest = chartPoints.map(pt => Number(pt.interest.toFixed(2)));
    const chartTotal = chartPoints.map(pt => Number(pt.balance.toFixed(2)));

    drawChart(chartLabels, { contributions: chartContributions, interest: chartInterest, total: chartTotal });

    // Let the user know if anything they entered was out of range, or if a
    // result couldn't be calculated safely.
    const warningEl = document.getElementById('inputWarning');
    if (warningEl) {
        if (calculationFailed) {
            warningEl.textContent = 'One or more results could not be calculated safely with these inputs. Please review the values above.';
            warningEl.style.display = 'block';
        } else if (adjustedFields.length > 0) {
            warningEl.textContent = `Adjusted to a valid range: ${adjustedFields.join(', ')}.`;
            warningEl.style.display = 'block';
        } else {
            warningEl.style.display = 'none';
        }
    }

    // js/inputs.js uses this to know which inputs the results reflect.
    document.dispatchEvent(new CustomEvent('marigrow:calculated', { detail: { values, compoundType } }));
}

// === TIME TO GOAL CALCULATOR ===
// Already simulated month-by-month (this part never used the flawed lump
// formula) — now also returns the full breakdown the UI needs, not just
// a "X years" string.
function calculateTimeToGoal(principal, monthlyDeposit, goal, compoundType, tier1Max, rate1, rate2, taxRate) {
    if (principal <= 0 && monthlyDeposit <= 0) {
        return { reachable: false, message: 'Add a balance or monthly deposit' };
    }
    if (principal >= goal) {
        return {
            reachable: true, years: 0, months: 0,
            finalBalance: principal, totalContributions: principal, totalInterest: 0
        };
    }

    let balance = principal;
    let totalContributions = principal;
    let totalInterestNet = 0;
    let months = 0;
    const maxMonths = 1200; // 100 years

    while (balance < goal && months < maxMonths) {
        const { interest: annualInterestAtBalance } = getTieredRate(balance, tier1Max, rate1 / 100, rate2 / 100);
        const annualRate = balance > 0 ? annualInterestAtBalance / balance : 0;

        let grossInterest = 0;
        if (compoundType === 'daily') {
            grossInterest = balance * (Math.pow(1 + annualRate / 365, 365 / 12) - 1);
        } else if (compoundType === 'monthly') {
            grossInterest = balance * (annualRate / 12);
        } else {
            grossInterest = ((months + 1) % 12 === 0) ? balance * annualRate : 0;
        }

        const netInterest = grossInterest * (1 - taxRate / 100);
        balance += netInterest;
        totalInterestNet += netInterest;

        balance += monthlyDeposit;
        totalContributions += monthlyDeposit;
        months++;
    }

    if (months >= maxMonths && balance < goal) {
        return { reachable: false, message: 'More than 100 years — try a larger deposit or balance' };
    }

    return {
        reachable: true,
        years: Math.floor(months / 12),
        months: months % 12,
        finalBalance: balance,
        totalContributions,
        totalInterest: totalInterestNet
    };
}
