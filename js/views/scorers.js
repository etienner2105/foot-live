// Meilleurs buteurs : somme des buts détaillés dans les matchs de la compétition.

import { h } from '../util.js';
import { loadPlayers, describeError } from '../api.js';
import { pageHead, compSelect, loadInto, table, teamLink, unavailableBox } from './common.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Buteurs', 'Classement des buteurs, calculé à partir des buts relevés match par match.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const page = h('div', { class: 'stack' });
    page.append(scorersCard(D), playersCard(D));
    return page;
  });
  return root;
}

function playersCard(D) {
  const box = h('section', { class: 'card' }, h('h2', null, 'Statistiques par joueur'),
    h('div', { class: 'loading', role: 'status' }, h('span', { class: 'dot' }), 'Chargement…'));
  loadPlayers(D.code).then((r) => {
    box.replaceChildren(h('h2', null, 'Statistiques par joueur'));
    if (!r.rows.length) { box.append(unavailableBox('Statistiques par joueur indisponibles', 'La source n’a renvoyé aucune statistique de joueur pour cette compétition (passes décisives, matchs joués, cartons).')); return; }
    const cols = [['g', 'Buts'], ['a', 'Passes'], ['p', 'Matchs'], ['y', 'Jaunes'], ['r', 'Rouges']].filter(([k]) => r.rows.some((x) => x.st[k] != null));
    const sorts = cols.filter(([k]) => ['g', 'a'].includes(k));
    let by = sorts.length ? sorts[0][0] : cols[0][0];
    const body = h('div');
    const paint = () => {
      const rows = r.rows.slice().sort((x, y) => (y.st[by] || 0) - (x.st[by] || 0)).slice(0, 25);
      body.replaceChildren(table([
        { label: '#', get: (_, i) => i + 1 },
        { label: 'Joueur', align: 'l', get: (x) => h('span', { class: 'who' }, h('b', null, x.name), x.team ? h('small', null, x.team) : null) },
        ...cols.map(([k, l]) => ({ label: l, cls: k === by ? 'strong' : '', get: (x) => (x.st[k] == null ? null : x.st[k]) })),
      ], rows, { caption: 'Statistiques par joueur' }));
    };
    if (sorts.length > 1) {
      const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Trier par' }, sorts.map(([k, l]) => {
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': k === by ? 'true' : 'false' }, l);
        b.addEventListener('click', () => { by = k; seg.querySelectorAll('button').forEach((y) => y.setAttribute('aria-checked', y === b ? 'true' : 'false')); paint(); });
        return b;
      }));
      box.append(seg);
    }
    box.append(body, h('p', { class: 'note' }, 'Statistiques fournies par la source, limitées aux joueurs qu’elle renvoie (les 100 premiers). Les colonnes absentes ne sont pas fournies.'));
    paint();
  }).catch((e) => { box.replaceChildren(h('h2', null, 'Statistiques par joueur'), unavailableBox('Statistiques par joueur indisponibles', `La source ne les fournit pas pour le moment (${describeError(e)}).`)); });
  return box;
}

function scorersCard(D) {
  {
    const sc = D.scorers;
    if (!sc || sc.coverage < 0.5) return h('section', { class: 'card' }, h('h2', null, `Meilleurs buteurs, ${D.comp.name}`), unavailableBox('Buteurs indisponibles', 'Le détail des buteurs n’est pas fourni par les matchs de cette compétition.'));
    const wrap = h('section', { class: 'card' }, h('h2', null, `Meilleurs buteurs, ${D.comp.name}`));
    if (sc.coverage < 0.98) wrap.append(h('p', { class: 'notice' }, `Classement partiel : les buteurs ne sont détaillés que pour ${Math.round(sc.coverage * 100)} % des matchs avec des buts. Certains totaux peuvent être sous-estimés.`));
    wrap.append(table([
      { label: '#', get: (r, i) => i + 1 },
      { label: 'Joueur', align: 'l', get: (r) => h('b', null, r.name) },
      { label: 'Équipe', align: 'l', get: (r) => (r.team ? teamLink(D.code, r.team) : null) },
      { label: 'Buts', cls: 'strong', get: (r) => r.goals },
      { label: 'Dont pén.', hide: 'hide-s', title: 'Buts sur penalty', get: (r) => r.pens },
    ], sc.list, { caption: 'Meilleurs buteurs' }),
    h('p', { class: 'note' }, 'Les buts contre son camp ne sont pas comptés.'));
    return wrap;
  }
}
