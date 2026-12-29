let growthChartInstance = null;
const desktopLayout = window.matchMedia('(min-width: 1000px)');
// Redraw when the window crosses the desktop breakpoint.
desktopLayout.addEventListener('change', () => {
    if (window.lastData) drawChart(window.lastLabels, window.lastData);
});
window.lastLabels = [];
window.lastData = null;

// data = { contributions: number[], interest: number[], total: number[] }
function drawChart(labels, data) {
    const canvas = document.getElementById('growthChart');
    const unavailableMsg = document.getElementById('chartUnavailable');
    if (!canvas) return;

    // Defense in depth: never hand Chart.js a non-finite value — a stray
    // Infinity/NaN can make the canvas render incorrectly or hang on
    // certain scale calculations.
    const isValidSeries = data &&
        Array.isArray(data.contributions) && data.contributions.every(Number.isFinite) &&
        Array.isArray(data.interest) && data.interest.every(Number.isFinite) &&
        Array.isArray(data.total) && data.total.every(Number.isFinite);

    const safeLabels = isValidSeries ? labels : [];
    const safeData = isValidSeries ? data : { contributions: [], interest: [], total: [] };

    window.lastLabels = safeLabels;
    window.lastData = safeData;

    // Chart.js loads from a CDN. If there's no network (or it failed to load),
    // the Chart global won't exist — show a message instead of crashing.
    if (typeof Chart === 'undefined' || !isValidSeries || safeLabels.length === 0) {
        canvas.style.display = 'none';
        if (unavailableMsg) unavailableMsg.style.display = 'block';
        return;
    }

    canvas.style.display = '';
    if (unavailableMsg) unavailableMsg.style.display = 'none';

    const ctx = canvas.getContext('2d');
    if (growthChartInstance) growthChartInstance.destroy();

    const peso = v => '₱' + formatDisplay(Number(v));

    // Follow the active theme (light / dark) via the CSS variables.
    const css = getComputedStyle(document.documentElement);
    const textColor = css.getPropertyValue('--text-muted').trim() || textColor;
    const gridColor = css.getPropertyValue('--border').trim() || gridColor;

    growthChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: safeLabels,
            datasets: [
                {
                    label: 'Total Balance',
                    data: safeData.total,
                    borderColor: '#FF6A00',
                    backgroundColor: 'rgba(255, 106, 0, 0.12)',
                    fill: true,
                    tension: 0.3,
                    pointBackgroundColor: '#E05F00',
                    pointRadius: 3,
                    borderWidth: 2.5,
                    order: 1
                },
                {
                    label: 'Contributions (Principal + Deposits)',
                    data: safeData.contributions,
                    borderColor: '#4A90D9',
                    backgroundColor: 'rgba(74, 144, 217, 0.08)',
                    fill: false,
                    tension: 0.3,
                    pointBackgroundColor: '#4A90D9',
                    pointRadius: 3,
                    borderWidth: 2,
                    borderDash: [6, 4],
                    order: 2
                },
                {
                    label: 'Interest Earned',
                    data: safeData.interest,
                    borderColor: '#2FA84F',
                    backgroundColor: 'rgba(47, 168, 79, 0.08)',
                    fill: false,
                    tension: 0.3,
                    pointBackgroundColor: '#2FA84F',
                    pointRadius: 3,
                    borderWidth: 2,
                    order: 3
                }
            ]
        },
        options: {
            responsive: true,
            // Desktop uses a fixed-height chart box; mobile keeps the default ratio.
            maintainAspectRatio: !desktopLayout.matches,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom',
                    labels: { color: textColor, boxWidth: 14, padding: 12, font: { size: 11 } }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: ctx => `${ctx.dataset.label}: ${peso(ctx.raw)}`
                    }
                }
            },
            scales: {
                x: { ticks: { color: textColor }, grid: { color: gridColor } },
                y: {
                    ticks: {
                        color: textColor,
                        callback: v => '₱' + Number(v).toLocaleString(displayLocale)
                    },
                    grid: { color: gridColor }
                }
            }
        }
    });
}
