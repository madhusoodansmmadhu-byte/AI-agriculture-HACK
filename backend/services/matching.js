import { id, rows, unique, oneOf, storedListing, requirementInput, ensure } from './validation.js';

const normalize = value => value.trim().normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ');
function compare(listing, requirement) {
  const vegetable = listing.vegetableId === requirement.vegetableId;
  const quantity = listing.quantityKg >= requirement.quantityKg;
  const price = requirement.expectedPrice >= listing.minPrice && requirement.expectedPrice <= listing.maxPrice;
  const quality = listing.quality === requirement.quality;
  const location = normalize(listing.pickupLocation) === normalize(requirement.deliveryLocation);
  const factors = [
    { key: 'Vegetable', compatible: vegetable, weight: 30 },
    { key: 'Available quantity', compatible: quantity, weight: 20 },
    { key: 'Price range', compatible: price, weight: 25 },
    { key: 'Quality', compatible: quality, weight: 15 },
    { key: 'Location', compatible: location, weight: 10 }
  ].map(f => ({ ...f, points: f.compatible ? f.weight : 0 }));
  const status = !vegetable ? 'Not a match' : quantity && price && quality ? 'Potential match' : 'Negotiation needed';
  const reasons = [];
  if (!vegetable) reasons.push('Different vegetables.');
  else {
    if (!quantity) reasons.push('Available quantity is below the requirement.');
    if (!price) reasons.push('Expected price is outside the asking range.');
    if (!quality) reasons.push('The quality grades differ.');
    if (quantity && price && quality) reasons.push('Vegetable, quantity, price and quality are compatible.');
    if (!location) reasons.push('Pickup and delivery locations differ.');
  }
  return { listingId: listing.id, requirementId: requirement.id, status, score: factors.reduce((s, f) => s + f.points, 0),
    factors, reasons, explanation: reasons.join(' '), quantityDifference: listing.quantityKg - requirement.quantityKg,
    priceCompatible: price, locationCompatible: location };
}
export function matches(input, vegetables) {
  const listings = unique(rows(input.listings)).map(l => storedListing(l, vegetables)).filter(l => l.status === 'active');
  const requirements = unique(rows(input.requirements)).map(r => ({ ...requirementInput(r, vegetables), id: id(r.id),
    buyerId: id(r.buyerId), status: oneOf(r.status, ['active', 'closed']) })).filter(r => r.status === 'active');
  ensure(listings.length * requirements.length <= 12000, 'Too many records in one request.');
  return listings.flatMap(l => requirements.map(r => compare(l, r))).sort((a, b) => b.score - a.score);
}
