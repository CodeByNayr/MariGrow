// === SETTINGS: DROPDOWN MENU + GENERAL / CALCULATOR PREFERENCE PANELS ===
// Loaded after script.js and uses its globals (LIMITS, formatNumber,
// parseRawNumber, calculate, resetToDefaults, showToast, openSettings...).
// No inline handlers or styles anywhere, per the CSP.
(function () {
    'use strict';

    // SETTINGS_KEY, storageSet/Remove and the other storage helpers live in script.js.
    const LOCALES = { 'en-PH': '1,234.56', 'de-DE': '1.234,56', 'fr-FR': '1 234,56' };
    const COMPOUND = [['daily', 'Daily'], ['monthly', 'Monthly'], ['annually', 'Annually']];
    const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']];
    const LANGS = ['en', 'fil'];
    const DEFAULTS = { locale: 'en-PH', compound: 'monthly', goal: 0, theme: 'system', accent: 'orange', lang: 'en', autoSave: true, confirm: true, autoCalc: true, dashMode: 'simple' };

    // True only when nothing has ever been saved on this device, so the
    // General defaults apply to a genuine first launch and never overwrite
    // numbers the person has already worked with.
    const firstRun = (function () {
        try {
            return localStorage.getItem(STORAGE_KEY) === null &&
                   localStorage.getItem(DEFAULT_STORAGE_KEY) === null;
        } catch (e) { return true; }
    })();

    function loadSettings() {
        const out = Object.assign({}, DEFAULTS);
        try {
            const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY));
            if (raw && typeof raw === 'object') {
                if (raw.locale in LOCALES) out.locale = raw.locale;
                if (COMPOUND.some(c => c[0] === raw.compound)) out.compound = raw.compound;
                if (THEMES.some(t => t[0] === raw.theme)) out.theme = raw.theme;
                if (['orange','blue','green','purple'].includes(raw.accent)) out.accent = raw.accent;
                if (LANGS.includes(raw.lang)) out.lang = raw.lang;
                out.autoSave = raw.autoSave !== false;
                out.confirm = raw.confirm !== false;
                out.autoCalc = raw.autoCalc !== false;
                if (raw.dashMode === 'detailed') out.dashMode = 'detailed';
                const g = Number(raw.goal);
                if (Number.isFinite(g)) out.goal = Math.min(Math.max(g, 0), LIMITS.savingsGoal.max);
            }
        } catch (e) { /* storage unavailable or corrupt: use defaults */ }
        return out;
    }

    const S = loadSettings();

    function saveSettings() {
        return storageSet(SETTINGS_KEY, JSON.stringify(S));
    }

    // Saves, then says so (or says it failed) in the heading of the card used.
    let noteTimer;
    function savePref(control) {
        const ok = saveSettings();
        const note = control.closest('.set-card').querySelector('.saved-note');
        clearTimeout(noteTimer);
        document.querySelectorAll('.saved-note').forEach(n => { n.textContent = ''; });
        note.classList.toggle('failed', !ok);
        note.textContent = ok ? '✓ Saved' : 'Not saved: browser storage failed';
        if (ok) noteTimer = setTimeout(() => { note.textContent = ''; }, 2500);
    }

    // A group of fixed buttons where exactly one is pressed.
    function bindChoices(box, get, pick) {
        const buttons = box.querySelectorAll('button[data-value]');
        function draw() {
            buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === get())));
        }
        buttons.forEach(b => b.addEventListener('click', () => { pick(b.dataset.value); draw(); }));
        draw();
        return draw;
    }

    const $ = id => document.getElementById(id);

    // --- Theme, language and number format (applied before first paint of results) ---
    function applyTheme() {
        document.documentElement.setAttribute('data-theme', S.theme);
        document.documentElement.setAttribute('data-accent', S.accent);
    }
    function applyLang() {
        document.documentElement.setAttribute('lang', S.lang);
    }
    applyTheme();
    applyLang();
    setDisplayLocale(S.locale);
    setAutoSave(S.autoSave);
    InputStatus.setAuto(S.autoCalc);
    Dashboard.setMode(S.dashMode);
    Dashboard.onModeChange(mode => { S.dashMode = mode; saveSettings(); });

    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (media && media.addEventListener) {
        media.addEventListener('change', () => { if (S.theme === 'system') calculate(); });
    }

    // --- Small helpers ---
    function buildSeg(box, options, getValue, onPick) {
        function draw() {
            box.textContent = '';
            options.forEach(([value, label]) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.textContent = label;
                b.setAttribute('aria-pressed', String(getValue() === value));
                b.addEventListener('click', () => { onPick(value); draw(); });
                box.appendChild(b);
            });
        }
        draw();
        return draw;
    }

    // Same typing rules as the main currency inputs: digits and one dot.
    function cleanCurrencyTyping(el) {
        let v = el.value.replace(/[^0-9.]/g, '');
        const dot = v.indexOf('.');
        if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '');
        if (/^0[0-9]/.test(v)) v = v.replace(/^0+/, '');
        el.value = v;
    }

    function debounce(fn, ms) {
        let id;
        return function () { clearTimeout(id); id = setTimeout(fn, ms); };
    }

    // --- General panel ---
    const prefFormat = $('prefFormat');
    const prefGoal = $('prefGoal');
    const prefLang = $('prefLang');
    let drawPrefCompound, drawPrefTheme, drawPrefAccent;

    function updateFormatExample() {
        $('prefFormatExample').textContent = '₱' + (1234567.89).toLocaleString(S.locale, {
            minimumFractionDigits: 2, maximumFractionDigits: 2
        });
    }

    function syncGeneral() {
        prefFormat.value = S.locale;
        prefLang.value = S.lang;
        drawPrefAccent();
        prefGoal.value = formatNumber(S.goal);
        updateFormatExample();
        drawPrefCompound();
        drawPrefTheme();
    }

    function initGeneral() {
        drawPrefAccent = bindChoices($('prefAccent'), () => S.accent, v => {
            S.accent = v; savePref($('prefAccent')); applyTheme(); calculate();
        });
        drawPrefCompound = buildSeg($('prefCompound'), COMPOUND, () => S.compound, v => {
            S.compound = v; savePref($('prefCompound'));
        });
        drawPrefTheme = bindChoices($('prefTheme'), () => S.theme, v => {
            S.theme = v; savePref($('prefTheme')); applyTheme(); calculate();
        });

        prefFormat.addEventListener('change', () => {
            if (!(prefFormat.value in LOCALES)) return;
            S.locale = prefFormat.value;
            savePref(prefFormat); setDisplayLocale(S.locale); updateFormatExample(); calculate();
        });

        prefLang.addEventListener('change', () => {
            if (!LANGS.includes(prefLang.value)) return;
            S.lang = prefLang.value;
            savePref(prefLang); applyLang();
        });

        prefGoal.addEventListener('focus', () => {
            const v = parseRawNumber(prefGoal.value);
            prefGoal.value = (isNaN(v) || v === 0) ? '' : v;
        });
        prefGoal.addEventListener('input', () => {
            cleanCurrencyTyping(prefGoal);
            const v = parseFloat(prefGoal.value);
            S.goal = isNaN(v) ? 0 : Math.min(Math.max(v, 0), LIMITS.savingsGoal.max);
            savePref(prefGoal);
        });
        prefGoal.addEventListener('blur', () => { prefGoal.value = formatNumber(S.goal); });
    }

    // --- Calculator Preference panel (a second view of the main form) ---
    const CALC_FIELDS = [
        ['cpTier1', 'tier1max', true],
        ['cpRate1', 'rate1', false],
        ['cpRate2', 'rate2', false],
        ['cpTax', 'taxRate', false],
        ['cpDeposit', 'monthlyDeposit', true],
        ['cpGoal', 'savingsGoal', true]
    ];
    let drawCpCompound;
    const recalcSoon = debounce(() => {
        if (InputStatus.isAuto()) calculate(); else InputStatus.refresh();
    }, 250);

    function syncCalc() {
        CALC_FIELDS.forEach(([panelId, formId]) => {
            const src = $(formId), dst = $(panelId);
            if (src && dst) dst.value = src.value;
        });
        drawCpCompound();
    }

    function initCalc() {
        drawCpCompound = buildSeg($('cpCompound'), COMPOUND, () => $('compoundType').value, v => {
            $('compoundType').value = v; recalcSoon();
        });

        CALC_FIELDS.forEach(([panelId, formId, isCurrency]) => {
            const el = $(panelId), target = $(formId);
            if (!el || !target) return;

            if (isCurrency) {
                el.addEventListener('focus', () => {
                    const v = parseRawNumber(el.value);
                    el.value = (isNaN(v) || v === 0) ? '' : v;
                });
            }
            el.addEventListener('input', () => {
                if (isCurrency) cleanCurrencyTyping(el);
                target.value = el.value;
                recalcSoon();
            });
            el.addEventListener('blur', () => {
                // Validate and format the main field; recalculate only if allowed.
                if (InputStatus.isAuto()) calculate();
                else { sanitizeField(formId); InputStatus.refresh(); }
                el.value = target.value; // mirror the corrected value back
            });
        });

        let armedTimer = null;
        const restoreBtn = $('restoreCalcBtn'), restoreLabel = $('restoreCalcLabel');
        function disarm() {
            clearTimeout(armedTimer);
            restoreBtn.classList.remove('restore-armed');
            restoreLabel.textContent = 'Restore original calculator values';
        }
        restoreBtn.addEventListener('click', () => {
            if (!restoreBtn.classList.contains('restore-armed')) {
                restoreBtn.classList.add('restore-armed');
                restoreLabel.textContent = 'Tap again to restore';
                armedTimer = setTimeout(disarm, 4000);
                return;
            }
            disarm();
            resetToDefaults();
            syncCalc();
            showToast('↺ Original calculator values restored');
        });
    }


    // --- Confirmation dialog (used by every destructive action) ---
    const cOverlay = $('confirmOverlay'), cOk = $('confirmOkBtn'), cCancel = $('confirmCancelBtn');
    let confirmResolve = null, confirmReturnFocus = null;

    function closeConfirm(result) {
        cOverlay.hidden = true;
        const resolve = confirmResolve;
        confirmResolve = null;
        if (confirmReturnFocus && document.contains(confirmReturnFocus)) confirmReturnFocus.focus();
        if (resolve) resolve(result);
    }

    // Resolves true when the action may go ahead. With "Confirm before
    // destructive actions" switched off it resolves true without asking.
    window.confirmDestructive = function (opts) {
        if (!S.confirm && !opts.always) return Promise.resolve(true);
        if (confirmResolve) closeConfirm(false);
        return new Promise(resolve => {
            confirmResolve = resolve;
            confirmReturnFocus = document.activeElement;
            $('confirmTitle').textContent = opts.title || 'Are you sure?';
            $('confirmMsg').textContent = opts.message || '';
            cOk.textContent = opts.confirmLabel || 'Confirm';
            cOk.className = opts.danger === false ? '' : 'danger-btn';
            cOverlay.hidden = false;
            cCancel.focus(); // the safe choice is the default
        });
    };

    function initConfirm() {
        cOk.addEventListener('click', () => closeConfirm(true));
        cCancel.addEventListener('click', () => closeConfirm(false));
        cOverlay.addEventListener('click', e => { if (e.target === cOverlay) closeConfirm(false); });
        cOverlay.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.stopPropagation(); closeConfirm(false); return; }
            if (e.key !== 'Tab') return;
            e.stopPropagation();
            const first = cCancel, last = cOk;
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
    }

    // --- Switches (role="switch" buttons) ---
    function bindSwitch(el, get, set) {
        function draw() { el.setAttribute('aria-checked', String(get())); }
        el.addEventListener('click', () => { set(!get()); draw(); });
        draw();
        return draw;
    }

    // --- Storage status (Presets & Default) and stored-data list (Privacy & Security) ---
    const STORED_ITEMS = [
        [STORAGE_KEY, 'Last calculator inputs', 'The numbers you most recently entered, restored when you return.'],
        [DEFAULT_STORAGE_KEY, 'My Default', 'Your own starting values, loaded every time you open MariGrow.'],
        [SETTINGS_KEY, 'Settings', 'Theme, number format, language and the options in this menu.'],
        [LOCK_KEY, 'Privacy lock', 'A scrambled form of your MariGrow passcode, if you turn the lock on.']
    ];

    function inspectKey(key) {
        let raw;
        try { raw = localStorage.getItem(key); } catch (e) { return { state: 'error', bytes: 0 }; }
        if (raw === null) return { state: 'empty', bytes: 0 };
        let ok = false;
        try { const v = JSON.parse(raw); ok = !!v && typeof v === 'object'; } catch (e) { ok = false; }
        return { state: ok ? 'saved' : 'corrupt', bytes: raw.length * 2 }; // Local Storage is UTF-16
    }

    function formatBytes(n) {
        return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB';
    }

    const STATE_LABEL = { saved: 'Saved', empty: 'Empty', corrupt: 'Unreadable', error: 'Unavailable' };

    function pill(state) {
        const el = document.createElement('span');
        el.className = 'pill pill-' + state;
        el.textContent = STATE_LABEL[state];
        return el;
    }

    function renderStorageStatus() {
        const available = checkStorageAvailable();
        const info = STORED_ITEMS.map(([key, name, desc]) => ({ name, desc, ...inspectKey(key) }));
        const total = info.reduce((sum, i) => sum + i.bytes, 0);
        const anyCorrupt = info.some(i => i.state === 'corrupt');

        // Status card
        const box = $('storageStatus');
        box.textContent = '';
        const head = document.createElement('div');
        head.className = 'status-head ' + (available && !storageError ? 'ok' : 'bad');
        const dot = document.createElement('span');
        dot.className = 'status-dot';
        const headText = document.createElement('strong');
        headText.textContent = available ? 'Browser storage is working' : 'Browser storage is not working';
        head.appendChild(dot);
        head.appendChild(headText);
        box.appendChild(head);

        if (!available || storageError) {
            const err = document.createElement('p');
            err.className = 'status-error';
            err.textContent = (storageError ? storageError.message : 'Browser storage is unavailable.') +
                (storageError && storageError.kind === 'full'
                    ? ' Clear locally stored data in Privacy & Security, or free up browser space, then check again.'
                    : ' You can still use every calculation. Your numbers just will not be remembered after you close the page.');
            box.appendChild(err);
        }
        info.forEach(i => {
            const row = document.createElement('div');
            row.className = 'kv-row';
            const l = document.createElement('span');
            l.textContent = i.name;
            const r = document.createElement('span');
            r.className = 'kv-right';
            if (i.bytes) {
                const sz = document.createElement('small');
                sz.textContent = formatBytes(i.bytes);
                r.appendChild(sz);
            }
            r.appendChild(pill(i.state));
            row.appendChild(l);
            row.appendChild(r);
            box.appendChild(row);
        });
        const foot = document.createElement('p');
        foot.className = 'set-hint';
        foot.textContent = 'Used by MariGrow: ' + formatBytes(total) + ' of roughly 5 MB your browser allows per site.' +
            (anyCorrupt ? ' Unreadable entries are ignored; clear locally stored data to remove them.' : '');
        box.appendChild(foot);

        // Privacy list
        const list = $('storedList');
        list.textContent = '';
        info.forEach(i => {
            const li = document.createElement('li');
            const top = document.createElement('div');
            top.className = 'stored-top';
            const name = document.createElement('strong');
            name.textContent = i.name;
            top.appendChild(name);
            top.appendChild(pill(i.state));
            const d = document.createElement('div');
            d.className = 'stored-desc';
            d.textContent = i.desc;
            li.appendChild(top);
            li.appendChild(d);
            list.appendChild(li);
        });
    }

    document.addEventListener('marigrow:storage', () => {
        if (!overlay.classList.contains('open')) return;
        if (!$('secData').hidden || !$('secPrivacy').hidden) renderStorageStatus();
        updateDefaultPresetUI();
    });

    // --- Presets & Default panel ---
    let drawAutoSave;
    const EDITOR_FIELDS = [
        ['balance', 'Account balance (₱)'],
        ['monthlyDeposit', 'Monthly deposit (₱)'],
        ['tier1max', 'Tier 1 max balance (₱)'],
        ['rate1', 'Tier 1 rate (%)'],
        ['rate2', 'Tier 2 rate (%)'],
        ['taxRate', 'Withholding tax (%)'],
        ['savingsGoal', 'Savings goal (₱)']
    ];
    let editorCompound = 'monthly', drawEditorCompound = null;

    function autoSaveDescription() {
        $('autoSaveDesc').textContent = S.autoSave
            ? 'Remembers what you typed on this device and restores it next time.'
            : 'Off: nothing new is saved and MariGrow starts fresh each time. Inputs saved earlier stay until you clear them.';
    }

    function buildEditor() {
        const holder = $('defaultEditorFields');
        EDITOR_FIELDS.forEach(([id, text]) => {
            const lab = document.createElement('label');
            lab.setAttribute('for', 'de_' + id);
            lab.textContent = text;
            const input = document.createElement('input');
            input.id = 'de_' + id;
            input.autocomplete = 'off';
            if (LIMITS[id].isCurrency) {
                input.type = 'text';
                input.inputMode = 'decimal';
                input.maxLength = 16;
                input.addEventListener('focus', () => {
                    const v = parseRawNumber(input.value);
                    input.value = (isNaN(v) || v === 0) ? '' : v;
                });
                input.addEventListener('input', () => cleanCurrencyTyping(input));
                input.addEventListener('blur', () => {
                    const v = clamp(parseRawNumber(input.value), LIMITS[id].min, LIMITS[id].max);
                    input.value = formatNumber(v);
                });
            } else {
                input.type = 'number';
                input.step = id === 'taxRate' ? '0.5' : '0.01';
                input.min = LIMITS[id].min;
                input.max = LIMITS[id].max;
            }
            holder.appendChild(lab);
            holder.appendChild(input);
        });
        const lab = document.createElement('label');
        lab.id = 'deCompoundLabel';
        lab.textContent = 'Compounding';
        const seg = document.createElement('div');
        seg.className = 'seg';
        seg.id = 'deCompound';
        seg.setAttribute('role', 'group');
        seg.setAttribute('aria-labelledby', 'deCompoundLabel');
        holder.appendChild(lab);
        holder.appendChild(seg);
        drawEditorCompound = buildSeg(seg, COMPOUND, () => editorCompound, v => { editorCompound = v; });
    }

    function openEditor() {
        const def = loadUserDefaultFromStorage() || DEFAULT_VALUES;
        EDITOR_FIELDS.forEach(([id]) => {
            const v = Number(def[id]);
            const safe = Number.isFinite(v) ? clamp(v, LIMITS[id].min, LIMITS[id].max) : DEFAULT_VALUES[id];
            $('de_' + id).value = LIMITS[id].isCurrency ? formatNumber(safe) : String(safe);
        });
        editorCompound = COMPOUND.some(c => c[0] === def.compoundType) ? def.compoundType : 'monthly';
        drawEditorCompound();
        $('defaultEditorMsg').textContent = hasUserDefault()
            ? 'Editing your saved My Default. The calculator on screen is not changed until you load it.'
            : 'No My Default saved yet. These start from the factory values.';
        $('defaultEditor').hidden = false;
        $('editDefaultBtn').setAttribute('aria-expanded', 'true');
        $('de_' + EDITOR_FIELDS[0][0]).focus();
    }

    function closeEditor() {
        $('defaultEditor').hidden = true;
        $('editDefaultBtn').setAttribute('aria-expanded', 'false');
    }

    function saveEditor(e) {
        e.preventDefault();
        const values = {}, invalid = [], adjusted = [];
        EDITOR_FIELDS.forEach(([id, text]) => {
            const el = $('de_' + id);
            const raw = LIMITS[id].isCurrency ? parseRawNumber(el.value) : parseFloat(el.value);
            const label = text.replace(/ \(.*\)$/, '');
            if (isNaN(raw)) { invalid.push(label); return; }
            const v = clamp(raw, LIMITS[id].min, LIMITS[id].max);
            if (v !== raw) adjusted.push(label);
            values[id] = v;
            el.value = LIMITS[id].isCurrency ? formatNumber(v) : String(v);
        });
        const msg = $('defaultEditorMsg');
        if (invalid.length) {
            msg.textContent = 'Enter a number for: ' + invalid.join(', ') + '.';
            return;
        }
        if (!saveUserDefaultToStorage(values, editorCompound)) {
            msg.textContent = 'Could not save: browser storage is unavailable. See Storage status below.';
            showToast('Could not save: browser storage is unavailable');
            return;
        }
        updateDefaultPresetUI();
        closeEditor();
        $('editDefaultBtn').focus();
        showToast(adjusted.length ? '⭐ My Default saved (some values adjusted to valid range)' : '⭐ My Default updated');
    }

    function refreshAfterSettingsChange() {
        applyTheme(); applyLang(); setDisplayLocale(S.locale);
        setAutoSave(S.autoSave);
        InputStatus.setAuto(S.autoCalc);
        Dashboard.setMode(S.dashMode);
        drawAutoCalc();
    }

    function initPresets() {
        drawAutoSave = bindSwitch($('autoSaveSwitch'), () => S.autoSave, v => {
            S.autoSave = v; saveSettings(); setAutoSave(v); autoSaveDescription();
            if (v) calculate(); // save what is on screen right away
            showToast(v ? '✓ Auto-save on' : 'Auto-save off');
        });
        autoSaveDescription();

        buildEditor();
        $('editDefaultBtn').addEventListener('click', () => {
            if ($('defaultEditor').hidden) openEditor(); else closeEditor();
        });
        $('defaultEditorCancel').addEventListener('click', () => { closeEditor(); $('editDefaultBtn').focus(); });
        $('defaultEditor').addEventListener('submit', saveEditor);

        $('recheckStorageBtn').addEventListener('click', () => {
            renderStorageStatus();
            showToast(storageError ? 'Storage problem found' : '✓ Storage looks fine');
        });

        $('exportPdfSettingsBtn').addEventListener('click', () => {
            closeSettings();
            setTimeout(exportToPDF, 150); // let the panel disappear before printing
        });

        $('clearInputsBtn').addEventListener('click', async () => {
            const ok = await confirmDestructive({
                title: 'Clear saved calculator inputs?',
                message: 'The automatically saved inputs are deleted from this browser. Your My Default and settings are kept, and the numbers on screen are not changed.',
                confirmLabel: 'Clear inputs'
            });
            if (!ok) return;
            showToast(storageRemove(STORAGE_KEY) ? '🗑 Saved inputs cleared' : 'Could not clear: browser storage is unavailable');
            renderStorageStatus();
        });

        $('resetSettingsBtn').addEventListener('click', async () => {
            const ok = await confirmDestructive({
                title: 'Reset all settings?',
                message: 'Theme, accent color, number format, language, default period and goal, auto-save and confirmations go back to factory defaults. Your calculator values and My Default are kept.',
                confirmLabel: 'Reset settings'
            });
            if (!ok) return;
            Object.assign(S, DEFAULTS);
            saveSettings();
            refreshAfterSettingsChange();
            calculate();
            drawAutoSave(); autoSaveDescription(); drawConfirm();
            syncGeneral();
            renderStorageStatus();
            showToast('↺ Settings reset to factory defaults');
        });
    }

    // --- Auto-calculate switch (main screen, beside the calculation status) ---
    let drawAutoCalc;
    function initAutoCalc() {
        drawAutoCalc = bindSwitch($('autoCalcSwitch'), () => S.autoCalc, v => {
            S.autoCalc = v; saveSettings(); InputStatus.setAuto(v);
            if (v && InputStatus.isStale()) calculate();
        });
    }

    // --- Privacy & Security panel ---
    let drawConfirm;
    function initPrivacy() {
        drawConfirm = bindSwitch($('confirmSwitch'), () => S.confirm, v => {
            S.confirm = v; saveSettings();
            showToast(v ? '✓ Confirmations on' : 'Confirmations off');
        });

        $('clearAllBtn').addEventListener('click', async () => {
            const ok = await confirmDestructive({
                title: 'Clear all locally stored data?',
                message: 'This permanently deletes your saved inputs, My Default and settings from this browser, and returns the calculator to its factory values. Download a backup first if you may want them again. It cannot be undone.',
                confirmLabel: 'Clear everything'
            });
            if (!ok) return;
            window.GrowthChart?.clearScenarios();
            const results = STORED_ITEMS.map(([key]) => storageRemove(key));
            if (results.includes(false)) {
                showToast('Could not clear: browser storage is unavailable');
                renderStorageStatus();
                return;
            }
            Object.assign(S, DEFAULTS); // in memory only, so storage stays empty
            refreshAfterSettingsChange();
            setAutoSave(false);          // calculate() must not write anything back yet
            applyValuesToForm(DEFAULT_VALUES);
            calculate();
            setAutoSave(true);
            drawAutoSave(); autoSaveDescription(); drawConfirm();
            syncGeneral();
            renderStorageStatus();
            showToast('🗑 All local data cleared');
        });
    }

    // --- About & Help panel ---
    function initAbout() {
        $('aboutName').textContent = APP_INFO.name;
        $('aboutVersion').textContent = 'Version ' + APP_INFO.version;
        $('aboutDeveloper').textContent = APP_INFO.developer;
        if (APP_INFO.contact) {
            $('aboutContact').textContent = APP_INFO.contact;
            $('aboutContactRow').hidden = false;
        }
    }

    // --- Dropdown menu ---
    const trigger = $('settingsBtn'), menu = $('settingsMenu'), overlay = $('settingsOverlay');
    const returnToGear = () => (settingsOpener || trigger).focus({ preventScroll: true });
    const items = () => Array.prototype.slice.call(menu.querySelectorAll('.menu-item'));

    function setMenu(open) {
        menu.classList.toggle('open', open);
        document.body.style.overflow = open ? 'hidden' : (overlay.classList.contains('open') ? 'hidden' : '');
        trigger.setAttribute('aria-expanded', String(open));
    }

    function showSection(name) {
        let title = 'Settings';
        document.querySelectorAll('.set-section').forEach(sec => {
            const match = sec.dataset.section === name;
            sec.hidden = !match;
            if (match) title = sec.dataset.title;
        });
        $('settingsTitle').textContent = title;
        if (name === 'general') syncGeneral();
        if (name === 'calc') { syncGeneral(); syncCalc(); }
        if (name === 'personal') { drawAutoSave(); autoSaveDescription(); closeEditor(); updateDefaultPresetUI(); }
        if (name === 'data') renderStorageStatus();
        if (name === 'privacy') { drawConfirm(); renderStorageStatus(); }
        $('settingsOverlay').querySelector('.settings-panel').scrollTop = 0;
    }

    // Wide screens skip the full-screen menu: the Settings sidebar replaces it.
    const desktop = matchMedia('(min-width: 900px)');
    function openFromGear(gear) {
        settingsOpener = gear;
        setMenu(false);
        const current = document.querySelector('.set-section:not([hidden])');
        showSection(current ? current.dataset.section : 'general');
        openSettings();
    }

    function initMenu() {
        const popup = () => trigger.setAttribute('aria-haspopup', desktop.matches ? 'dialog' : 'menu');
        desktop.addEventListener('change', popup);
        popup();
        $('navSettingsBtn').addEventListener('click', e => {
            e.stopPropagation(); // the outside-click handler would close the menu again
            if (desktop.matches) return openFromGear(e.currentTarget);
            settingsOpener = e.currentTarget;
            setMenu(true);
            setTimeout(() => items()[0].focus({ preventScroll: true }), 50);
        });

        trigger.addEventListener('click', () => {
            if (desktop.matches) return openFromGear(trigger);
            settingsOpener = trigger;
            const open = !menu.classList.contains('open');
            setMenu(open);
            // Wait a beat: the menu is still visibility:hidden for the first frame, which blocks focus.
            if (open) setTimeout(() => items()[0].focus({ preventScroll: true }), 50);
        });

        $('menuCloseBtn').addEventListener('click', () => { setMenu(false); returnToGear(); });

        menu.addEventListener('keydown', e => {
            const list = items(), i = list.indexOf(document.activeElement);
            if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
            else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
            else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
            else if (e.key === 'Escape') { setMenu(false); returnToGear(); }
            else if (e.key === 'Tab') { setMenu(false); }
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); returnToGear(); }
        });

        document.addEventListener('click', e => {
            if (!e.target.closest('.menu')) setMenu(false);
        });

        items().forEach(btn => btn.addEventListener('click', () => {
            setMenu(false);
            showSection(btn.dataset.section);
            // Switching from the sidebar keeps focus and page position.
            if (!overlay.classList.contains('open')) openSettings();
        }));

        // Escape closes the sheet; Tab stays inside it while it is open.
        document.addEventListener('keydown', e => {
            if (!overlay.classList.contains('open')) return;
            if (e.key === 'Escape') { closeSettings(); return; }
            if (e.key !== 'Tab') return;
            const focusable = Array.prototype.slice.call(
                overlay.querySelectorAll('button, input, select, summary, a[href]')
            ).filter(el => !el.disabled && el.offsetParent !== null);
            if (!focusable.length) return;
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initGeneral();
        initCalc();
        initConfirm();
        initAutoCalc();
        initPresets();
        initPrivacy();
        initAbout();
        initMenu();
        showSection('personal');

        // First launch only: start from the General defaults.
        if (firstRun) {
            if (S.goal > 0) $('savingsGoal').value = formatNumber(S.goal);
            $('compoundType').value = S.compound;
        }
        calculate();
    });
})();

// Mirror restore/backup feedback and show the privacy lock state.
document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    new MutationObserver(() => { $('dataBackupMsg').textContent = $('backupMsg').textContent; })
        .observe($('backupMsg'), { childList: true, characterData: true, subtree: true });
    const draw = () => {
        const on = !$('lockNowBtn').hidden;
        $('lockState').textContent = on ? 'On' : 'Off';
        $('lockState').classList.toggle('on', on);
    };
    new MutationObserver(draw).observe($('lockNowBtn'), { attributes: true, attributeFilter: ['hidden'] });
    draw();
});
