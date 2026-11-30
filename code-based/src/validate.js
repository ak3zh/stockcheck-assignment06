// Input validation: turns raw form text into clean values or field errors. No business rules here.
export const MAX_QUANTITY = 50;
const SKU_PATTERN = /^[A-Z][0-9]{3}$/;

export function validateRequest(rawSku, rawQuantity) {
  const errors = {};
  const sku = String(rawSku ?? '').trim().toUpperCase();
  const qtyText = String(rawQuantity ?? '').trim();

  if (sku === '') {
    errors.sku = 'EMPTY_SKU';
  } else if (!SKU_PATTERN.test(sku)) {
    errors.sku = 'INVALID_SKU_FORMAT';
  }

  let quantity = null;
  if (qtyText === '') {
    errors.quantity = 'EMPTY_QUANTITY';
  } else if (!/^[0-9]+$/.test(qtyText)) {
    errors.quantity = 'INVALID_QUANTITY';
  } else {
    quantity = Number(qtyText);
    if (quantity < 1 || quantity > MAX_QUANTITY) {
      errors.quantity = 'INVALID_QUANTITY';
      quantity = null;
    }
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, sku, quantity };
}
