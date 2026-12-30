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

- `register.csv` : 1 887 notices retenues, avec le motif d'attribution. `state` vaut
  `created` (1 784) ou `existing` (103, déjà sur le site et laissées intactes).
- `excluded.csv` : 1 705 notices écartées car hors douleur et sans auteur membre.
- `undecided.csv` : 727 notices homonymes non tranchées, donc non importées.
- `people.csv` : les 56 personnes, leur cercle et leur volume retenu.
- `deferrals.csv` : une ligne par source à résumé (1 602), avec le lot de rédaction, le nombre
  de relations retenues et, pour chaque résultat laissé hors du graphe, son motif. 223 sources
  n'ont donné aucune relation : protocoles, revues narratives, consensus sans recommandation
  chiffrée, articles de méthode et lettres de chimie. Les contradictions chiffrées rencontrées
  dans les sources y figurent aussi, avec leurs valeurs concurrentes.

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
