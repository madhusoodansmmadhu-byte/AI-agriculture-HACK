import { api } from './api.js';
import { mutate, generateId } from './storage.js';
import { languages } from './language.js';

const now = () => new Date().toISOString();
const requireThat = (ok, message) => { if (!ok) throw new Error(message); };
export function owner(session, role) {
  requireThat(session?.role === role, 'This action requires the correct demo account.');
  return session.id;
}
export function find(items, id) {
  const item = items.find(r => r.id === id);
  requireThat(item, 'Record not found.');
  return item;
}
function activity(s, type, record, vegetableId) {
  s.activities.push({ id: generateId('ACT'), type, recordId: record.id, farmerId: record.farmerId, buyerId: record.buyerId, vegetableId, createdAt: now() });
}
export function enter(role, id) {
  return mutate(s => { requireThat(['buyer','farmer'].includes(role),'Choose a valid option.'); find(s[role + 's'], id); s.session = { role, id }; });
}
export const leave = () => mutate(s => { s.session = null; });
export function saveProfile(role, input, expected) {
  return mutate(s => {
    requireThat(['buyer','farmer'].includes(role), 'Choose a valid option.');
    const isFarmer = role === 'farmer';
    const fields = ['name','state','district', ...(isFarmer ? ['taluk','village'] : ['shopLocation'])];
    const values = {};
    for (const key of fields) {
      values[key] = String(input[key] ?? '').trim();
      requireThat(values[key] && values[key].length <= 120, 'Complete the required text fields.');
    }
    requireThat(languages.some(l => l.code === input.language), 'Choose a valid option.');
    if (isFarmer) {
      values.farmingDetails = String(input.farmingDetails ?? '').trim();
      requireThat(values.farmingDetails.length <= 600, 'Complete the required text fields.');
    } else {
      requireThat(['Retailer','Wholesaler','Distributor','Other'].includes(input.category), 'Choose a valid option.');
      values.category = input.category;
    }
    let p;
    if (expected) p = find(s[role + 's'], owner(s.session, role));
    else {
      p = { id: generateId(role.toUpperCase()), contact: 'DEMO-' + crypto.randomUUID().slice(0, 8).toUpperCase(), status: 'demo', createdAt: now() };
      s[role + 's'].push(p);
    }
    Object.assign(p, values, { language: input.language, updatedAt: now() });
    s.session = { role, id: p.id };
    s.settings.language = input.language;
  }, expected);
}
export function checkEditable(s, listing, remove = false) {
  requireThat(listing.status === 'active' && !s.transactions.some(t => t.listingId === listing.id), 'Only active records can be changed.');
  const bids = s.bids.filter(b => b.listingId === listing.id);
  requireThat(!bids.some(b => b.status === 'pending'), 'An active listing with pending bids cannot be changed.');
  requireThat(!remove || !bids.length, 'Listings with bid history cannot be removed.');
}
export function saveProduce(type, input, expected, editId, version) {
  const listing = type === 'listing', role = listing ? 'farmer' : 'buyer', key = listing ? 'listings' : 'requirements';
  return mutate(async s => {
    const account = owner(s.session, role);
    const data = await api('validate/' + type, input);
    const time = now();
    let record;
    if (editId) {
      record = find(s[key], editId);
      requireThat(record[role + 'Id'] === account, 'This action requires the correct demo account.');
      requireThat((record.updatedAt || record.createdAt) === version, 'Data changed in another tab. Try again.');
      if (listing) checkEditable(s, record);
      else requireThat(record.status === 'active', 'Only active records can be changed.');
    } else {
      record = { id: generateId(listing ? 'LISTING' : 'REQ'), [role + 'Id']: account, status: 'active', createdAt: time };
      s[key].push(record);
    }
    Object.assign(record, data, { updatedAt: time });
    activity(s, listing ? (editId ? 'listingUpdated' : 'listingPublished') : (editId ? 'requirementUpdated' : 'requirementPosted'), record, record.vegetableId);
    return record.id;
  }, expected);
}
export function removeOrClose(type, id, expected) {
  return mutate(s => {
    const listing = type === 'listing', role = listing ? 'farmer' : 'buyer';
    const key = listing ? 'listings' : 'requirements';
    const record = find(s[key], id);
    requireThat(owner(s.session, role) === record[role + 'Id'], 'This action requires the correct demo account.');
    if (listing) {
      checkEditable(s, record, true);
      s.listings = s.listings.filter(l => l.id !== id);
    } else {
      requireThat(record.status === 'active', 'Only active records can be changed.');
      record.status = 'closed'; record.updatedAt = now();
    }
    activity(s, listing ? 'listingRemoved' : 'requirementClosed', record, record.vegetableId);
  }, expected);
}
export function placeBid(listingId, input, expected) {
  return mutate(async s => {
    owner(s.session, 'buyer');
    const listing = find(s.listings, listingId);
    const bid = await api('validate/bid', { session: s.session, listing, bid: input, bids: s.bids.filter(b => b.listingId === listingId) });
    const time = now();
    const record = { ...bid, id: generateId('BID'), createdAt: time, updatedAt: time };
    s.bids.push(record);
    activity(s, 'bidSubmitted', record, listing.vegetableId);
  }, expected);
}
export function decide(bidId, decision, expected) {
  return mutate(async s => {
    owner(s.session, 'farmer');
    const bid = find(s.bids, bidId), listing = find(s.listings, bid.listingId);
    const result = await api('bids/decision', { session:s.session, decision, bidId, listing,
      bids:s.bids.filter(b => b.listingId === listing.id), transactions:s.transactions.filter(x => x.listingId === listing.id) });
    for (const update of result.updates) {
      const affected = find(s.bids, update.id);
      Object.assign(affected, update);
      activity(s, { accepted:'bidAccepted', rejected:'bidRejected', closed:'bidClosed' }[update.status], affected, listing.vegetableId);
    }
    if (result.transaction) {
      listing.status = result.listingStatus; listing.updatedAt = result.updatedAt;
      s.transactions.push(result.transaction);
    }
  }, expected);
}
