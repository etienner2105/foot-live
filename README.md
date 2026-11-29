# Foot Live

Application web (installable) de suivi du football : tableau de bord, classements, matchs, scores du jour, équipes, buteurs, statistiques, comparateur d'équipes et actualités, pour la Ligue 1, la Premier League, la Liga, la Serie A, la Bundesliga et la Ligue des champions.

Site statique hébergé avec GitHub Pages (Settings → Pages → branche `main`, dossier `/`).

## Comment arrivent les données

- **Classements, calendriers, résultats, buteurs** : un workflow GitHub Actions (`.github/workflows/update-data.yml`) appelle [football-data.org](https://www.football-data.org/) toutes les 30 minutes et enregistre le résultat dans `data/*.json`. L'application lit ces fichiers. La clé API est dans le secret de dépôt `FD_KEY` (Settings → Secrets and variables → Actions) : elle n'apparaît jamais dans le site.
- **Scores du jour et détail des matchs en cours** (page Direct) : API publique d'ESPN, appelée directement par le navigateur, sans clé, toutes les minutes.

Premier lancement : après avoir créé le secret `FD_KEY`, ouvrir l'onglet Actions, choisir « Mettre à jour les données » puis « Run workflow ».

Rien n'est inventé : quand une source ne fournit pas une donnée, la page l'indique.

## Limites

- L'offre gratuite de football-data.org ne fournit pas les compositions ni les statistiques de match.
- La page Direct n'est pas du temps réel strict (relevé chaque minute).
- Les actualités sont des résumés construits à partir des scores, avec des liens vers les sites officiels.

## Structure

`index.html`, `css/app.css`, `js/` (modules ES), `scripts/fetch.mjs` (récupération des données), `data/` (fichiers générés), `sw.js` (hors ligne), `manifest.webmanifest`.
