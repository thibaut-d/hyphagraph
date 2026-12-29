# Publications de Nicolas Authier et de ses missions · 29 décembre 2026

Registre de la collection `authier-20261229`, importée sur algiagraph.com.
Suivi dans `TODO.md`, tâches AUTH-1 (sources) et AUTH-2 (relations).

## Périmètre

| Groupe (`groups`) | Règle d'inclusion |
|---|---|
| `authier` | Publications signées N. Authier, homonymes écartés (PubMed, OpenAlex, HAL) |
| `institut-analgesia` | Au moins un auteur affilié à l'Institut Analgesia |
| `cannabis-medical-france` | Expérimentation française du cannabis médical et usage thérapeutique en France, dont deux comptes rendus de comité de l'ANSM (2026) |
| `ofma` | Observatoire français des médicaments antalgiques |

Une publication peut appartenir à plusieurs groupes.

## Fichiers

- `register.csv` : 231 publications retenues, dont 174 de PubMed. `state` vaut
  `created` (230) ou `existing` (1, PMID 37985188, déjà sur le site et laissée intacte).
- `excluded.csv` : 444 notices écartées, chacune avec son motif.

## Limites

- Au relevé initial du 29 décembre, 58 des 230 sources importées paraissaient sans
  résumé. Quatre avaient en fait un résumé coupé à l'import (PMID 30065649, 32903409,
  33320801, 40470397), rétabli par AUTH-3 et repris dans les lots r et s. Après
  reprise : 150 sources avec relations (1 098), 26 avec un résumé sans relation,
  54 sans résumé, référencées sans relation.
- 261 articles de l'unité Neuro-Dol sans N. Authier ni affiliation à l'Institut
  Analgesia sont écartés, ainsi que 22 tribunes de The Conversation. Ces deux choix
  sont à revoir si le périmètre doit s'élargir.
- Le recensement s'arrête au 29 décembre 2026. Il n'y a pas de mise à jour automatique.
