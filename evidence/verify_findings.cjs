// Reproduces candidate findings from the agentic review against a given version folder.
// Usage: node verify_findings.cjs <folder>
const http = require('http'); const fs = require('fs'); const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname, '/usr/lib/node_modules'] }));
const ROOT = path.resolve(process.argv[2]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
function serve(delayCatalogueMs) {
  return new Promise(res => {
    const s = http.createServer(async (req, rsp) => {
      const p = decodeURIComponent(req.url.split('?')[0]);
      const f = path.join(ROOT, p === '/' ? 'index.html' : p);
      if (!fs.existsSync(f)) { rsp.writeHead(404); rsp.end(); return; }
      if (p === '/data/catalogue.json' && delayCatalogueMs) await new Promise(r => setTimeout(r, delayCatalogueMs));
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] }); rsp.end(fs.readFileSync(f));
    }).listen(0, () => res(s));
  });
}
(async () => {
  const out = {};
  // R1: submit while the catalogue is still loading (slow network, 1.5 s).
  const s1 = await serve(1500); const b = await chromium.launch();
  const p = await b.newPage(); await p.goto('http://127.0.0.1:' + s1.address().port + '/', { waitUntil: 'domcontentloaded' });
  await p.fill('#sku', 'A100'); await p.fill('#qty', '5');
  const disabled = await p.isDisabled('#check');
  if (!disabled) await p.click('#check');
  out.R1_during_loading = { buttonDisabled: disabled, shown: disabled ? '(button disabled)' : (await p.textContent('#result')).replace(/\s+/g, ' ').trim() };
  await p.waitForSelector('#stock-body tr', { timeout: 5000 });
  await p.click('#check'); await p.waitForTimeout(200);
  out.R1_after_loading = (await p.textContent('#result')).replace(/\s+/g, ' ').trim();
  s1.close();

  // R5: XSS payload in the item code field (DAST, local copy only).
  const s2 = await serve(0); const p2 = await b.newPage(); let dialog = false; p2.on('dialog', d => { dialog = true; d.dismiss(); });
  await p2.goto('http://127.0.0.1:' + s2.address().port + '/'); await p2.waitForSelector('#stock-body tr');
  for (const payload of ['<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', 'A100<b>x</b>']) {
    await p2.fill('#sku', payload); await p2.fill('#qty', '1'); await p2.click('#check'); await p2.waitForTimeout(150);
  }
  out.R5_xss = { dialogOpened: dialog, injectedElements: await p2.evaluate(() => document.querySelectorAll('#result img, #result script, #result b').length), lastResult: (await p2.textContent('#result')).replace(/\s+/g, ' ').trim() };
  // R4: leading zeros.
  await p2.fill('#sku', 'A100'); await p2.fill('#qty', '007'); await p2.click('#check'); await p2.waitForTimeout(150);
  out.R4_leading_zeros = (await p2.textContent('#result')).replace(/\s+/g, ' ').trim();
  s2.close(); await b.close();

  // R2: catalogue with a duplicate code and an item without a name (logic level).
  const inv = await import(path.join(ROOT, 'src/inventory.js'));
  const dup = { items: [{ sku: 'A100', name: 'Paper', stock: 40, reorderLevel: 10, active: true }, { sku: 'A100', name: 'Paper (copy)', stock: 0, reorderLevel: 10, active: true }, { sku: 'B200', stock: 5, reorderLevel: 1, active: true }] };
  out.R2_checkCatalogue = inv.checkCatalogue(dup);
  out.R2_checkPick_B200 = inv.checkPick(dup.items, 'B200', 1);
  console.log(JSON.stringify(out, null, 2));
})();
