import { api } from './api.js';

const prefix = 'aiagriculture.';
const key = prefix + 'state';
const collections = ['farmers', 'buyers', 'listings', 'requirements', 'bids', 'transactions', 'activities'];
const languages = ['en', 'kn', 'hi', 'ml', 'ta', 'te'];
const roles = { farmer: 'farmers', buyer: 'buyers' };
const crops = ['tomato', 'onion', 'potato', 'green-chilli', 'cabbage', 'carrot'];
const grades = ['Premium', 'Standard', 'Economy'];
const activityTypes = ['listingPublished', 'listingUpdated', 'listingRemoved', 'requirementPosted', 'requirementUpdated', 'requirementClosed', 'bidSubmitted', 'bidAccepted', 'bidRejected', 'bidClosed'];
const damaged = 'Demo data could not be read. Reset to restore the sample records.';
const storageError = 'Storage is full or unavailable. Your changes could not be saved.';
const validId = s => typeof s === 'string' && /^[\w-]{1,90}$/.test(s);
const nonempty = s => typeof s === 'string' && s.trim().length > 0;
const date = s => typeof s === 'string' && Number.isFinite(Date.parse(s));
const number = n => Number.isFinite(n) && n >= 0;
const good = condition => { if (!condition) throw new Error(damaged); };
function checked(s) {
  good(s && s.schemaVersion === 1 && Number.isSafeInteger(s.revision) && languages.includes(s.settings?.language));
  const index = {};
  for (const k of collections) {
    good(Array.isArray(s[k]));
    const ids = new Set();
    for (const r of s[k]) { good(r && validId(r.id) && !ids.has(r.id)); ids.add(r.id); }
    index[k] = new Map(s[k].map(r => [r.id, r]));
  }
  for (const profile of [...s.farmers, ...s.buyers])
    good(nonempty(profile.name) && nonempty(profile.district) && nonempty(profile.state) && nonempty(profile.contact) && languages.includes(profile.language));
  for (const l of s.listings) {
    good(index.farmers.has(l.farmerId) && crops.includes(l.vegetableId) && grades.includes(l.quality) &&
      number(l.quantityKg) && l.quantityKg > 0 && number(l.minPrice) && number(l.maxPrice) && l.maxPrice >= l.minPrice &&
      nonempty(l.pickupLocation) && ['active','closed'].includes(l.status) && date(l.createdAt) && date(l.updatedAt));
  }
  for (const r of s.requirements) good(index.buyers.has(r.buyerId) && crops.includes(r.vegetableId) && grades.includes(r.quality) &&
    number(r.quantityKg) && r.quantityKg > 0 && number(r.expectedPrice) && nonempty(r.deliveryLocation) &&
    ['active','closed'].includes(r.status) && date(r.createdAt));
  const pending = new Set();
  for (const b of s.bids) {
    const l = index.listings.get(b.listingId);
    good(l && b.farmerId === l.farmerId && index.buyers.has(b.buyerId) && ['pending','accepted','rejected','closed'].includes(b.status) &&
      number(b.pricePerKg) && number(b.quantityKg) && b.quantityKg > 0 && number(b.totalAmount) && date(b.createdAt));
    if (b.status === 'pending') {
      const pair = b.listingId + '/' + b.buyerId;
      good(l.status === 'active' && !pending.has(pair) && b.quantityKg <= l.quantityKg && b.pricePerKg >= l.minPrice && b.pricePerKg <= l.maxPrice);
      pending.add(pair);
    }
  }
  const sold = new Set();
  const accepted = new Set();
  for (const x of s.transactions) {
    const b = index.bids.get(x.bidId), l = index.listings.get(x.listingId);
    good(b && l && b.status === 'accepted' && l.status === 'closed' && !sold.has(l.id) &&
      b.listingId === l.id && b.farmerId === x.farmerId && b.buyerId === x.buyerId && x.vegetableId === l.vegetableId &&
      x.quantityKg === b.quantityKg && x.pricePerKg === b.pricePerKg && x.totalAmount === b.totalAmount && x.status === 'demo_completed' && date(x.createdAt));
    sold.add(l.id); accepted.add(b.id);
  }
  for (const b of s.bids) if (b.status === 'accepted') good(accepted.has(b.id));
  for (const a of s.activities) good(activityTypes.includes(a.type) && date(a.createdAt) &&
    (!a.farmerId || index.farmers.has(a.farmerId)) && (!a.buyerId || index.buyers.has(a.buyerId)));
  if (s.session !== null) good(s.session && Object.hasOwn(roles, s.session.role) && index[roles[s.session.role]].has(s.session.id));
  return s;
}
function raw() {
  try { return localStorage.getItem(key); } catch { throw new Error(storageError); }
}
function decode(value) {
  if (value === null) return null;
  let parsed;
  try { parsed = JSON.parse(value); } catch { throw new Error(damaged); }
  return checked(parsed);
}
function write(state) {
  checked(state);
  try { localStorage.setItem(key, JSON.stringify(state)); } catch { throw new Error(storageError); }
}
function locked(work) {
  return navigator.locks?.request ? navigator.locks.request(key, work) : work();
}
function fresh(seed) {
  return { ...seed, schemaVersion: 1, revision: 0, settings: { language: 'en' }, session: null };
}
export const generateId = prefixName => prefixName + '-' + crypto.randomUUID();
export const getState = () => {
  const state = decode(raw());
  if (!state) throw new Error(damaged);
  return state;
};
export async function initializeDemoData() {
  return locked(async () => {
    const existing = decode(raw());
    if (existing) return existing;
    const seed = fresh(await api('demo-data'));
    const concurrent = decode(raw());
    if (concurrent) return concurrent;
    write(seed);
    return seed;
  });
}
export async function resetDemoData() {
  const seed = fresh(await api('demo-data'));
  return locked(() => {
    write(seed);
    for (const name of Object.keys(localStorage)) if (name.startsWith(prefix) && name !== key) localStorage.removeItem(name);
  });
}
// One checked snapshot makes each completed decision visible atomically to other pages.
export async function mutate(work, expectedSession) {
  return locked(async () => {
    const before = raw();
    const state = decode(before);
    if (!state) throw new Error(damaged);
    if (expectedSession && (state.session?.role !== expectedSession.role || state.session?.id !== expectedSession.id))
      throw new Error('Your demo session changed. Choose your account again.');
    const result = await work(state);
    if (raw() !== before) throw new Error('Data changed in another tab. Try again.');
    state.revision++;
    write(state);
    return result;
  });
}
export function getData(name) { return getState()[name]; }
export function getById(name, id) { return getData(name)?.find(record => record.id === id); }
function collection(state, name) {
  if (!collections.includes(name)) throw new Error('Invalid record collection.');
  return state[name];
}
export function setData(name, value) {
  return mutate(s => { if (!['settings', 'session', ...collections].includes(name)) throw new Error('Invalid record.'); s[name] = value; });
}
export function addRecord(name, record) {
  return mutate(s => { collection(s, name).push(record); });
}
export function updateRecord(name, id, changes) {
  return mutate(s => {
    const record = collection(s, name).find(r => r.id === id);
    if (!record) throw new Error('Record not found.');
    Object.assign(record, changes, { id });
  });
}
export function deleteRecord(name, id) {
  return mutate(s => {
    const items = collection(s, name), index = items.findIndex(r => r.id === id);
    if (index < 0) throw new Error('Record not found.');
    items.splice(index, 1);
  });
}
export function watchStorage(callback) {
  window.addEventListener('storage', event => { if (event.key === key || event.key === null) callback(); });
}
