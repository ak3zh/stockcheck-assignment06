// Core logic: decides whether a pick request can be fulfilled. Pure functions, no DOM, never changes the catalogue.

export function checkCatalogue(data) {
  if (!data || !Array.isArray(data.items) || data.items.length === 0) {
    return { ok: false, error: 'CATALOGUE_UNAVAILABLE' };
  }
  // Fix for review finding R2: also reject duplicate codes, wrong code format and items without a name,
  // so a damaged file cannot give a silent wrong answer.
  const seen = new Set();
  for (const i of data.items) {
    const valid = typeof i.sku === 'string' && /^[A-Z][0-9]{3}$/.test(i.sku) && !seen.has(i.sku) &&
      typeof i.name === 'string' && i.name.trim() !== '' &&
      Number.isInteger(i.stock) && i.stock >= 0 && Number.isInteger(i.reorderLevel) && i.reorderLevel >= 0 &&
      typeof i.active === 'boolean';
    if (!valid) return { ok: false, error: 'CATALOGUE_INVALID', sku: typeof i.sku === 'string' ? i.sku : null };
    seen.add(i.sku);
  }
  return { ok: true };
}

export function checkPick(items, sku, quantity) {
  const item = items.find(i => i.sku === sku);
  if (!item) {
    return { decision: 'REJECTED', reason: 'UNKNOWN_SKU', sku };
  }
  if (!item.active) {
    return { decision: 'REJECTED', reason: 'DISCONTINUED', sku, name: item.name };
  }
  if (quantity > item.stock) {
    return { decision: 'REJECTED', reason: 'INSUFFICIENT_STOCK', sku, name: item.name, stock: item.stock };
  }
  const remaining = item.stock - quantity;
  return {
    decision: 'APPROVED',
    reason: remaining <= item.reorderLevel ? 'LOW_STOCK' : 'OK',
    sku, name: item.name, stock: item.stock, remaining, reorderLevel: item.reorderLevel,
  };
}
