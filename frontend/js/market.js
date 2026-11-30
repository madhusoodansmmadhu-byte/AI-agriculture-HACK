import { catalog } from './api.js';
import { t, num, money, day } from './language.js';
import { h, ic, link, cropName, cropImage, headline, notice, select, cropOptions, empty, paint, formValues } from './ui.js';

const latestDate = rows => rows.reduce((date, r) => r.date > date ? r.date : date, '');
function trend(rows) {
  const byDay = new Map();
  for (const r of rows) {
    if (!byDay.has(r.date)) byDay.set(r.date, []);
    byDay.get(r.date).push(r.pricePerKg);
  }
  return [...byDay].sort(([a],[b]) => a.localeCompare(b)).map(([date, values]) => ({ date, value:values.reduce((a,b) => a+b,0) / values.length }));
}
function chart(data, mini = false) {
  if (!data.length) return '';
  const w = mini ? 72 : 620, height = mini ? 27 : 150;
  const pad = mini ? 3 : 9, left = mini ? pad : 42, right = w - pad;
  const vals = data.map(d => d.value), low = Math.max(0, Math.min(...vals) - 1), high = Math.max(...vals) + 1;
  const y = value => pad + (high - value) / (high - low) * (height - pad * 2);
  const points = data.map((d,i) => [left + i / Math.max(1,data.length - 1) * (right-left), y(d.value)]);
  const coords = points.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const up = vals.at(-1) >= vals[0];
  return h`<svg class="${mini ? 'sparkline' : 'trend-chart'} ${up ? 'up':'down'}" viewBox="0 0 ${w} ${height}" role="img"
    aria-label="${t('Historical prices') + ' · ' + data.map(d => d.date + ' ' + money(d.value)).join(', ')}">
    ${mini ? '' : [high,(high+low)/2,low].map(value => h`<line class="gridline" x1="${left}" x2="${right}" y1="${y(value)}" y2="${y(value)}"/><text x="1" y="${y(value)+3}">${money(value)}</text>`)}
    <polygon class="chart-area" points="${left},${height} ${coords} ${right},${height}"/>
    <polyline class="chart-line" points="${coords}"/>
    ${mini ? '' : points.map(([x,cy]) => h`<circle cx="${x}" cy="${cy}" r="3.5"/>`)}</svg>`;
}
export function snapshot(href) {
  const market = catalog.prices[0]?.market;
  return h`<aside class="panel snapshot"><div class="snapshot-head"><span class="icon-tile">${ic('chart')}</span><span class="demo-chip"><i></i>${t('Demo')}</span></div>
    <h2>${t('Market snapshot')}</h2><p class="muted">${t('Sample price per kilogram')}</p><div class="snap-list">
    ${['tomato','onion','potato','carrot'].map(id => {
      const series = trend(catalog.prices.filter(r => r.market === market && r.vegetableId === id));
      return h`<div class="snap-row">${cropImage(id)}<strong>${cropName(id)}</strong>${chart(series,true)}<b>${money(series.at(-1)?.value ?? 0)}<small>${t('/kg')}</small></b></div>`;
    })}</div><div class="snap-foot"><span>${ic('pin')}${market}</span>${link(href,'View prices','text-link')}</div></aside>`;
}
function results(filters) {
  const { vegetableId, district, market } = filters;
  const rows = catalog.prices.filter(r => (!vegetableId || r.vegetableId === vegetableId) && (!district || r.district === district) && (!market || r.market === market));
  const last = latestDate(rows), latest = rows.filter(r => r.date === last);
  if (!latest.length) return empty('No results found.');
  const ids = [...new Set(latest.map(r => r.vegetableId))];
  return h`<div class="price-grid">${ids.map(id => {
    const series = trend(rows.filter(r => r.vegetableId === id));
    return h`<article class="panel price-card">${cropImage(id)}<div><h3>${cropName(id)}</h3><strong>${money(series.at(-1).value)}<small>${t('/kg')}</small></strong><p>${t('Reference price')}</p></div>${chart(series,true)}</article>`;
  })}</div>
  <section class="panel padded"><h2>${t('Historical prices')}</h2><div class="chart-grid">${ids.map(id => {
    const data = trend(rows.filter(r => r.vegetableId === id));
    return h`<figure><figcaption>${cropName(id)} · ${t('Reference price')}</figcaption>${chart(data)}<div class="axis"><span>${day(data[0].date)}</span><span>${day(data.at(-1).date)}</span></div></figure>`;
  })}</div></section>
  <section class="panel padded"><h2>${t('Price comparison')}</h2><div class="table-wrap"><table><thead><tr>${['Vegetable','Market','District','Date','Price per kg','Status'].map(k => h`<th>${t(k)}</th>`)}</tr></thead><tbody>
  ${latest.map(r => h`<tr><td>${cropName(r.vegetableId)}</td><td>${r.market}</td><td>${r.district}</td><td>${day(r.date)}</td><td>${money(r.pricePerKg)}</td><td><span class="demo-chip">DEMO</span></td></tr>`)}
  </tbody></table></div><p class="muted source">${t('Source')} · ${t(latest[0].source)}</p></section>`;
}
export function marketPage() {
  const choices = key => [...new Set(catalog.prices.map(r => r[key]))].map(s => [s,s]);
  return h`${headline('Market prices')}${notice('Market prices shown are demonstration data and are not guaranteed actual market prices.')}
    <form id="market-filters" class="panel filters">${select('vegetableId','Vegetable',cropOptions(),'','All vegetables')}
      ${select('district','District',choices('district'),'','All') }${select('market','Market',choices('market'),'','All markets')}</form>
    <div id="market-results" class="stack">${results({})}</div>`;
}
export function filterMarket(form) { paint(document.getElementById('market-results'),results(formValues(form))); }
