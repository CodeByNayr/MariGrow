# MariGrow Version History

Newest first. Current version: **v1_17** (app 1.1.7).

| Version | Highlights |
|---|---|
| v1_17 | Responsive Settings window, sidebar widths and mobile drawer |
| v1_16 | Personalization, data and privacy layout |
| v1_15 | Clearer General and Calculator settings |
| v1_14 | Desktop Settings sidebar and card layout |
| v1_13 | Version history rebuilt and polished |
| v1_12 | Not recorded |
| v1_11 | Backup, restore and privacy lock |
| v1_10 | Accessibility and Filipino labels |
| v1_09 | Simple / Detailed dashboard |
| v1_08 | Growth chart rebuild |
| v1_07 | Savings performance and goal card |
| v1_06 | Grouped inputs and auto-calculate |
| v1_05 | Wide-screen layout |
| v1_04 | Action button layout |
| v1_03 | Summary cards |
| v1_02 | Desktop dashboard |
| v1_01 | Version history added |
| v1_00 | First release |

## v1_16

- **Modified:** My Default card with saved state, described preset cards, Export & Backup grouping, Privacy & Security reorder
- **Fixed:** storage update listener pointed at a panel that no longer exists

## v1_15

- **Added:** theme previews, accent color swatches, number format preview, saved confirmation
- **Modified:** General split into Regional preferences and Appearance; Calculator Settings split into three groups with two-column fields; currency shown as a fixed default

## v1_14

- **Added:** permanent Settings sidebar with icons and descriptions on screens 900px and wider; two-column card layout up to 1,100px wide
- **Modified:** the gear opens Settings directly on desktop; section titles match menu names; new Data Management icon; app version number to 1.1.4
- **Removed:** descriptions from the small-screen tab labels

## v1_13

- **Added:** version overview table; entries for v1_10 and v1_12
- **Modified:** VERSION_HISTORY.md layout, app version number to 1.1.3

## v1_12

- No change notes were recorded for this version.

## v1_11

- **Added:** JSON backup, settings-only export, validated restore with confirmation and format version check
- **Added:** shared-device action, optional privacy lock (screen lock, not encryption), banking credential warning
- **Added:** docs/CLOUD_SYNC.md (design note only)

## v1_10

*Reconstructed from the code during v1_13.*

- **Added:** js/a11y.js and css/a11y.css: collapsible input groups, plain-language explanations, clearer input error messages, floating Calculate button on small screens, settings section tabs, chart description for screen readers
- **Added:** keyboard focus outlines, larger touch targets and reduced-motion support
- **Added:** Filipino labels for menus and headings (js/i18n.js)
- **Modified:** index.html, app version number to 1.1.0

## v1_09

- **Added:** Simple / Detailed dashboard mode (Simple by default, remembered); expandable interest and tax, savings performance, calculation details and input summary
- **Added:** sticky shortcuts (Overview, Savings Goal, Performance, Growth Chart), Back to top button, js/dashboard.js
- **Added:** Financial overview on all screen sizes: current balance, monthly contributions, annual interest, goal progress, projected balances, growth
- **Deleted:** separate "Time to savings goal" card (now under goal progress)
- **Modified:** index.html, css/style.css, js/script.js, js/settings.js (scroll position kept when settings open and close), app version number to 1.0.9

## v1_08

- **Added:** growth chart periods (1, 3, 5, 10, 20 years), monthly and yearly views, detailed tooltips, custom legend with descriptions, comparison with up to two saved scenarios, data table
- **Added:** Chart.js 4.4.9 bundled in js/vendor; simple SVG chart if it does not load
- **Deleted:** jsDelivr dependency; automatic chart horizon that ran to the goal date (the goal timeline still shows it)
- **Modified:** index.html, _headers, css/style.css, js/chart.js (rewritten), js/script.js, js/settings.js, app version number to 1.0.8

## v1_07

- **Added:** js/performance.js. Savings performance section (1, 5, 10 or 20 years): final balance, total deposited, gross interest, withholding tax, net interest, average monthly growth
- **Added:** deposits / net interest / tax stacked bar and table with percentage shares
- **Added:** savings goal card: progress bar, current vs target, remaining, estimated completion date, 25/50/75/100% timeline
- **Deleted:** goal box inside Calculation details (replaced by the goal card)
- **Modified:** index.html, css/style.css, js/script.js (tracks gross interest), app version number to 1.0.7

## v1_06

- **Added:** js/inputs.js. Inputs grouped into Account Information, Deposit Configuration, Interest Configuration and Savings Target, with Required/Optional tags
- **Added:** tier distribution bar (Tier 1 / Tier 2 amounts, share and rate)
- **Added:** calculation status, changed-field highlighting, last-calculated time, auto-calculate switch (on by default)
- **Modified:** index.html, css/style.css, js/script.js, js/settings.js, js/export.js, app version number to 1.0.6

## v1_05

- **Added:** "Your results" heading, tinted input panel card, sticky input panel with pinned action buttons, wide-screen layout (chart and details side by side from 1700px)
- **Modified:** index.html, css/style.css (stronger headings, emphasised results, 2000px max width, three-column summary cards), app version number to 1.0.5

## v1_04

- **Added:** Horizontal action button layout when space allows
- **Modified:** index.html (Export PDF before Reset), css/style.css (lighter Interest Tiers box, button hierarchy), app version number to 1.0.4

## v1_03

- **Added:** Summary cards, "Your numbers" and "Calculation details" headings, header divider (desktop)
- **Modified:** index.html, css/style.css, js/script.js, js/chart.js; flexible input panel, 1440px max width, 28px gaps; app version number to 1.0.3

## v1_02

- **Added:** Two-column desktop dashboard layout (screens 1000px and wider)
- **Modified:** index.html, css/style.css, app version number to 1.0.2

## v1_01

- **Added:** Version history file
- **Modified:** App version number to 1.0.1

## v1_00

- **Added:** Savings calculator, growth chart, interest tiers, PDF export, settings
