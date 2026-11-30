// Common test suite T1-T13 run through the real page in Chromium, plus F1 (catalogue failure).
// Run: node tests/e2e-suite.cjs  (needs Playwright with Chromium; serves the folder on a local port)
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const OUT = process.env.SHOTS || path.join(ROOT, 'evidence');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const CASES = [
  ['T1', 'Normal request', 'A100', '5', 'APPROVED', ['Remaining after pick: 35.']],
  ['T2', 'Code with spaces and lower case', ' a100 ', '5', 'APPROVED', ['Remaining after pick: 35.']],
  ['T3', 'Boundary: remaining equals reorder level', 'A100', '30', 'APPROVED', ['Remaining after pick: 10.', 'LOW_STOCK']],
  ['T4', 'Boundary: pick the whole stock', 'C300', '12', 'APPROVED', ['Remaining after pick: 0.', 'LOW_STOCK']],
  ['T5', 'One more than stock', 'C300', '13', 'REJECTED', ['INSUFFICIENT_STOCK', 'Requested 13, in stock 12.']],
  ['T6', 'Discontinued item', 'E500', '1', 'REJECTED', ['DISCONTINUED']],
  ['T7', 'Unknown code', 'Z999', '1', 'REJECTED', ['UNKNOWN_SKU']],
  ['T8', 'Invalid code format', 'A1', '1', 'Check the input', ['INVALID_SKU_FORMAT']],
  ['T9', 'Quantity 0 (below minimum)', 'A100', '0', 'Check the input', ['INVALID_QUANTITY']],
  ['T10', 'Quantity 51 (above maximum)', 'A100', '51', 'Check the input', ['INVALID_QUANTITY']],
  ['T11', 'Quantity 2.5 (not whole)', 'A100', '2.5', 'Check the input', ['INVALID_QUANTITY']],
  ['T12', 'Both fields empty', '', '', 'Check the input', ['EMPTY_SKU', 'EMPTY_QUANTITY']],
];

function serve(root, override) {
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      if (override && override(p, rsp)) return;
      const f = path.join(root, p === '/' ? 'index.html' : p);
      if (!f.startsWith(root) || !fs.existsSync(f)) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); rsp.end(fs.readFileSync(f));
    }).listen(0, () => res(s));
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(ROOT);
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 900, height: 820 } });
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const results = [];
  const check = async (sku, qty) => {
    await page.fill('#sku', sku); await page.fill('#qty', qty); await page.click('#check');
    await page.waitForSelector('#result:not([hidden])');
    return { title: await page.textContent('#result-title'), text: await page.textContent('#result') };
  };
  await page.goto(base); await page.waitForSelector('#stock-body tr');
  for (const [id, name, sku, qty, title, parts] of CASES) {
    const r = await check(sku, qty);
    const ok = r.title === title && parts.every(p => r.text.includes(p));
    await page.screenshot({ path: path.join(OUT, `code_${id}.png`), fullPage: true });
    results.push({ id, name, input: `sku="${sku}", qty="${qty}"`, expected: title + ' ' + parts.join(' / '), observed: r.title + ' | ' + r.text.replace(/\s+/g, ' ').trim(), pass: ok });
  }
  // T13 repeated operation: three identical checks, same answer, stock table unchanged.
  const tableBefore = await page.textContent('#stock-body');
  const answers = [];
  for (let i = 0; i < 3; i++) answers.push((await check('A100', '5')).text);
  const tableAfter = await page.textContent('#stock-body');
  const a100 = await page.textContent('#stock-body tr:first-child td:nth-child(3)');
  await page.screenshot({ path: path.join(OUT, 'code_T13.png'), fullPage: true });
  results.push({ id: 'T13', name: 'Repeated check (3 times) does not change stock', input: 'sku="A100", qty="5" x3', expected: 'same APPROVED answer 3 times; A100 still 40 in the table', observed: `answers identical: ${new Set(answers).size === 1}; A100 in table: ${a100}`, pass: new Set(answers).size === 1 && tableBefore === tableAfter && a100 === '40' });
  await b.close(); server.close();

  // F1 (code-based only): the catalogue cannot be loaded -> clear error, no decision possible.
  const broken = await serve(ROOT, (p, rsp) => { if (p === '/data/catalogue.json') { rsp.writeHead(500); rsp.end(); return true; } return false; });
  const b2 = await chromium.launch(); const p2 = await b2.newPage({ viewport: { width: 900, height: 600 } });
  await p2.goto('http://127.0.0.1:' + broken.address().port + '/'); await p2.waitForSelector('#result:not([hidden])');
  const f1 = await p2.textContent('#result'); await p2.fill('#sku', 'A100'); await p2.fill('#qty', '5');
  const f1disabled = await p2.isDisabled('#check');
  if (!f1disabled) await p2.click('#check');
  const f1b = await p2.textContent('#result');
  await p2.screenshot({ path: path.join(OUT, 'code_F1.png'), fullPage: true });
  results.push({ id: 'F1', name: 'Catalogue cannot be loaded (code-based only)', input: 'server answers 500 for catalogue.json', expected: 'System error CATALOGUE_UNAVAILABLE; no decision', observed: f1.replace(/\s+/g, ' ').trim() + (f1disabled ? ' | Check button stays disabled' : ''), pass: /CATALOGUE_UNAVAILABLE/.test(f1) && !/APPROVED|REJECTED/.test(f1b) });
  await b2.close(); broken.close();

  fs.writeFileSync(path.join(OUT, 'code_results.json'), JSON.stringify({ date: new Date().toISOString(), pageErrors: errors, results }, null, 2));
  for (const r of results) console.log((r.pass ? 'PASS ' : 'FAIL ') + r.id + ' ' + r.name + ' -> ' + r.observed.slice(0, 120));
  console.log(results.filter(r => r.pass).length + '/' + results.length + ' passed; page errors: ' + errors.length);
})();
