import { randomUUID } from 'node:crypto';
import { amount, ensure, id, numeric, object, oneOf, rows, session, storedListing, unique } from './validation.js';

const conflict = (condition, message) => ensure(condition, message, 409, 'CONFLICT');
function listingBids(values, listing) {
  return unique(rows(values)).map(b => {
    ensure(id(b.listingId) === listing.id && id(b.farmerId) === listing.farmerId, 'Bid and listing do not agree.');
    id(b.buyerId);
    oneOf(b.status, ['pending', 'accepted', 'rejected', 'closed']);
    numeric(b.quantityKg, true);
    numeric(b.pricePerKg);
    return b;
  });
}
function terms(input, listing) {
  const quantityKg = numeric(input.quantityKg, true);
  const pricePerKg = numeric(input.pricePerKg);
  ensure(quantityKg <= listing.quantityKg, 'Requested quantity exceeds the available quantity.');
  ensure(pricePerKg >= listing.minPrice && pricePerKg <= listing.maxPrice, 'Bid price must be within the asking range.');
  return { quantityKg, pricePerKg, totalAmount: amount(quantityKg, pricePerKg) };
}
export function validateBid(input, vegetables) {
  const buyerId = session(input.session, 'buyer');
  const listing = storedListing(input.listing, vegetables);
  const bid = object(input.bid);
  ensure(bid.buyerId === undefined || bid.buyerId === buyerId, 'This action requires the correct demo account.', 403, 'ROLE_MISMATCH');
  conflict(listing.status === 'active', 'This listing is closed.');
  const bids = listingBids(input.bids, listing);
  conflict(!bids.some(b => b.status === 'accepted'), 'This listing is closed.');
  conflict(!bids.some(b => b.buyerId === buyerId && b.status === 'pending'), 'You already have a pending bid on this listing.');
  return { ...terms(bid, listing), listingId: listing.id, farmerId: listing.farmerId, buyerId, status: 'pending' };
}
export function decideBid(input, vegetables) {
  const farmerId = session(input.session, 'farmer');
  const listing = storedListing(input.listing, vegetables);
  ensure(listing.farmerId === farmerId, 'Only the listing owner can decide this bid.', 403, 'OWNER_MISMATCH');
  const decision = oneOf(input.decision, ['accept', 'reject']);
  const bidId = id(input.bidId);
  const bids = listingBids(input.bids, listing);
  const transactions = unique(rows(input.transactions));
  transactions.forEach(tx => ensure(id(tx.listingId) === listing.id && id(tx.farmerId) === farmerId, 'Invalid record.'));
  conflict(listing.status === 'active' && !transactions.length && !bids.some(b => b.status === 'accepted'), 'This listing is closed.');
  const bid = bids.find(b => b.id === bidId);
  ensure(bid, 'Record not found.', 404, 'NOT_FOUND');
  conflict(bid.status === 'pending', 'This bid is no longer pending.');
  const time = new Date().toISOString();
  const accepted = decision === 'accept';
  const values = accepted ? terms(bid, listing) : null;
  const updates = bids.flatMap(b => {
    if (b.id === bidId) return [{ id: b.id, status: accepted ? 'accepted' : 'rejected', updatedAt: time }];
    return accepted && b.status === 'pending' ? [{ id: b.id, status: 'closed', updatedAt: time }] : [];
  });
  const transaction = accepted ? {
    id: 'TXN-' + randomUUID(), listingId: listing.id, bidId, farmerId, buyerId: bid.buyerId,
    vegetableId: listing.vegetableId, ...values, status: 'demo_completed', createdAt: time
  } : null;
  return { listingStatus: accepted ? 'closed' : 'active', updatedAt: time, updates, transaction };
}
