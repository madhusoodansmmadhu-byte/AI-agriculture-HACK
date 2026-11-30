import { t, languages, language } from './language.js';
import { h, ic, link, action, pageUrl, showDialog, closeDialog, go, notice, field, input, select, opt, formError, paint, refresh, formValues } from './ui.js';
import { enter, leave, saveProfile } from './workflow.js';
import { saveLanguage } from './language.js';
import { snapshot } from './market.js';

const nav = {
  farmer: [['dashboard','Dashboard','grid'],['sell-vegetables','Sell vegetables','plus'],['my-listings','My listings','box'],['received-bids','Received bids','bids'],['buyer-requirements','Buyer requirements','clipboard'],['market-prices','Market prices','chart'],['agri-ai','Agri AI','chat'],['profile','Profile & settings','settings']],
  buyer: [['dashboard','Dashboard','grid'],['browse-listings','Browse listings','basket'],['post-requirement','Post requirement','plus'],['my-requirements','My requirements','clipboard'],['my-bids','My bids','bids'],['purchase-history','Purchase history','history'],['market-prices','Market prices','chart'],['profile','Profile & settings','settings']]
};
export const screens = role => nav[role] || [];
const brand = href => h`<a class="brand" href="${href}" data-nav aria-label="AI Agriculture"><img src="/assets/mark.svg" alt=""><span>AI <b>Agriculture</b></span></a>`;
function topbar(home, session) {
  return h`<header class="topbar"><div class="top-inner">${session ? h`<button type="button" class="icon-button mobile-menu" data-action="menu" aria-label="${t('Show menu')}" aria-expanded="false" aria-controls="portal-nav">${ic('menu')}</button>` : ''}${brand(home)}
    <div class="top-tools"><span class="workspace-chip"><i></i>${t('Demo workspace')}</span>
    <button class="guide-button" type="button" data-action="guide">${ic('book')}<span>${t('Marketplace guide')}</span></button></div></div></header>`;
}
export function publicShell(content) { return h`${topbar('/',false)}<main id="main" tabindex="-1" class="public-main">${content}</main>`; }
export function portalShell(ctx, content) {
  const { role, page, profile } = ctx;
  return h`${topbar(pageUrl(role,'dashboard'),true)}<div class="portal-layout"><aside class="sidebar" id="portal-nav">
    <div class="sidebar-caption">${t(role === 'farmer' ? 'Farmer':'Buyer')} · ${t('Marketplace')}</div>
    <nav aria-label="${t('Marketplace')}">${screens(role).map(([slug,title,icon]) => h`<a data-nav class="side-link ${page === slug ? 'active' : ''}" href="${pageUrl(role,slug)}" ${page === slug ? h`aria-current="page"` : ''}>${ic(icon)}${t(title)}</a>`)}</nav>
    <div class="side-tools">${action('language-dialog','Change language','side-link','','globe') }${action('switch-role','Switch role','side-link','','users') }${action('logout','Logout','side-link','','logout')}</div>
    <div class="side-account"><span class="avatar">${initials(profile.name)}</span><span><strong>${profile.name}</strong><small>${profile.district}</small></span></div></aside>
    <main id="main" tabindex="-1" class="portal-main"><div class="breadcrumbs">${link(pageUrl(role,'dashboard'),'Home','crumb','home')}<span>›</span>${t(screens(role).find(x => x[0] === page)?.[1] || 'Marketplace')}
      <button type="button" class="back-link" data-action="portal-back">${t('Back')}</button></div>${content}</main></div>`;
}
const initials = name => name.split(/\s+/).slice(0,2).map(s => Array.from(s)[0]).join('').toUpperCase();
function hero() {
  return h`<section class="hero"><img src="/assets/images/fields.webp" alt="" fetchpriority="high"><div class="hero-shade"></div>
    <div class="hero-copy"><span class="hero-tag">${ic('sprout')}${t('Direct marketplace')}</span>
    <h1>${t('From farm to market.')}</h1><p>${t('Connecting farmers and buyers directly.')}</p></div>
    <span class="hero-location">${ic('pin')}${t('Karnataka, India')}</span></section>`;
}
function progress(step) {
  return h`<ol class="progress" aria-label="${t('Setup progress')}">${['Language','Role','Account'].map((label,i) => h`<li class="${i+1===step?'current':i+1<step?'done':''}" ${i+1===step?h`aria-current="step"`:''}><span>${i+1<step?ic('check'):i+1}</span>${t(label)}</li>`)}</ol>`;
}
function languageChoices() {
  return h`<div class="language-grid">${languages.map(l => h`<label class="language-choice"><input name="language" type="radio" value="${l.code}" ${l.code === language()?h`checked`:''}>
    <span class="choice-glyph" aria-hidden="true" lang="${l.code}">${l.glyph}</span>
    <span class="choice-text"><strong lang="${l.code}">${l.native}</strong><small>${l.code==='en'?'EN':l.english}</small></span>
    <span class="radio-dot" aria-hidden="true">${ic('check')}</span></label>`)}</div>`;
}
const submit = label => h`<button class="button primary" type="submit">${t(label)}</button>`;
function wizardContent(ctx, step) {
  if (step === 1) return h`<h2>${t('Choose your language')}</h2><p class="muted intro">${t('Select a language to continue to the marketplace.')}</p>
    <form data-form="choose-language">${languageChoices()}<div class="wizard-foot"><span>${ic('globe')}${t('You can change this later in settings.')}</span>${submit('Continue')}</div></form>`;
  if (step === 2) return h`<h2>${t('Choose your role')}</h2><p class="muted intro">${t('Choose a demo role to get started.')}</p>
    <form data-form="choose-role"><div class="role-grid">${['farmer','buyer'].map((r,i) => h`<label class="role-choice"><input type="radio" name="role" value="${r}" ${i===0?h`checked`:''}><span class="icon-tile">${ic(i?'store':'sprout')}</span><span class="radio-dot">${ic('check')}</span>
    <strong>${t(i?'Buyer':'Farmer')}</strong><small>${t(i?'Enter as a buyer to find produce and place bids.':'Enter as a farmer to list produce and review offers.')}</small></label>`)}</div>
    <div class="wizard-foot">${link('/','Back','button ghost')}${submit('Continue')}</div></form>`;
  const records = ctx.state[ctx.role+'s'];
  return h`<h2>${t('Choose an account')}</h2><p class="muted intro">${t('Use a fictional demo account or create your own.')}</p>
    <form data-form="choose-account"><div class="accounts">${records.map((p,i) => h`<label class="account-choice"><input type="radio" name="account" value="${p.id}" ${i===0?h`checked`:''}>
    <span class="avatar">${initials(p.name)}</span><span class="choice-text"><strong>${p.name}</strong><small>${p.id} · ${p.district}</small></span><span class="radio-dot">${ic('check')}</span></label>`)}</div>
    <div class="account-add">${action('new-profile','Create demo profile','text-link','','plus')}</div><div class="wizard-foot">${link('/role-selection.html','Back','button ghost')}${submit('Open dashboard')}</div></form>`;
}
export function setup(ctx, step) {
  return h`${hero()}<div class="welcome-grid"><section class="panel wizard">${progress(step)}<div class="wizard-body">${wizardContent(ctx,step)}</div></section>${snapshot('/market-prices.html')}</div>
    <footer class="public-footer">${ic('leaf')}<span>AI Agriculture</span><span class="footer-dot">·</span><span>${t('Connecting farmers and buyers directly.')}</span></footer>`;
}
export function profileForm(role, profile) {
  const p = profile || {}, farmer = role === 'farmer';
  return h`<form data-form="profile" class="stack"><p class="muted">${t('Use a fictional name and location. A demo contact code is assigned automatically.')}</p>
    <div class="form-grid">${input('name','Name',p.name)}${input('state','State',p.state || 'Karnataka') }${input('district','District',p.district)}
    ${farmer ? [input('taluk','Taluk',p.taluk),input('village','Village',p.village)] : [input('shopLocation','Shop or market location',p.shopLocation),select('category','Buyer category',['Retailer','Wholesaler','Distributor','Other'],p.category)]}
    ${select('language','Language preference',languages.map(l => [l.code,l.native]),profile?.language || language())}</div>
    ${farmer ? field('Farming details (optional)',h`<textarea name="farmingDetails" maxlength="600">${p.farmingDetails}</textarea>`) : ''}
    ${notice('Demo identity simulation — identity has not been verified.') }${formError()}<div class="dialog-actions"><button type="button" data-dismiss class="button subtle">${t('Cancel')}</button>${submit(profile?'Save changes':'Create profile')}</div></form>`;
}
export function guide() {
  showDialog('Marketplace guide',h`<div class="guide-list">${[['globe','Getting started','Use the language selector, choose your role and open a demo account.'],
    ['sprout','Farmer','Publish a listing and review the bids from buyers.'],['store','Buyer','Browse active listings, place a bid and follow it in My bids.']].map(([icon,title,body]) => h`<section><span class="icon-tile">${ic(icon)}</span><div><h3>${t(title)}</h3><p>${t(body)}</p></div></section>`)}</div>`);
}
export const navigationActions = {
  guide, menu: () => { const nav = document.getElementById('portal-nav'); nav.classList.toggle('open'); document.querySelector('[data-action=menu]').setAttribute('aria-expanded',nav.classList.contains('open')); },
  'switch-role':async () => { await leave(); go('/role-selection.html'); }, logout:async () => { await leave(); go('/'); },
  'switch-account':async ctx => { await leave(); go(pageUrl(ctx.role,'profile-setup')); },
  'new-profile':ctx => showDialog('Create demo profile',profileForm(ctx.role)),
  'edit-profile':ctx => showDialog('Edit profile',profileForm(ctx.role,ctx.profile)),
  'language-dialog':() => showDialog('Change language',h`<form data-form="settings-language">${languageChoices()}<div class="dialog-actions">${submit('Save changes')}</div></form>`)
};
export const navigationForms = {
  'choose-language':async (_ctx,form) => { await saveLanguage(formValues(form).language); go('/role-selection.html'); },
  'choose-role':(_ctx,form) => go(pageUrl(formValues(form).role,'profile-setup')),
  'choose-account':async (ctx,form) => { await enter(ctx.role,formValues(form).account); go(pageUrl(ctx.role,'dashboard')); },
  'settings-language':async (_ctx,form) => { await saveLanguage(formValues(form).language); closeDialog(); refresh(); },
  profile:async (ctx,form) => { await saveProfile(ctx.role,formValues(form),ctx.page==='profile'?ctx.state.session:null); closeDialog(); go(pageUrl(ctx.role,ctx.page==='profile'?'profile':'dashboard')); }
};
