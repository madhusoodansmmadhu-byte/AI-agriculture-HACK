import { mutate } from './storage.js';

export const languages = [
  { code:'en', native:'English', english:'English', glyph:'Aa' }, { code:'kn', native:'ಕನ್ನಡ', english:'Kannada', glyph:'ಕ' },
  { code:'hi', native:'हिन्दी', english:'Hindi', glyph:'अ' }, { code:'ml', native:'മലയാളം', english:'Malayalam', glyph:'അ' },
  { code:'ta', native:'தமிழ்', english:'Tamil', glyph:'அ' }, { code:'te', native:'తెలుగు', english:'Telugu', glyph:'అ' }
];
let current = 'en';
const cache = {};
async function dictionary(code) {
  if (!cache[code]) {
    const response = await fetch('/locales/' + code + '.json');
    if (!response.ok) throw new Error('Unable to load the language file.');
    cache[code] = await response.json();
  }
  return cache[code];
}
export async function useLanguage(code) {
  if (!languages.some(l => l.code === code)) code = 'en';
  await Promise.all([dictionary('en'), dictionary(code)]);
  current = code;
  document.documentElement.lang = code;
}
export async function saveLanguage(code) {
  await useLanguage(code);
  await mutate(s => { s.settings.language = code; });
}
export function t(key, values = {}) {
  const text = cache[current]?.[key] ?? cache.en?.[key] ?? key;
  return String(text).replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
}
export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
}
export const language = () => current;
export const num = n => new Intl.NumberFormat(current + '-IN', { maximumFractionDigits: 2 }).format(n);
export const money = n => '₹' + num(n);
export const day = stamp => new Intl.DateTimeFormat(current + '-IN', { day:'numeric',month:'short',year:'numeric', timeZone:'Asia/Kolkata' }).format(new Date(stamp));
