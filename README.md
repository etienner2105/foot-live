# Foot Live

Application web (installable) de suivi du football : tableau de bord, classements, matchs, scores du jour, équipes, buteurs, statistiques, comparateur d'équipes et actualités, pour la Ligue 1, la Premier League, la Liga, la Serie A, la Bundesliga et la Ligue des champions.

Site statique : aucun serveur, aucune compilation, aucune clé ni compte. Hébergé avec GitHub Pages (Settings → Pages → branche `main`, dossier `/`).

## Données

Source : l'API publique d'ESPN (calendriers, scores, classements, buts et cartons des matchs). C'est une interface non documentée officiellement : elle peut changer sans préavis. Quand une donnée n'est pas fournie, la page l'indique au lieu de la remplir.

- Les buteurs sont calculés en additionnant les buts relevés dans les matchs ; un avertissement signale quand le détail est incomplet.
- Le classement domicile / extérieur est recalculé à partir des scores.
- La forme (5 derniers matchs) et toutes les statistiques sont calculées à partir des scores.
- La page « Direct » relève les scores chaque minute : ce n'est pas un flux en temps réel.
- Les actualités sont des résumés construits à partir des scores, avec des liens vers les sites officiels.

## Structure

`index.html`, `css/app.css`, `js/` (modules ES : `api`, `model`, `charts`, `util`, `views/*`), `sw.js` (hors ligne), `manifest.webmanifest`.
