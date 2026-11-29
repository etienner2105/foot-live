// Meilleurs buteurs de la compétition.

import { h } from '../util.js';
import { pageHead, compSelect, loadInto, table, teamLink, unavailableBox } from './common.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Buteurs', 'Classement des meilleurs buteurs de la compétition.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const sc = D.scorers;
    if (!sc || !sc.list.length) return unavailableBox('Buteurs indisponibles', 'La source n’a pas publié de classement des buteurs pour cette compétition, ou pas encore de but.');
    const any = (k) => sc.list.some((x) => x[k] != null);
    return h('section', { class: 'card' }, h('h2', null, `Meilleurs buteurs, ${D.comp.name}`),
      table([
        { label: '#', get: (r, i) => i + 1 },
        { label: 'Joueur', align: 'l', get: (r) => h('span', { class: 'who' }, h('b', null, r.name), r.nat ? h('small', null, r.nat) : null) },
        { label: 'Équipe', align: 'l', get: (r) => (r.team ? teamLink(D.code, r.team) : null) },
        any('played') ? { label: 'Matchs', hide: 'hide-s', get: (r) => r.played } : null,
        { label: 'Buts', cls: 'strong', get: (r) => r.goals },
        any('assists') ? { label: 'Passes', title: 'Passes décisives', hide: 'hide-s', get: (r) => r.assists } : null,
        any('pens') ? { label: 'Pén.', title: 'Buts sur penalty', hide: 'hide-m', get: (r) => r.pens } : null,
      ].filter(Boolean), sc.list, { caption: 'Meilleurs buteurs' }),
      h('p', { class: 'note' }, sc.coverage < 0.98 ? `Classement partiel : buteurs détaillés pour ${Math.round(sc.coverage * 100)} % des matchs avec des buts.` : 'Classement fourni par la source ; les colonnes absentes ne sont pas fournies.'));
  });
  return root;
}
