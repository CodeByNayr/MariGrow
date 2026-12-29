// === EXPORT TO PDF ===
function exportToPDF() {
    // Never print results that are older than the inputs beside them.
    if (window.InputStatus && window.InputStatus.isStale()) calculate();
    window.print();
}
