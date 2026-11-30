# StockCheck (code-based version)

Assignment 06, Akezhan Bekov. Checks whether a pick request (item code + quantity) can be filled from a small stationery store. Fictional data only. The check is read-only: the stock is never changed.

## Structure

| Path | Role |
|---|---|
| `src/validate.js` | Input validation only: cleans the item code and quantity, returns field errors |
| `src/inventory.js` | Core logic only: catalogue integrity check and the pick decision (pure functions) |
| `src/ui.js` | User-facing output: reads the form, calls validation and logic, shows the result with `textContent` |
| `index.html`, `src/style.css` | Page and styles (CSP meta tag, no inline script) |
| `data/catalogue.json` | Fictional catalogue (5 items) |
| `tests/unit.test.mjs` | 13 unit tests (Node test runner) |
| `tests/e2e-suite.cjs` | Common test suite T1–T13 and failure test F1 in a real browser (Playwright, Chromium) |

## Run

```
python3 -m http.server 8080      # in this folder, then open http://localhost:8080
```
The page uses ES modules and loads the catalogue with `fetch`, so it must be served over HTTP; browsers block both when the file is opened directly.

## Test

```
npm test                          # unit tests (Node 18+), no packages needed
node tests/e2e-suite.cjs          # browser suite; needs Playwright with Chromium installed
```

## Dependencies

None at run time. Development only: Node.js 22, Playwright 1.63 (installed globally, not part of the app).
