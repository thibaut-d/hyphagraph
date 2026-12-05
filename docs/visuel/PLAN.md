# Section « À propos » — plan

Visual documentation inside the platform. Few words, one drawing per idea, the "why" first.
Audience: researchers, clinicians, funders, curious patients. No technical jargon.

## Pages (route → content)

| # | Route | Titre | Message en une phrase | Schéma principal |
|---|-------|-------|-----------------------|------------------|
| 1 | `/about` | Pourquoi {site} | Beaucoup d'études, des conclusions qui perdent leurs conditions : on garde chaque résultat entier. | Nuage de publications → un résultat avec ses 5 rôles + piège « une phrase » (Assis 2006) + 3 règles |
| 2 | `/about/how-it-works` | Comment ça marche | De la publication à la fiche, en 4 étapes, en gardant toujours la source. | Frise Importer → Extraire → Calculer → Lire, retour vers l'article |
| 3 | `/about/reading` | Lire une fiche | Vue d'ensemble, synthèse, désaccords, preuves : quatre niveaux de lecture. | Maquette annotée d'une fiche, chemin conclusion → résultat → article |
| 4 | `/about/scores` | Comprendre un score | Le score dit le sens des résultats, la confiance leur poids, le désaccord leur opposition. | Balance de votes pondérés, 3 jauges, « ce que le score n'est pas » |
| 5 | `/about/data` | D'où viennent les données | Publications importées, extraction par IA, limites connues. | Compteurs en direct, entonnoir PubMed → corpus → relations, encadré limites |
| 6 | `/about/project` | Le projet et la suite | HyphaGraph est le moteur, {site} son application à la douleur ; prochaine étape : un pilote. | Trois usages (revue, signaux faibles, hypothèses), liens code / contact |
| 7 | `/about/patients` | Pour les patients | Le site aide à comprendre la recherche, pas à choisir un traitement. | Ce qu'on trouve, ce que le site ne fait pas, 3 étapes (chercher, comparer la population, en parler au médecin) |

## Chapitre « Pour aller plus loin » (avancé)

Deux chapitres sous /about, choisis par un sélecteur au-dessus des onglets : « L'essentiel » (pages 1–7) et « Pour aller plus loin ».

| # | Route | Titre | Message | Contenu |
|---|-------|-------|---------|---------|
| A1 | `/about/methods` | Du RAG à l'hypergraphe | Passage, lien ou résultat complet : le choix décide de ce qu'on peut vérifier. | RAG, recherche par ressemblance (MedRAG), Web, GraphRAG, triplets / graphe de propriétés / nœud intermédiaire, hyperarête et chiffres HyperGraphRAG (tableau 2, Médecine, Overall : 27,90 / 17,60 / 35,35), protocole de test |
| A2 | `/about/hypergraph` | Comprendre l'hypergraphe | Un résultat = une hyperarête ; un calcul = des règles écrites. | Modèle (sommets, hyperarêtes, rôles, sources, nature des énoncés), rôles requis par type, clé d'une affirmation et catégories de comparateur, vote (formules + exemple chiffré), revues groupées, sous-types / sous-groupes / domaines, traçabilité, limites ; chaque règle renvoie au code |

Références externes vérifiées le 2026-12-05 (titres, DOI, chiffres). Le diaporama ChatGPT indiquait 39,27 pour HyperGraphRAG : faux, la valeur publiée est 35,35.

Onglets courts (Pourquoi / Fonctionnement / Lire une fiche / Scores / Données / Le projet / Patients) pour tenir sans défilement sur un portable. Accès depuis l'accueil : bouton « Pourquoi {site} ? » et lien patients.

## Shared layout

- Left: short sub-navigation of the 6 pages (tabs on mobile); bottom of each page: « Page suivante ».
- Each page: title stating the point, ≤ 40 words of text per block, an inline SVG drawing per block.
- Same colours per role everywhere: population violet, intervention green, comparator orange, measure magenta, timing blue.
- Bilingual FR / EN through i18n (`about.*` keys), site name from `siteDisplayName`.
- Live figures (sources, relations, entities) fetched from the API, never hard-coded.
- Entry points: an « À propos » item in the sidebar (public section), and a link on the home page.

## Build order

1. Scaffold: routes, sidebar item, shared layout, i18n keys. Page 1 « Pourquoi » (content already drafted in `01-pourquoi.html`).
2. Pages 2 and 3.
3. Pages 4 and 5.
4. Page 6. Then: unit tests, e2e smoke (each page renders in FR and EN, no horizontal scroll at 390 px), release.
