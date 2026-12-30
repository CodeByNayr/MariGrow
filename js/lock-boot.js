// Runs in <head>: hides the page before first paint when a privacy lock is set.
try {
    if (localStorage.getItem('marigrow_lock_v1')) document.documentElement.classList.add('mg-locked');
} catch (e) { /* storage blocked: there is nothing saved to hide */ }
