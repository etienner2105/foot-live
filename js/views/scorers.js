// Meilleurs buteurs : somme des buts détaillés dans les matchs de la compétition.

import { h } from '../util.js';
import { pageHead, compSelect, loadInto, table, teamLink, unavailableBox } from './common.js';

export function render(ctx) {
  const root = h('div');
  root.append(pageHead('Buteurs', 'Classement des buteurs, calculé à partir des buts relevés match par match.', compSelect(ctx)));
  const host = h('div');
  root.append(host);
  loadInto(ctx, host, (D) => {
    const sc = D.scorers;
    if (!sc || sc.coverage < 0.5) return unavailableBox('Buteurs indisponibles', 'Le détail des buteurs n’est pas fourni pour cette compétition, ou pas encore de but.');
    const wrap = h('section', { class: 'card' }, h('h2', null, `Meilleurs buteurs, ${D.comp.name}`));
    if (sc.coverage < 0.98) wrap.append(h('p', { class: 'notice' }, `Classement partiel : les buteurs ne sont détaillés que pour ${Math.round(sc.coverage * 100)} % des matchs avec des buts. Certains totaux peuvent être sous-estimés.`));
    wrap.append(table([
      { label: '#', get: (r, i) => i + 1 },
      { label: 'Joueur', align: 'l', get: (r) => h('b', null, r.name) },
      { label: 'Équipe', align: 'l', get: (r) => (r.team ? teamLink(D.code, r.team) : null) },
      { label: 'Buts', cls: 'strong', get: (r) => r.goals },
      { label: 'Dont pén.', hide: 'hide-s', title: 'Buts sur penalty', get: (r) => r.pens },
    ], sc.list, { caption: 'Meilleurs buteurs' }),
    h('p', { class: 'note' }, 'Les buts contre son camp ne sont pas comptés. Les passes décisives ne sont pas fournies.'));
    return wrap;
  });
  return root;
}
