# StockCheck: Assignment #06 (code-based vs low-code)

Akezhan Bekov, KBTU, Software Engineering, Assignment #06.

StockCheck checks whether a pick request (item code and quantity) can be filled from a small stationery store. Fictional sample data only. The same feature is implemented twice:

| Folder | Content |
|---|---|
| `code-based/` | HTML, CSS and JavaScript (ES modules), no dependencies. Validation, logic and output in separate modules; 13 unit tests; browser test suite T1–T13 and failure test F1 |
| `low-code/` | Copy of the Appsmith JS Object `StockLogic` and a description of the widgets and bindings (the app itself is in the author's private Appsmith workspace) |
| `evidence/` | Screenshots of both versions for every test case, test results, review reproduction logs, security checks, timing log, first version before the review |

The full report (feature contract, tests, comparison, agentic review, security, release decision, reflection) is submitted separately as a PDF.

## Run the code-based version

```
cd code-based
python3 -m http.server 8080    # open http://localhost:8080
npm test                       # unit tests (Node 18+)
node tests/e2e-suite.cjs       # browser suite (needs Playwright + Chromium)
```
