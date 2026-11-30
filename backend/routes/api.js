import express from 'express';
import { readFileSync } from 'node:fs';
import { decideBid, validateBid } from '../services/bidding.js';
import { matches } from '../services/matching.js';
import { chat } from '../services/assistant.js';
import { ensure, listingInput, object, oneOf, requirementInput, string } from '../services/validation.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const vegetables = read('../data/vegetables.json');
const marketPrices = read('../data/market-prices.json');
const demo = read('../data/demo-data.json');
const languages = ['en', 'kn', 'hi', 'ml', 'ta', 'te'];
// Load on request so language files can be edited while the demo is running.
const dictionaries = language => ({ [language]: read('../../frontend/locales/' + language + '.json') });
const ok = (res, data) => res.json({ success: true, data, message: '' });
export const api = express.Router();
api.get('/health', (_req, res) => ok(res, { status: 'ok', application: 'AI Agriculture' }));
api.get('/vegetables', (_req, res) => ok(res, vegetables));
api.get('/demo-data', (_req, res) => ok(res, demo));
api.get('/market-prices', (req, res) => {
  const { vegetableId, district, market } = req.query;
  if (vegetableId !== undefined) oneOf(vegetableId, vegetables.map(v => v.id));
  for (const filter of [district, market]) if (filter !== undefined) string(filter);
  ok(res, marketPrices.filter(r => (!vegetableId || r.vegetableId === vegetableId) &&
    (!district || r.district === district) && (!market || r.market === market)));
});
function post(path, service) {
  api.post(path, (req, res) => {
    ensure(req.is('application/json'), 'Send a JSON request.', 415, 'CONTENT_TYPE');
    ok(res, service(object(req.body), vegetables));
  });
}
post('/validate/listing', listingInput);
post('/validate/requirement', requirementInput);
post('/validate/bid', validateBid);
post('/bids/decision', decideBid);
post('/matches', matches);
post('/assistant/chat', input => {
  const language = oneOf(input.language ?? 'en', languages);
  return chat(input, { vegetables, marketPrices, dictionaries: dictionaries(language) });
});
