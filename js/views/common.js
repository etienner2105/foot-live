// Briques d'interface partagées par les pages.

import { h, clear, spinner, fmtTimeOfDay, fmtDayShort, fmtInt } from '../util.js';
import { COMPS, describeError } from '../api.js';
import { isFinished, isLive, hasScore, statusFR, outcome } from '../model.js';

export function pageHead(title, sub, right) {
  return h('header', { class: 'page-head' },
    h('div', null, h('h1', null, title), sub ? h('p', { class: 'sub' }, sub) : null),
    right ? h('div', { class: 'page-actions' }, right) : null);
}

export const link = (href, text, cls) => h('a', { href, class: cls || null }, text);

export function select({ id, label, options, value, onChange }) {
  const sel = h('select', { id }, options.map((o) => h('option', { value: o.value, selected: String(o.value) === String(value) }, o.label)));
  sel.addEventListener('change', () => onChange(sel.value));
  return h('label', { class: 'field', for: id }, h('span', null, label), sel);
}

export const compSelect = (ctx, { id = 'comp-select', only } = {}) => select({
  id, label: 'Compétition', value: ctx.comp,
  options: COMPS.filter((c) => (only ? only(c) : true)).map((c) => ({ value: c.code, label: c.name })),
  onChange: (v) => ctx.setComp(v),
});

export function table(cols, rows, { caption, rowClass, className } = {}) {
  const t = h('table', { class: 'tbl ' + (className || '') },
    caption ? h('caption', { class: 'sr' }, caption) : null,
    h('thead', null, h('tr', null, cols.map((c) => h('th', { scope: 'col', class: (c.align === 'l' ? 'l ' : '') + (c.hide || ''), title: c.title || null }, c.label)))),
    h('tbody', null, rows.map((r, i) => h('tr', { class: rowClass ? rowClass(r, i) : null },
      cols.map((c) => {
        const v = c.get ? c.get(r, i) : r[c.key];
        return h('td', { class: (c.align === 'l' ? 'l ' : '') + (c.cls || '') + (c.hide ? ' ' + c.hide : '') }, v == null || v === '' ? '–' : v);
      })))));
  return h('div', { class: 'scroll' }, t);
}

export function tiles(items) {
  return h('div', { class: 'tiles' }, items.map((t) => h('div', { class: 'tile' },
    h('span', { class: 'tv' }, t.value == null ? '–' : t.value),
    h('span', { class: 'tl' }, t.label),
    t.sub ? h('span', { class: 'ts' }, t.sub) : null)));
}

export function emptyState(title, text, ...extra) {
  return h('div', { class: 'empty' }, h('strong', null, title), text ? h('p', null, text) : null, ...extra);
}

