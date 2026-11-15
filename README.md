# Finance Hub

A personal finance dashboard that runs entirely in the browser. Upload a WIO bank statement CSV and it categorizes transactions, shows cash flow by month and account, and a monthly overview with rent smoothing.

Moving a transaction to another category can apply to all similar transactions (same description once numbers are ignored). That choice is saved as a rule and applies to past transactions and every future upload.

One timeframe selector (presets or a custom from/to month) is shared by all tabs. "What's counted in these numbers" on the Cash Flow tab lists exactly which categories make up Real Income and Real Expenses for the current account view and timeframe. The Insights tab charts income vs spending, monthly savings, per-category trends and top payees.

Only six CSV columns are stored (date, amount, reference, description, transaction type, account type). IBAN, account number, card number and balance are dropped at import.

No backend, no accounts, no build step. Data is stored in IndexedDB on the device and never leaves it.

## Files

- `index.html` — page and styles
- `app.js` — all app logic (vanilla JS, no dependencies)
- `manifest.json` — PWA manifest
- `sw.js` — service worker (offline support)
- `icons/` — app icons

## Install

Open the site, then:

- **iPhone:** Safari → Share → Add to Home Screen
- **Desktop Chrome/Edge:** install icon in the address bar

## Backups

Use **Export backup** at the bottom of the app to download everything (transactions, category choices and rules, private keywords) as one JSON file, and **Import backup** to restore it. iOS can clear a site's storage after weeks of non-use, so export now and then.

Data is per device: to move it from desktop to phone, export on one and import on the other.

## Private keywords

Categorization keywords that are people's names are not in this repo. They are stored on the device and loaded from a small JSON file through **Import backup**:

```json
{
  "app": "finance-hub",
  "version": 1,
  "privateKeywords": { "Category name": ["keyword", "another keyword"] }
}
```

Import it once per device. Full backups include these keywords, so restoring a backup on a new device also works. Keep this file and any backups out of the repo (`.gitignore` already excludes them).

## Run locally

Service workers need http, not `file://`:

```bash
python -m http.server 8123
```

Then open http://localhost:8123/.

## Updating

Push to `main`. The service worker refreshes its cache in the background, so the new version appears the second time the app is opened after a deploy.
