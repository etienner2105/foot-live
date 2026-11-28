// Coque de l'application : menu latéral, routage par hash, chargement et actualisation des données.

import { h, s, clear, store, fmtStamp, spinner } from './util.js';
import { COMPS, loadComp, cachedComp, hasAccess } from './api.js';
import { buildComp } from './model.js';
import * as dashboard from './views/dashboard.js';
import * as standings from './views/standings.js';
import * as matches from './views/matches.js';
import * as live from './views/live.js';
import * as teams from './views/teams.js';
import * as scorers from './views/scorers.js';
import * as stats from './views/stats.js';
import * as compare from './views/compare.js';
import * as news from './views/news.js';
import * as settings from './views/settings.js';

const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  list: 'M4 6h16M4 12h16M4 18h10',
  ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8l3.5 2.5-1.3 4.1H9.8L8.5 10.5zM12 8V3M15.5 10.5L20 9M14.2 14.6L17 18.5M9.8 14.6L7 18.5M8.5 10.5L4 9',
  live: 'M12 12m-1.8 0a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  news: 'M5 4h11v16H7a2 2 0 0 1-2-2zM16 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3',
  scale: 'M12 4v16M6 20h12M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v2l-2 1 1 3 2-.5L7.5 19l-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z',
};

const NAV = [
  { id: 'accueil', label: 'Tableau de bord', icon: 'home', view: dashboard },
  { id: 'classements', label: 'Classements', icon: 'list', view: standings },
  { id: 'matchs', label: 'Matchs', icon: 'ball', view: matches },
  { id: 'direct', label: 'Direct', icon: 'live', view: live },
  { id: 'equipes', label: 'Équipes', icon: 'shield', view: teams },
  { id: 'buteurs', label: 'Buteurs', icon: 'target', view: scorers },
  { id: 'stats', label: 'Statistiques', icon: 'chart', view: stats },
  { id: 'comparateur', label: 'Comparateur', icon: 'scale', view: compare },
  { id: 'actus', label: 'Actualités', icon: 'news', view: news },
  { id: 'reglages', label: 'Réglages', icon: 'gear', view: settings },
];

const state = { updatedAt: null, loading: false, offline: false };
const memo = new Map();
let comp = COMPS.some((c) => c.code === store.get('foot:comp')) ? store.get('foot:comp') : 'FL1';

function build(code, raw) {
  const hit = memo.get(code);
  if (hit && hit.raw.t === raw.t && (hit.raw.warnings || []).join() === (raw.warnings || []).join() && hit.raw.ts === raw.ts) return hit.D;
  const D = buildComp(raw, COMPS.find((c) => c.code === code));
  memo.set(code, { raw, D });
  return D;
}

const bg = new Set();
function background(code) {
  if (bg.has(code) || !hasAccess()) return;
  bg.add(code);
  state.loading = true; paintStatus();
  loadComp(code).then((raw) => {
    const prev = memo.get(code);
    const D = build(code, raw);
    state.offline = false;
    if (code === comp) state.updatedAt = raw.t || state.updatedAt;
    if (!prev || prev.raw.t !== raw.t) { if (code === comp) renderRoute({ keepScroll: true }); }
  }).catch(() => { state.offline = true; }).finally(() => { bg.delete(code); state.loading = false; paintStatus(); });
}

const ctx = {
  get comp() { return comp; },
  setComp(code) {
    comp = code; store.set('foot:comp', code);
    const { id, args } = parse();
    if (args.length && id !== 'matchs') location.hash = `#/${id}`; else renderRoute();
  },
  async data(code, { force = false } = {}) {
    const cached = cachedComp(code);
    const fresh = cached && cached.t && Date.now() - cached.t < 10 * 60e3;
    if (!force && cached && (cached.standings || cached.matches)) {
      if (!fresh) background(code);
      if (code === comp) { state.updatedAt = cached.t; paintStatus(); }
      return build(code, { ...cached, warnings: [], stale: false });
    }
    state.loading = true; paintStatus();
    try {
      const raw = await loadComp(code, { force });
      state.offline = false;
      if (code === comp) state.updatedAt = raw.t || state.updatedAt;
      return build(code, raw);
    } finally { state.loading = false; paintStatus(); }
  },
  async refresh({ force = false } = {}) {
    if (!hasAccess()) { renderRoute(); return; }
    state.loading = true; paintStatus();
    try { await loadComp(comp, { force }); state.offline = false; } catch (e) { state.offline = true; }
    state.loading = false;
    const c = cachedComp(comp); if (c) state.updatedAt = c.t;
    paintStatus(); renderRoute({ keepScroll: true });
  },
  clearData() { COMPS.forEach((c) => store.del(`foot:c:${c.code}`)); memo.clear(); state.updatedAt = null; paintStatus(); },
};

