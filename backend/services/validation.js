export class RequestError extends Error {
  constructor(message, status = 422, code = 'VALIDATION_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function ensure(condition, message = 'Invalid record.', status, code) {
  if (!condition) throw new RequestError(message, status, code);
}
export function object(value) {
  ensure(value && typeof value === 'object' && !Array.isArray(value), 'Expected a JSON object.', 400, 'INVALID_REQUEST');
  return value;
}
export function rows(value, limit = 3000) {
  ensure(Array.isArray(value) && value.length <= limit, 'Invalid record collection.');
  for (const item of value) object(item);
  return value;
}
export function string(value, max = 120, optional = false) {
  if (optional && value == null) return '';
  ensure(typeof value === 'string' && value.trim().length <= max && (optional || value.trim().length > 0),
    'Complete the required text fields.');
  return value.trim();
}
export function id(value) {
  ensure(typeof value === 'string' && /^[a-zA-Z0-9_-]{1,90}$/.test(value), 'Invalid record identifier.');
  return value;
}
export function numeric(value, positive = false) {
  ensure(typeof value === 'number' || (typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())),
    'Enter a valid number.');
  const n = Number(value);
  ensure(Number.isFinite(n) && n <= Number.MAX_SAFE_INTEGER, 'Enter a valid number.');
  ensure(positive ? n > 0 : n >= 0, positive ? 'Quantity must be greater than zero.' : 'Prices cannot be negative.');
  return n;
}
export function amount(quantity, price) {
  const total = quantity * price;
  ensure(Number.isSafeInteger(Math.round(total * 100)), 'The total amount is too large.');
  return Math.round((total + Number.EPSILON) * 100) / 100;
}
export function oneOf(value, options) {
  ensure(options.includes(value), 'Choose a valid option.');
  return value;
}
export const grades = ['Premium', 'Standard', 'Economy'];
export function validateProduce(value, vegetables) {
  const input = object(value);
  return {
    vegetableId: oneOf(input.vegetableId, vegetables.map(v => v.id)),
    quantityKg: numeric(input.quantityKg, true),
    quality: oneOf(input.quality, grades),
    description: string(input.description, 600, true)
  };
}
export function listingInput(value, vegetables) {
  const base = validateProduce(value, vegetables);
  const minPrice = numeric(value.minPrice);
  const maxPrice = numeric(value.maxPrice);
  ensure(maxPrice >= minPrice, 'Maximum price must be at least the minimum price.');
  amount(base.quantityKg, maxPrice);
  return { ...base, minPrice, maxPrice, pickupLocation: string(value.pickupLocation) };
}
export function requirementInput(value, vegetables) {
  const base = validateProduce(value, vegetables);
  const expectedPrice = numeric(value.expectedPrice);
  amount(base.quantityKg, expectedPrice);
  return { ...base, expectedPrice, deliveryLocation: string(value.deliveryLocation) };
}
export function storedListing(value, vegetables) {
  const base = listingInput(value, vegetables);
  return { ...base, id: id(value.id), farmerId: id(value.farmerId), status: oneOf(value.status, ['active', 'closed']) };
}
export function session(value, role) {
  object(value);
  ensure(value.role === role, 'This action requires the correct demo account.', 403, 'ROLE_MISMATCH');
  return id(value.id);
}
export function unique(records) {
  ensure(new Set(records.map(v => id(v.id))).size === records.length, 'Duplicate record identifier.');
  return records;
}
