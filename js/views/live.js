// Direct : scores du jour (hier, aujourd'hui, demain) pour les six compétitions.
// Les scores viennent d'ESPN et sont relevés toutes les minutes : ce n'est pas un flux en temps réel.

import { h, fmtDay, fmtStamp } from '../util.js';
import { COMPS, loadToday, describeError } from '../api.js';
import { normMatch, isLive } from '../model.js';
import { pageHead, matchRow, errorBox, emptyState, crest, teamName } from './common.js';
import { detailCards } from './matches.js';
import { statusFR, hasScore, isFinished } from '../model.js';

let lastToday = null;

export function render(ctx, args = []) {
  if (args.length >= 2) return detail(ctx, args[0], +args[1]);
  const root = h('div');
  let timer = null;
  let dead = false;
  root.destroy = () => { dead = true; if (timer) clearInterval(timer); };
  root.append(pageHead('Direct', 'Les matchs d’hier, d’aujourd’hui et de demain dans les six compétitions suivies.',
    h('button', { type: 'button', class: 'btn ghost small', onclick: () => load(true) }, 'Actualiser')));
  root.append(h('p', { class: 'notice' }, 'Les scores sont relevés toutes les minutes : ils peuvent avoir quelques instants de retard sur le terrain.'));
  const host = h('div');
  root.append(host);
  let first = true;
  async function load() {
    if (first) host.replaceChildren(h('div', { class: 'loading', role: 'status' }, h('span', { class: 'dot' }), 'Chargement des matchs du jour…'));
    try {
      const r = await loadToday();
      lastToday = r;
      if (dead) return;
      first = false;
      const ms = r.rows.map((x) => normMatch(x, r.teams)).sort((a, b) => a.date - b.date);
      host.replaceChildren(paint(ms, r.t));
    } catch (e) {
      if (dead) return;
      if (first) host.replaceChildren(errorBox(ctx, e));
      else host.prepend(h('p', { class: 'notice error' }, `Actualisation impossible (${describeError(e)}). Les derniers scores reçus restent affichés.`));
    }
  }
  function paint(ms, t) {
    const wrap = h('div');
    if (!ms.length) { wrap.append(emptyState('Aucun match', 'Aucun match des six compétitions n’est programmé entre hier et demain.')); }
    const live = ms.filter(isLive);
    if (live.length) wrap.append(h('section', { class: 'card' }, h('h2', null, 'En cours'), h('div', { class: 'matches' }, live.map((m) => matchRow(m, m.comp || '', { comp: nameOf(m.comp), base: '#/direct' })))));
    const days = new Map();
    ms.filter((m) => !isLive(m)).forEach((m) => { const k = m.date.toDateString(); if (!days.has(k)) days.set(k, []); days.get(k).push(m); });
    for (const [, list] of days) {
      const byComp = new Map();
      list.forEach((m) => { const k = m.comp || '?'; if (!byComp.has(k)) byComp.set(k, []); byComp.get(k).push(m); });
      wrap.append(h('section', { class: 'card' }, h('h2', null, fmtDay(list[0].date)),
        [...byComp].map(([c, arr]) => h('div', { class: 'comp-block' }, h('h3', null, nameOf(c) || 'Autre compétition'), h('div', { class: 'matches' }, arr.map((m) => matchRow(m, c, { base: '#/direct' })))))));
    }
    wrap.append(h('p', { class: 'note' }, `Dernière mise à jour : ${fmtStamp(t)}.`));
    return wrap;
  }
  load();
  timer = setInterval(() => { if (!document.hidden) load(); }, 60e3);
  return root;
}
const nameOf = (c) => (COMPS.find((x) => x.code === c) || {}).name || '';

// Fiche d'un match du jour : buts, cartons, compositions et statistiques fournis par ESPN quand ils existent.
function detail(ctx, code, id) {
  const root = h('div');
  const host = h('div', { class: 'stack' });
  root.append(host);
  (async () => {
    try {
      const r = lastToday || await loadToday();
      lastToday = r;
      const row = r.rows.find((x) => x.id === id);
      if (!row) { host.append(emptyState('Match introuvable', 'Il n’est plus dans les matchs du jour.', h('a', { class: 'btn ghost', href: '#/direct' }, 'Retour au direct'))); return; }
      const m = normMatch(row, r.teams);
      const score = hasScore(m);
      host.append(pageHead(`${teamName(m.home)} – ${teamName(m.away)}`, nameOf(code), h('a', { class: 'btn ghost small', href: '#/direct' }, 'Tous les matchs du jour')),
        h('section', { class: 'card scoreboard' },
          h('div', { class: 'sb-team' }, crest(m.home, 56), h('b', null, m.home ? m.home.name : 'À déterminer')),
          h('div', { class: 'sb-mid' }, h('span', { class: 'sb-score' }, score ? `${m.hs} – ${m.as}` : '–'), h('span', { class: 'sb-state' }, isLive(m) ? h('span', { class: 'live-tag' }, statusFR(m.status)) : statusFR(m.status))),
          h('div', { class: 'sb-team' }, crest(m.away, 56), h('b', null, m.away ? m.away.name : 'À déterminer'))),
        detailCards({ code }, m));
    } catch (e) { host.append(errorBox(ctx, e)); }
  })();
  return root;
}