export function tabs(defs, { start = 0, label = 'Sections' } = {}) {
  const list = h('div', { class: 'tablist', role: 'tablist', 'aria-label': label });
  const panel = h('div', { class: 'tabpanel', role: 'tabpanel', tabindex: '0' });
  const built = new Map();
  let current = -1;
  const buttons = defs.map((d, i) => {
    const b = h('button', { type: 'button', role: 'tab', id: `tab-${d.id}`, 'aria-selected': 'false', tabindex: '-1' }, d.label);
    b.addEventListener('click', () => show(i));
    b.addEventListener('keydown', (e) => {
      let k = i;
      if (e.key === 'ArrowRight') k = (i + 1) % defs.length;
      else if (e.key === 'ArrowLeft') k = (i - 1 + defs.length) % defs.length;
      else return;
      e.preventDefault(); show(k); buttons[k].focus();
    });
    list.append(b);
    return b;
  });
  async function show(i) {
    if (i === current) return;
    current = i;
    buttons.forEach((b, k) => { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
    panel.setAttribute('aria-labelledby', `tab-${defs[i].id}`);
    clear(panel);
    if (built.has(i)) { panel.append(built.get(i)); return; }
    panel.append(spinner());
    let node;
    try { node = await defs[i].build(); } catch (e) { node = unavailableBox('Données indisponibles', describeError(e)); }
    if (current !== i) return;
    built.set(i, node);
    clear(panel); panel.append(node);
  }
  show(Math.min(start, defs.length - 1));
  return h('div', { class: 'tabs' }, list, panel);
}

export const unavailableBox = (what, why) => h('div', { class: 'unavail' }, h('strong', null, what), why ? h('span', null, why) : null);

// ---------- équipes et matchs ----------
export function crest(team, size = 22) {
  if (!team) return h('span', { class: 'crest ph', style: { width: size + 'px', height: size + 'px' } });
  if (!team.crest) return h('span', { class: 'crest ph', style: { width: size + 'px', height: size + 'px' } }, (team.tla || '').slice(0, 1));
  return h('img', { class: 'crest', src: team.crest, alt: '', loading: 'lazy', width: size, height: size, referrerpolicy: 'no-referrer', onerror: (e) => { e.target.style.visibility = 'hidden'; } });
}

export const teamName = (t) => (t ? t.short || t.name : 'À déterminer');
export const teamLink = (code, t, { long = false } = {}) => (t
  ? h('a', { class: 'tm', href: `#/equipes/${code}/${t.id}` }, crest(t), h('span', null, long ? t.name : teamName(t)))
  : h('span', { class: 'tm' }, crest(null), h('span', null, 'À déterminer')));

const FORM_TITLE = { V: 'Victoire', N: 'Nul', D: 'Défaite' };
export function formChips(form) {
  const f = (form || []).filter(Boolean);
  if (!f.length) return h('span', { class: 'muted' }, '–');
  return h('span', { class: 'form', role: 'img', 'aria-label': 'Derniers résultats : ' + f.map((x) => FORM_TITLE[x]).join(', ') },
    f.map((x) => h('i', { class: 'f' + x, 'aria-hidden': 'true', title: FORM_TITLE[x] }, x)));
}

export function matchState(m) {
  if (isLive(m)) return h('span', { class: 'live-tag' }, m.status === 'PAUSED' ? 'Mi-temps' : 'En cours');
  if (isFinished(m)) return h('span', { class: 'muted' }, m.status === 'AWARDED' ? 'Tapis vert' : 'Terminé');
  if (['POSTPONED', 'SUSPENDED', 'CANCELLED', 'CANCELED'].includes(m.status)) return h('span', { class: 'warn-tag' }, statusFR(m.status));
  return h('span', { class: 'muted' }, fmtTimeOfDay(m.date));
}

export function matchRow(m, code, { day = false, comp } = {}) {
  const score = hasScore(m) && (isFinished(m) || isLive(m));
  return h('a', { class: 'match' + (isLive(m) ? ' is-live' : ''), href: `#/match/${code}/${m.id}`, 'aria-label': `${teamName(m.home)} contre ${teamName(m.away)}` },
    h('span', { class: 'm-when' }, day ? h('small', null, fmtDayShort(m.date)) : null, matchState(m)),
    h('span', { class: 'm-team h' }, h('span', null, teamName(m.home)), crest(m.home)),
    h('span', { class: 'm-score' }, score ? `${m.hs} – ${m.as}` : 'vs'),
    h('span', { class: 'm-team a' }, crest(m.away), h('span', null, teamName(m.away))),
    comp ? h('span', { class: 'm-comp' }, comp) : null);
}

// Charge les données d'une compétition dans un conteneur, avec message clair en cas d'échec.
export function loadInto(ctx, host, build, { code, label } = {}) {
  const c = code || ctx.comp;
  clear(host);
  host.append(spinner(label || 'Chargement des données…'));
  ctx.data(c).then((D) => {
    clear(host);
    if (D.stale && D.warnings && D.warnings.length) {
      host.append(h('p', { class: 'notice' }, `Certaines données (${D.warnings.join(', ')}) n’ont pas pu être actualisées ; les dernières données enregistrées sont affichées.`));
    }
    host.append(build(D));
  }).catch((e) => { clear(host); host.append(errorBox(ctx, e)); });
  return host;
}

export function errorBox(ctx, e) {
  const kind = e && e.kind;
  const needKey = kind === 'nokey' || kind === 'badkey';
  return h('div', { class: 'empty big' },
    h('strong', null, needKey ? 'Une clé d’accès est nécessaire' : 'Les données ne sont pas disponibles'),
    h('p', null, `${describeError(e).replace(/^./, (c) => c.toUpperCase())}. Rien n’est affiché plutôt que des chiffres incertains.`),
    needKey
      ? h('a', { class: 'btn', href: '#/reglages' }, 'Saisir la clé d’accès')
      : h('button', { type: 'button', class: 'btn', onclick: () => ctx.refresh({ force: true }) }, 'Réessayer'));
}

export const num = (v) => (v == null ? '–' : fmtInt(v));
export { outcome };