const main = document.getElementById('main');
const nav = document.getElementById('nav');
const statusEl = document.getElementById('status');
const refreshBtn = document.getElementById('refresh');
let current = null;

// ---------- thème ----------
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'light' ? '#f3f5f3' : '#0a0b0a');
}
let theme = store.get('foot:theme') || 'dark';
applyTheme(theme);

// ---------- menu ----------
NAV.forEach((n) => {
  const svg = s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'ico' }, s('path', { d: ICONS[n.icon] }));
  nav.append(h('li', null, h('a', { href: n.id === 'accueil' ? '#/' : `#/${n.id}`, 'data-id': n.id }, svg, h('span', null, n.label))));
});
const closeNav = () => { document.body.classList.remove('nav-open'); document.getElementById('menu-btn').setAttribute('aria-expanded', 'false'); };
document.getElementById('menu-btn').addEventListener('click', () => {
  const open = document.body.classList.toggle('nav-open');
  document.getElementById('menu-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
});
document.getElementById('scrim').addEventListener('click', closeNav);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNav(); });
nav.addEventListener('click', closeNav);
const themeBtn = document.getElementById('theme-btn');
const syncThemeBtn = () => { themeBtn.textContent = theme === 'light' ? 'Passer en thème sombre' : 'Passer en thème clair'; };
syncThemeBtn();
themeBtn.addEventListener('click', () => { theme = theme === 'light' ? 'dark' : 'light'; store.set('foot:theme', theme); applyTheme(theme); syncThemeBtn(); });

// ---------- routage ----------
function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  let id = parts[0] || 'accueil';
  let args = parts.slice(1);
  if (id === 'match') { args = ['match', ...args]; id = 'matchs'; }
  return { id, args };
}

function renderRoute({ keepScroll = false, focus = false } = {}) {
  if (current && current.destroy) { try { current.destroy(); } catch (e) { /* ignore */ } }
  current = null;
  const { id, args } = parse();
  const item = NAV.find((n) => n.id === id) || NAV[0];
  nav.querySelectorAll('a').forEach((a) => { if (a.dataset.id === item.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${item.label} · Foot Live`;
  const y = window.scrollY;
  clear(main);
  let el;
  try { el = item.view.render(ctx, args); } catch (e) {
    console.error(e);
    el = h('div', { class: 'empty big' }, h('strong', null, 'Cette page n’a pas pu s’afficher'), h('p', null, 'Une donnée inattendue a bloqué l’affichage. Recharge la page ou choisis une autre rubrique.'));
  }
  current = el;
  main.append(el);
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (focus) main.focus({ preventScroll: true });
}
window.addEventListener('hashchange', () => renderRoute({ focus: true }));

// ---------- état ----------
function paintStatus() {
  if (state.loading) { statusEl.textContent = 'Actualisation en cours…'; statusEl.className = 'status busy'; }
  else if (state.offline && state.updatedAt) { statusEl.textContent = `Hors ligne, données du ${fmtStamp(state.updatedAt)}`; statusEl.className = 'status warn'; }
  else if (state.updatedAt) { statusEl.textContent = `Dernière actualisation : ${fmtStamp(state.updatedAt)}`; statusEl.className = 'status'; }
  else { statusEl.textContent = hasAccess() ? 'Aucune donnée chargée' : 'Clé d’accès à saisir'; statusEl.className = 'status warn'; }
  refreshBtn.disabled = state.loading;
}
refreshBtn.addEventListener('click', () => ctx.refresh({ force: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) background(comp); });
window.addEventListener('online', () => background(comp));
setInterval(() => { if (!document.hidden) background(comp); }, 5 * 60e3);

// ---------- démarrage ----------
if (!hasAccess() && !location.hash && !cachedComp(comp)) location.hash = '#/reglages';
paintStatus();
renderRoute();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
