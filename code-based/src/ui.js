// User-facing output: reads the form, calls validation and logic, shows the result. Text is set with textContent only.
import { validateRequest, MAX_QUANTITY } from './validate.js';
import { checkCatalogue, checkPick } from './inventory.js';

const MESSAGES = {
  EMPTY_SKU: 'Enter an item code.',
  INVALID_SKU_FORMAT: 'Item code must be one letter and three digits, for example A100.',
  EMPTY_QUANTITY: 'Enter a quantity.',
  INVALID_QUANTITY: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`,
  UNKNOWN_SKU: 'No item with this code in the catalogue.',
  DISCONTINUED: 'This item is discontinued and cannot be picked.',
  INSUFFICIENT_STOCK: 'Not enough stock for this request.',
  CATALOGUE_LOADING: 'The catalogue is still loading. Wait a moment and try again.',
  CATALOGUE_UNAVAILABLE: 'The catalogue could not be loaded. No decision was made. Try again later.',
  CATALOGUE_INVALID: 'The catalogue data is damaged. No decision was made. Contact the administrator.',
};

const $ = id => document.getElementById(id);
let items = null;
let state = 'loading'; // loading | ready | failed  (fix for review finding R1)

function show(kind, title, lines) {
  const box = $('result');
  box.className = 'result ' + kind;
  $('result-title').textContent = title;
  const list = $('result-lines');
  list.replaceChildren(...lines.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
  box.hidden = false;
}

function renderTable() {
  const body = $('stock-body');
  body.replaceChildren(...items.map(i => {
    const tr = document.createElement('tr');
    for (const v of [i.sku, i.name, String(i.stock), String(i.reorderLevel), i.active ? 'Active' : 'Discontinued']) {
      const td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
    }
    return tr;
  }));
}

function onSubmit(event) {
  event.preventDefault();
  $('sku-error').textContent = '';
  $('qty-error').textContent = '';
  if (state !== 'ready') {
    const code = state === 'loading' ? 'CATALOGUE_LOADING' : 'CATALOGUE_UNAVAILABLE';
    show('error', state === 'loading' ? 'Please wait' : 'System error', [code + ': ' + MESSAGES[code]]);
    return;
  }
  const v = validateRequest($('sku').value, $('qty').value);
  if (!v.ok) {
    if (v.errors.sku) $('sku-error').textContent = MESSAGES[v.errors.sku];
    if (v.errors.quantity) $('qty-error').textContent = MESSAGES[v.errors.quantity];
    show('error', 'Check the input', Object.values(v.errors).map(code => code + ': ' + MESSAGES[code]));
    return;
  }
  const r = checkPick(items, v.sku, v.quantity);
  if (r.decision === 'REJECTED') {
    const lines = [r.reason + ': ' + MESSAGES[r.reason]];
    if (r.reason === 'INSUFFICIENT_STOCK') lines.push(`Requested ${v.quantity}, in stock ${r.stock}.`);
    show('rejected', 'REJECTED', lines);
    return;
  }
  const lines = [`${r.sku} ${r.name}: ${v.quantity} of ${r.stock} can be picked.`, `Remaining after pick: ${r.remaining}.`];
  if (r.reason === 'LOW_STOCK') lines.push(`LOW_STOCK: remaining ${r.remaining} is at or below the reorder level ${r.reorderLevel}. Reorder soon.`);
  lines.push('This is a check only; the stock table is not changed.');
  show(r.reason === 'LOW_STOCK' ? 'warning' : 'approved', 'APPROVED', lines);
}

async function start() {
  $('pick-form').addEventListener('submit', onSubmit);
  try {
    const res = await fetch('data/catalogue.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const c = checkCatalogue(data);
    if (!c.ok) {
      state = 'failed';
      console.error('Catalogue rejected:', c.error, c.sku || '');
      show('error', 'System error', [c.error + ': ' + MESSAGES[c.error]]);
      return;
    }
    items = data.items;
    state = 'ready';
    renderTable();
    $('check').disabled = false;
    $('check').textContent = 'Check request';
  } catch (e) {
    state = 'failed';
    console.error('Catalogue could not be loaded:', e); // fix for review finding R3: keep the cause for diagnosis
    show('error', 'System error', ['CATALOGUE_UNAVAILABLE: ' + MESSAGES.CATALOGUE_UNAVAILABLE]);
  }
}

start();
