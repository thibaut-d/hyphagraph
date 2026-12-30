# Publications des membres de la Fondation Analgesia · 30 décembre 2026

Registre de la collection `fondation-analgesia-20261230`, importée sur algiagraph.com.
Suivi dans `TODO.md`, tâches FA-1 (sources) et FA-2 (relations).
Travaux et scripts : `.temp/analgesia-members/` et `.temp/pain-ma/FA/`.

## Qui a été retenu

56 personnes relevées sur les pages publiques de la Fondation et de ses partenaires,
le 29 et le 30 décembre 2026. Aucun nom n'a été ajouté de mémoire.

| Cercle (`collection_groups`) | Personnes | Source de la liste |
|---|---|---|
| `fondation-analgesia-membres` | Bureau, collège des membres fondateurs, collège des personnes qualifiées, président d'honneur, équipe opérationnelle | [Gouvernance & équipe](https://www.fondation-analgesia.org/equipe-fondation-analgesia/), page rendue le 30 décembre 2026 |
| `fondation-analgesia-conseil-scientifique` | Conseil scientifique international | Page « Notre conseil scientifique » de `institut-analgesia.org`, [copie archivée du 6 mars 2026](https://web.archive.org/web/20260306023248/https://www.institut-analgesia.org/nous-connaitre/notre-conseil-scientifique/). Le site actuel décrit le conseil sans publier ses noms. |
| `fondation-analgesia-laureats` | Lauréats des appels à projets (prix « Starter » SFETD / Analgesia, prix « Douleur et Santé Animale », prix de publication 2026) | Pages « Travaux et prix de recherche » de la SFETD, programmes des congrès SFETD 2024 et 2025, actualités de la Fondation |
| `fondation-analgesia-experts-cites` | Intervenants et spécialistes cités par la Fondation dans ses conférences et ses actualités | Pages de conférences et d'actualités de la Fondation et de l'Institut |

Une publication peut appartenir à plusieurs cercles. `collection_people` porte les
patronymes retenus pour chaque notice.

## Règle d'inclusion

- **Membres de la Fondation** : toutes leurs publications PubMed, y compris hors du champ de la douleur.
- **Conseil scientifique, lauréats, experts cités** : seules leurs publications sur la douleur,
  repérées sur le titre, les descripteurs MeSH ou deux occurrences au moins dans le résumé.

## Identité des auteurs

Une notice n'est retenue que si l'identité est établie : prénom complet imprimé,
ou initiale avec une affiliation connue de la personne, ou coauteurs partagés avec
des notices déjà prouvées. Pour les patronymes courants (Hagiwara, Joly, Kuhn,
Maldonado, Mathieu, Besson, Mallet, Kremer), l'affiliation est exigée en plus du prénom.
Quelques notices ont été vérifiées à la main, équipe et sujet à l'appui.

## Fichiers

- `register.csv` : 1 892 notices retenues, avec le motif d'attribution. `state` vaut
  `created` (1 789) ou `existing` (103, déjà sur le site et laissées intactes).
- `excluded.csv` : 1 716 notices écartées car hors douleur, sans auteur membre, ou homonymes
  tranchés contre l'appartenance.
- `undecided.csv` : 711 notices homonymes non tranchées, donc non importées. Cinq d'entre elles
  sont déjà sur le site au nom d'un autre membre coauteur (8764329, 9535995, 11531168, 11770008
  sous Eschalier ; 11166472 sous Bouhassira et Attal) : seul le crédit reste ouvert, pas le contenu.
- `people.csv` : les 56 personnes, leur cercle et leur volume retenu.
- `deferrals.csv` : une ligne par source à résumé (1 602), avec le lot de rédaction, le nombre
  de relations retenues et, pour chaque résultat laissé hors du graphe, son motif. 223 sources
  n'ont donné aucune relation : protocoles, revues narratives, consensus sans recommandation
  chiffrée, articles de méthode et lettres de chimie. Le lot `g57` (FA-4) ajoute 5 lignes. Les contradictions chiffrées rencontrées
  dans les sources y figurent aussi, avec leurs valeurs concurrentes.

## FA-4 · homonymes douleur tranchés, 30 décembre 2026

Les 59 notices homonymes classées « douleur » par la collecte ont été reprises une à une,
sur les affiliations et les coauteurs imprimés dans PubMed, et sur l'ORCID quand il en existe un.

- **5 retenues et importées** : 26854558, 39069491, 42640264 (Koichi Hagiwara), 28606664
  (Laurent Letrilliart), 19839983 (Marie Besson). Motifs dans `register.csv`.
- **11 écartées** comme homonymes, motif dans `excluded.csv` : 34720926 (Koichi Hagiwara,
  pneumologue à Jichi), 26198018 (C. Mallet, orthopédie pédiatrique Robert-Debré), 28034443
  (N. Moreau, neurologie Pays d'Aix), 20627696 (N. Schinkel, CHU d'Angers), et sept notices de
  Marie-Jo, Marie Thérèse ou M. Besson sans lien avec la pharmacologie clinique genevoise.
- **43 restent indécises** : ce sont des notices anciennes dont PubMed n'imprime ni prénom complet
  ni affiliation, donc la règle d'identité ne peut pas trancher.

Couverture : les 54 patronymes ont été recomptés contre PubMed (`Nom I[au]`). Les écarts sont des
homonymes que la collecte n'avait pas à retenir ; aucune publication d'un membre identifié ne
manquait. Les errata et avis de correction ne sont retenus nulle part dans la collecte.

## Limites

- 182 notices retenues n'ont pas de résumé sur PubMed : elles sont référencées sans texte,
  donc sans relations.
- Le recensement s'arrête au 30 décembre 2026. Il n'y a pas de mise à jour automatique.
- Les pages de la Fondation ne datent pas leurs listes. La composition du conseil
  d'administration et de l'équipe est celle affichée le 30 décembre 2026 ; celle du conseil
  scientifique est celle archivée le 6 mars 2026 et peut avoir changé depuis.
- Trois membres (Karim Kérioui, Pierre Pécoul, Jean-Christophe Kiren) n'ont aucune notice
  PubMed sous ce patronyme. Trois autres (Lionel Tixier, Patrice Chausse, Alban Van Landeghem)
  n'ont que des homonymes non tranchés.
- Les travaux de l'unité Neuro-Dol sans auteur de cette liste ne sont pas inclus ici.
- `collection_people` sur la source porte le patronyme qui a amené la notice, pas tous les membres
  coauteurs. Un seul écart prouvé au 30 décembre 2026 : 19279663 nomme Emmanuel Deval sans le
  créditer. Le champ n'est lu nulle part dans l'application ; la métadonnée en base garde sa valeur
  d'import.
