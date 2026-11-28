// Direct : scores du jour (hier, aujourd'hui, demain) pour les six compétitions.
// L'offre gratuite de football-data.org diffuse les scores avec un léger retard : ce n'est pas du temps réel.

import { h, fmtDay, fmtStamp } from '../util.js';
import { COMPS, loadToday, describeError } from '../api.js';
import { normMatch, isLive } from '../model.js';
import { pageHead, matchRow, errorBox, emptyState } from './common.js';

export function render(ctx) {
  const root = h('div');
  let timer = null;
  let dead = false;
  root.destroy = () => { dead = true; if (timer) clearInterval(timer); };
  root.append(pageHead('Direct', 'Les matchs d’hier, d’aujourd’hui et de demain dans les six compétitions suivies.',
    h('button', { type: 'button', class: 'btn ghost small', onclick: () => load(true) }, 'Actualiser')));
  root.append(h('p', { class: 'notice' }, 'Scores avec un léger retard : l’offre gratuite de football-data.org n’est pas du temps réel. La page se met à jour toute seule chaque minute.'));
  const host = h('div');
  root.append(host);
  let first = true;
  async function load() {
    if (first) host.replaceChildren(h('div', { class: 'loading', role: 'status' }, h('span', { class: 'dot' }), 'Chargement des matchs du jour…'));
    try {
      const r = await loadToday();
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
    if (live.length) wrap.append(h('section', { class: 'card' }, h('h2', null, 'En cours'), h('div', { class: 'matches' }, live.map((m) => matchRow(m, m.comp || '', { comp: nameOf(m.comp) })))));
    const days = new Map();
    ms.filter((m) => !isLive(m)).forEach((m) => { const k = m.date.toDateString(); if (!days.has(k)) days.set(k, []); days.get(k).push(m); });
    for (const [, list] of days) {
      const byComp = new Map();
      list.forEach((m) => { const k = m.comp || '?'; if (!byComp.has(k)) byComp.set(k, []); byComp.get(k).push(m); });
      wrap.append(h('section', { class: 'card' }, h('h2', null, fmtDay(list[0].date)),
        [...byComp].map(([c, arr]) => h('div', { class: 'comp-block' }, h('h3', null, nameOf(c) || 'Autre compétition'), h('div', { class: 'matches' }, arr.map((m) => matchRow(m, c, {})))))));
    }
    wrap.append(h('p', { class: 'note' }, `Dernière mise à jour : ${fmtStamp(t)}.`));
    return wrap;
  }
  load();
  timer = setInterval(() => { if (!document.hidden) load(); }, 60e3);
  return root;
}
const nameOf = (c) => (COMPS.find((x) => x.code === c) || {}).name || '';
