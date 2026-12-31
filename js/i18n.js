// Filipino labels for menus and headings. English text is the lookup key.
(function () {
    const FIL = {
        'Settings': 'Mga Setting', 'General Settings': 'Pangkalahatan', 'Calculator Settings': 'Calculator',
        'Personalization': 'Pag-personalize', 'Data Management': 'Pamamahala ng Data',
        'Privacy & Security': 'Privacy at Seguridad', 'About & Help': 'Tungkol at Tulong',
        'Overview': 'Buod', 'Savings Goal': 'Layuning Ipon', 'Currency': 'Pera', 'Regional preferences': 'Mga kagustuhang panrehiyon', 'Appearance': 'Hitsura',
        'Interest configuration': 'Ayos ng interes', 'Calculation preferences': 'Mga kagustuhan sa pagkalkula', 'Theme': 'Tema',
        'Language': 'Wika', 'Accent color': 'Kulay ng diin', 'Compounding frequency': 'Dalas ng pag-compound',
        'Withholding tax (%)': 'Buwis na kinakaltas (%)', 'Monthly deposit (₱)': 'Buwanang deposito (₱)',
        'Export': 'I-export', 'Storage status': 'Kalagayan ng storage', 'Cancel': 'Kanselahin'
    };
    const original = new WeakMap();
    let busy = false;
    function translate() {
        const fil = document.documentElement.lang === 'fil';
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        busy = true;
        while ((n = walker.nextNode())) {
            const saved = original.get(n);
            if (saved && n.nodeValue === saved.shown && !fil) n.nodeValue = saved.en;
            const key = n.nodeValue.trim();
            if (fil && Object.prototype.hasOwnProperty.call(FIL, key)) {
                const en = n.nodeValue, shown = en.replace(key, FIL[key]);
                original.set(n, { en, shown });
                n.nodeValue = shown;
            }
        }
        observer.takeRecords();
        busy = false;
    }
    const observer = new MutationObserver(() => { if (!busy) translate(); });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    translate();
})();
