import { id, object, oneOf, numeric, rows, session, string, unique } from './validation.js';

const intents = [
  ['highest', ['Which buyer has made the highest bid?'], /highest|best (bid|offer)|top (bid|offer)|high bid|ಅತಿ ಹೆಚ್ಚು|सबसे ऊँची|सबसे अधिक|ഏറ്റവും ഉയർന്ന|அதிக(பட்ச|மான)|అత్యధిక/iu],
  ['accept', ['How do I accept a bid?'], /accept|approve|ಒಪ್ಪಿಕೊ|स्वीकार|സ്വീകരി|ஏற்க|అంగీక/iu],
  ['bids', ['What bids have I received?'], /\bbids?\b|offers?|ಬಿಡ್|बोली|ലേലം|ஏலம்|బిడ్/iu],
  ['requirements', ['Where can I view buyer requirements?'], /requirement|demand|ಬೇಕಾಗ|माँग|आवश्यकता|ആവശ്യ|தேவை|అవసర/iu],
  ['range', ['What does my expected price range mean?'], /range|asking|minimum|maximum|ಬೆಲೆ ವ್ಯಾಪ್ತಿ|मूल्य सीमा|വില പരിധി|விலை வரம்பு|ధర పరిధి/iu],
  ['market', ['What are the sample market prices?'], /market|sample price|mandi|rate|ಮಾರುಕಟ್ಟೆ|बाज़ार|बाजार|വിപണി|சந்தை|మార్కెట్/iu],
  ['crops', ['What vegetables can I sell?'], /which vegetables|what vegetables|supported|what crops|ಯಾವ ತರಕಾರಿ|कौन सी सब्ज|ഏതെല്ലാം|எந்த காய்கறி|ఏ కూరగాయ/iu],
  ['sell', ['How do I sell vegetables?', 'How do I list tomatoes?'], /sell|list|publish|tomato|ಮಾರಾಟ|बेच|വിൽ|விற்க|అమ్మ/iu]
];
function intentFor(question, dictionary) {
  const text = question.normalize('NFKC').trim().toLocaleLowerCase();
  for (const [name, prompts] of intents) {
    if (prompts.some(p => [p, dictionary[p]].filter(Boolean).some(s => s.toLocaleLowerCase() === text))) return name;
  }
  return intents.find(([, , pattern]) => pattern.test(text))?.[0];
}
export function chat(input, { vegetables, marketPrices, dictionaries }) {
  const owner = session(input.session, 'farmer');
  const question = string(input.question, 500);
  const language = oneOf(input.language ?? 'en', Object.keys(dictionaries));
  const dictionary = dictionaries[language];
  const t = (key, values = {}) => (dictionary[key] || key).replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
  const context = object(input.context);
  const listings = unique(rows(context.listings)).map(l => ({ id: id(l.id), farmerId: id(l.farmerId),
    vegetableId: oneOf(l.vegetableId, vegetables.map(v => v.id)) }));
  const bids = unique(rows(context.bids)).map(b => ({ id: b.id, farmerId: id(b.farmerId), listingId: id(b.listingId),
    buyerId: id(b.buyerId), pricePerKg: numeric(b.pricePerKg), quantityKg: numeric(b.quantityKg, true),
    status: oneOf(b.status, ['pending', 'accepted', 'rejected', 'closed']) }));
  const buyers = unique(rows(context.buyers)).map(b => ({ id: b.id, name: string(b.name) }));
  const owned = new Map(listings.filter(l => l.farmerId === owner).map(l => [l.id, l]));
  const mine = bids.filter(b => b.farmerId === owner && owned.has(b.listingId));
  const pending = mine.filter(b => b.status === 'pending').sort((a, b) => b.pricePerKg - a.pricePerKg);
  const fmt = value => new Intl.NumberFormat(language + '-IN', { maximumFractionDigits: 2 }).format(value);
  const veg = key => t(vegetables.find(v => v.id === key).name);
  const name = b => buyers.find(v => v.id === b.buyerId)?.name ?? b.buyerId;
  const intent = intentFor(question, dictionary);
  let reply;
  switch (intent) {
    case 'highest': {
      const b = pending[0];
      reply = b ? t('{buyer} has the highest pending bid at ₹{price}/kg for {quantity} kg of {vegetable}.',
        { buyer: name(b), price: fmt(b.pricePerKg), quantity: fmt(b.quantityKg), vegetable: veg(owned.get(b.listingId).vegetableId) }) : t('You have no pending bids.');
      break;
    }
    case 'bids':
      reply = t('You have {total} received bids, including {pending} pending. Open Received bids to review them.',
        { total: fmt(mine.length), pending: fmt(pending.length) });
      break;
    case 'accept': reply = t('Open Received bids, review the buyer and total, then choose Accept and confirm. The listing closes after one acceptance.'); break;
    case 'sell': reply = t('Open Sell vegetables, choose the vegetable, enter quantity, grade, pickup location and price range, then review and publish.'); break;
    case 'requirements': reply = t('Open Buyer requirements to see active requests and compare them with your listings.'); break;
    case 'range': reply = t('Your minimum and maximum set the allowed bid price per kilogram. Multiply each by the quantity to estimate the listing value.'); break;
    case 'crops': reply = vegetables.map(v => t(v.name)).join(', ') + '.'; break;
    case 'market': {
      const date = marketPrices.reduce((d, r) => r.date > d ? r.date : d, '');
      const latest = marketPrices.filter(r => r.date === date && r.market === marketPrices[0].market);
      reply = t('Sample prices for {market} on {date}', { market: marketPrices[0].market, date }) + ' · ' +
        latest.map(r => veg(r.vegetableId) + ' ₹' + fmt(r.pricePerKg) + t('/kg')).join(', ') + '. ' +
        t('Market prices shown are demonstration data and are not guaranteed actual market prices.');
      break;
    }
    default: reply = t('Try a question about selling vegetables, received bids, buyer requirements or sample market prices.');
  }
  return { reply, intent: intent || 'fallback', language };
}
