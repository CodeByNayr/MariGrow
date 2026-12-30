// === BACKUP / RESTORE, SHARED-DEVICE MODE AND PRIVACY LOCK ===
(function () {
    'use strict';
    const FORMAT = 1, MAX_BYTES = 100 * 1024;
    const KEYS = { inputs: STORAGE_KEY, myDefault: DEFAULT_STORAGE_KEY, settings: SETTINGS_KEY };
    const $ = id => document.getElementById(id);
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const PERIODS = ['daily', 'monthly', 'annually'];
    const RULES = {
        locale: v => ['en-PH', 'de-DE', 'fr-FR'].includes(v),
        compound: v => PERIODS.includes(v),
        theme: v => ['light', 'dark', 'system'].includes(v),
        accent: v => ['orange', 'blue', 'green', 'purple'].includes(v),
        lang: v => ['en', 'fil'].includes(v),
        dashMode: v => ['simple', 'detailed'].includes(v),
        goal: v => Number.isFinite(v) && v >= 0 && v <= LIMITS.savingsGoal.max,
        autoSave: v => typeof v === 'boolean',
        confirm: v => typeof v === 'boolean',
        autoCalc: v => typeof v === 'boolean'
    };

    function read(key) {
        try {
            const v = JSON.parse(localStorage.getItem(key));
            return isObj(v) ? v : null;
        } catch (e) { return null; }
    }

    // Keeps only known fields. A known field with a bad value rejects the file.
    function cleanValues(src) {
        if (!isObj(src)) throw new Error('A saved section is not in the expected shape.');
        const out = {};
        Object.keys(LIMITS).forEach(id => {
            if (src[id] === undefined) return;
            const v = src[id];
            if (!Number.isFinite(v) || v < LIMITS[id].min || v > LIMITS[id].max) throw new Error('Invalid value for ' + id + '.');
            out[id] = v;
        });
        if (src.compoundType !== undefined) {
            if (!PERIODS.includes(src.compoundType)) throw new Error('Invalid compounding period.');
            out.compoundType = src.compoundType;
        }
        if (!Object.keys(out).length) throw new Error('A saved section is empty.');
        return out;
    }

    function cleanSettings(src) {
        if (!isObj(src)) throw new Error('The settings are not in the expected shape.');
        const out = {};
        Object.keys(RULES).forEach(k => {
            if (src[k] === undefined) return;
            if (!RULES[k](src[k])) throw new Error('Invalid setting: ' + k + '.');
            out[k] = src[k];
        });
        if (!Object.keys(out).length) throw new Error('The settings section is empty.');
        return out;
    }

    function parseBackup(text) {
        let file;
        try { file = JSON.parse(text); } catch (e) { throw new Error('This is not a readable JSON file.'); }
        if (!isObj(file) || file.app !== 'MariGrow' || !isObj(file.data)) throw new Error('This is not a MariGrow backup.');
        if (!Number.isInteger(file.formatVersion) || file.formatVersion < 1) throw new Error('The backup version is missing or invalid.');
        if (file.formatVersion > FORMAT) throw new Error('This backup is from a newer MariGrow. Update the app, then try again.');
        const data = {};
        if (file.data.inputs !== undefined) data.inputs = cleanValues(file.data.inputs);
        if (file.data.myDefault !== undefined) data.myDefault = cleanValues(file.data.myDefault);
        if (file.data.settings !== undefined) data.settings = cleanSettings(file.data.settings);
        if (!Object.keys(data).length) throw new Error('This backup contains nothing to restore.');
        return { data, exportedAt: new Date(file.exportedAt) };
    }

    function download(settingsOnly) {
        const data = {};
        Object.entries(KEYS).forEach(([name, key]) => {
            if (settingsOnly && name !== 'settings') return;
            const v = read(key);
            if (v) data[name] = v;
        });
        if (!Object.keys(data).length) { showToast('Nothing saved to export yet'); return; }
        const json = JSON.stringify({ app: 'MariGrow', formatVersion: FORMAT, appVersion: APP_INFO.version, exportedAt: new Date().toISOString(), data }, null, 2);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.download = 'marigrow-' + (settingsOnly ? 'settings-' : 'backup-') + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    // All or nothing: a failed write puts the previous entries back.
    function write(data) {
        const before = {};
        try {
            Object.keys(data).forEach(name => { before[name] = localStorage.getItem(KEYS[name]); });
            Object.keys(data).forEach(name => localStorage.setItem(KEYS[name], JSON.stringify(data[name])));
            return true;
        } catch (e) {
            Object.entries(before).forEach(([name, raw]) => {
                try {
                    if (raw === null) localStorage.removeItem(KEYS[name]);
                    else localStorage.setItem(KEYS[name], raw);
                } catch (ignored) { /* storage is unavailable */ }
            });
            return false;
        }
    }

    async function restore(input) {
        const file = input.files[0];
        input.value = ''; // lets the same file be picked again
        if (!file) return;
        const msg = $('backupMsg');
        try {
            if (file.size > MAX_BYTES) throw new Error('This file is too large to be a MariGrow backup.');
            const { data, exportedAt } = parseBackup(await file.text());
            const names = { inputs: 'last inputs', myDefault: 'My Default', settings: 'settings' };
            const ok = await window.confirmDestructive({
                always: true,
                title: 'Restore this backup?',
                message: 'Created: ' + (isNaN(exportedAt) ? 'unknown date' : exportedAt.toLocaleString()) + '. It replaces your ' +
                    Object.keys(data).map(n => names[n]).join(', ') + '. Anything not in the file is kept. The page will reload.',
                confirmLabel: 'Restore'
            });
            if (!ok) return;
            if (!write(data)) throw new Error('Browser storage is full or blocked.');
            location.reload();
        } catch (e) {
            msg.textContent = 'Nothing was restored. ' + e.message;
        }
    }

    async function hash(passcode, salt) {
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations: 200000 }, key, 256);
        return Array.from(new Uint8Array(bits)).join(',');
    }
    const matches = async (passcode, lock) => (await hash(passcode, lock.salt)) === lock.hash;

    function drawLock() {
        const on = !!read(LOCK_KEY), usable = !!(window.crypto && crypto.subtle);
        $('lockToggleBtn').textContent = on ? 'Turn off privacy lock' : 'Turn on privacy lock';
        $('lockToggleBtn').disabled = !usable;
        $('lockNowBtn').hidden = !on;
        if (!usable) $('lockMsg').textContent = 'The lock needs a secure (HTTPS) connection.';
    }

    async function toggleLock() {
        const input = $('lockPass'), pass = input.value, msg = $('lockMsg'), lock = read(LOCK_KEY);
        if (lock) {
            if (!(await matches(pass, lock))) { msg.textContent = 'Enter your current passcode to turn the lock off.'; return; }
            storageRemove(LOCK_KEY);
            msg.textContent = 'Privacy lock is off.';
        } else {
            if (pass.length < 6) { msg.textContent = 'Use at least 6 characters.'; return; }
            const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
            const saved = storageSet(LOCK_KEY, JSON.stringify({ salt, hash: await hash(pass, salt) }));
            msg.textContent = saved ? 'Privacy lock is on. It asks for the passcode when MariGrow opens.' : 'Could not save the lock.';
        }
        input.value = '';
        drawLock();
    }

    function showLockScreen() {
        const lock = read(LOCK_KEY), screen = $('lockScreen');
        if (!lock) { document.documentElement.classList.remove('mg-locked'); return; }
        const others = Array.from(document.body.children).filter(el => el !== screen && !el.inert);
        others.forEach(el => { el.inert = true; });
        screen.hidden = false;
        $('unlockPass').focus();
        $('unlockForm').addEventListener('submit', async e => {
            e.preventDefault();
            if (!(window.crypto && crypto.subtle)) { $('unlockMsg').textContent = 'Open MariGrow over HTTPS to unlock.'; return; }
            if (!(await matches($('unlockPass').value, lock))) { $('unlockMsg').textContent = 'That passcode does not match.'; return; }
            others.forEach(el => { el.inert = false; });
            screen.hidden = true;
            $('unlockPass').value = '';
            document.documentElement.classList.remove('mg-locked');
        });
        let armed = false;
        $('forgotBtn').addEventListener('click', () => {
            if (!armed) {
                armed = true;
                $('forgotBtn').textContent = 'Tap again to permanently erase all MariGrow data';
                return;
            }
            [...Object.values(KEYS), LOCK_KEY].forEach(storageRemove);
            location.reload();
        });
    }

    $('backupBtn').addEventListener('click', () => download(false));
    $('settingsExportBtn').addEventListener('click', () => download(true));
    $('restoreBtn').addEventListener('click', () => $('restoreFile').click());
    $('restoreFile').addEventListener('change', e => restore(e.target));
    $('lockToggleBtn').addEventListener('click', toggleLock);
    $('lockNowBtn').addEventListener('click', () => location.reload());
    $('sharedDeviceBtn').addEventListener('click', async () => {
        const ok = await window.confirmDestructive({
            title: 'Stop saving on this device?',
            message: 'Auto-save turns off and the last saved inputs are deleted. My Default and settings stay.',
            confirmLabel: 'Turn off and delete'
        });
        if (!ok) return;
        if ($('autoSaveSwitch').getAttribute('aria-checked') === 'true') $('autoSaveSwitch').click();
        showToast(storageRemove(STORAGE_KEY) ? 'Auto-save is off and saved inputs are deleted' : 'Could not delete saved inputs');
    });
    drawLock();
    showLockScreen();
})();
