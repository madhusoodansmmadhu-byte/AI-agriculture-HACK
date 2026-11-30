import { t, money, num, day } from './language.js';
import { catalog } from './api.js';

// Only authored template fragments are trusted. All interpolated strings are escaped.
class Markup { constructor(value) { this.value = value; } }
function escape(value) {
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(escape).join('');
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
}
export function h(parts, ...values) {
  return new Markup(parts.reduce((out, part, i) => out + part + (i < values.length ? escape(values[i]) : ''), ''));
}
export function paint(el, markup) { el.innerHTML = escape(markup); }
export const ic = (name, cls = '') => h`<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="/assets/icons.svg#${name}"></use></svg>`;
export const link = (href, label, css = 'button subtle', icon) => h`<a href="${href}" data-nav class="${css}">${icon ? ic(icon) : ''}${t(label)}</a>`;
export const action = (name, label, css = 'button subtle', id = '', icon) => h`<button type="button" class="${css}" data-action="${name}" data-id="${id}">${icon ? ic(icon) : ''}${t(label)}</button>`;
export const crop = id => catalog.vegetables.find(v => v.id === id);
export const cropName = id => t(crop(id)?.name ?? id);
export const cropImage = (id, css = '') => h`<img class="crop-img ${css}" src="${crop(id)?.image}" alt="">`;
export const kg = n => num(n) + ' ' + t('kg');
export const range = r => money(r.minPrice) + ' – ' + money(r.maxPrice);
export const newest = items => [...items].sort((a,b) => b.createdAt.localeCompare(a.createdAt));
export const findName = (records, id) => records.find(r => r.id === id)?.name ?? id;
export const statusKey = s => ({ active:'Active', closed:'Closed', pending:'Pending', accepted:'Accepted', rejected:'Rejected', demo_completed:'Demo completed', demo:'Demo' })[s] || s;
export const badge = s => h`<span class="badge status-${s}">${t(statusKey(s))}</span>`;
export const notice = text => h`<p class="notice">${ic('info')}<span>${t(text)}</span></p>`;
export const empty = (message = 'No records to show.') => h`<div class="empty">${ic('basket')}<p>${t(message)}</p></div>`;
export const details = entries => h`<dl class="details">${entries.filter(x => x[1] !== undefined && x[1] !== '').map(([k,v]) => h`<div><dt>${t(k)}</dt><dd>${v}</dd></div>`)}</dl>`;
export const headline = (title, extra = '') => h`<div class="page-heading"><h1>${t(title)}</h1>${extra}</div>`;
export const opt = (value, label, selected) => h`<option value="${value}" ${value === selected ? h`selected` : ''}>${label}</option>`;
export const field = (label, control) => h`<label class="field"><span>${t(label)}</span>${control}</label>`;
export function input(name, label, value = '', type = 'text', options = {}) {
  const { optional = false, min, max, placeholder, maxLength = 120 } = options;
  return field(label, h`<input name="${name}" type="${type}" value="${value ?? ''}" maxlength="${maxLength}" ${optional ? '' : h`required`}
    ${type === 'number' ? h`step="any"` : ''} ${min !== undefined ? h`min="${min}"` : ''} ${max !== undefined ? h`max="${max}"` : ''}
    ${placeholder ? h`placeholder="${t(placeholder)}"` : ''}>`);
}
export function select(name, label, values, selected, first = '') {
  return field(label, h`<select name="${name}" ${first ? '' : h`required`}>${first ? opt('', t(first), selected) : ''}
    ${values.map(v => Array.isArray(v) ? opt(v[0], v[1], selected) : opt(v, t(v), selected))}</select>`);
}
export const cropOptions = () => catalog.vegetables.map(v => [v.id, t(v.name)]);
export const grades = ['Premium','Standard','Economy'];
export const formValues = form => Object.fromEntries(new FormData(form));
export const dateText = day;
export function pageUrl(role, page, query = {}) {
  const search = new URLSearchParams(query).toString();
  return '/' + role + '/' + page + '.html' + (search ? '?' + search : '');
}
export function go(url, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  window.dispatchEvent(new CustomEvent('routechange', { detail: { scroll: true } }));
}
export const refresh = () => window.dispatchEvent(new CustomEvent('routechange'));
let timer;
export function toast(message, error = false) {
  const box = document.getElementById('toast');
  box.textContent = t(message); box.className = error ? 'show error' : 'show'; box.setAttribute('role', error ? 'alert' : 'status');
  clearTimeout(timer); timer = setTimeout(() => { box.className = ''; box.textContent = ''; }, error ? 6500 : 3200);
}
const dialog = () => document.getElementById('dialog');
export function closeDialog() { if (dialog().open) dialog().close(); }
export function showDialog(title, body) {
  closeDialog();
  const d = dialog();
  paint(d, h`<div class="dialog-head"><h2 id="dialog-title">${t(title)}</h2><button type="button" data-dismiss class="icon-button" aria-label="${t('Close')}">${ic('close')}</button></div><div class="dialog-body">${body}</div>`);
  d.showModal();
}
export function confirmDialog(title, body, confirm = 'Confirm', danger = false) {
  showDialog(title, h`${body}<div class="dialog-actions">${h`<button type="button" data-dismiss class="button subtle">${t('Cancel')}</button>`}
    <button type="button" data-confirm class="button ${danger ? 'danger' : 'primary'}">${t(confirm)}</button></div>`);
  const d = dialog();
  return new Promise(resolve => {
    let agreed = false;
    d.querySelector('[data-confirm]').onclick = () => { agreed = true; d.close(); };
    d.addEventListener('close', () => resolve(agreed), { once: true });
  });
}
export const formError = () => h`<p class="form-error" role="alert" hidden></p>`;
