# Cannabis médical par molécule et programmes officiels · 31 décembre 2026

Registre de la collection `cannabis-medical-20261231`, importée sur algiagraph.com.
Suivi dans `TODO.md`, tâche CANN-SRC. Travaux et scripts : `.temp/pain-ma/CANN/` et `.temp/pain-ma/CANN-R/`.

## Contenu

- 356 sources : 347 notices PubMed et 9 documents officiels (DGS, ANSM ×3, HAS, BfArM, BAG, NICE, Minnesota).
- 2 074 relations, dont 346 sources avec au moins une relation et 10 sans.
- `register.csv` : une ligne par source. `deferrals.csv` : résultats non saisis, avec le motif.

Par thème : douleur 40, programme-royaume-uni 30, psychiatrie 26, epilepsie 23, programme-allemagne 20, cancer 19, securite 19, spasticite 18, sommeil 18, neurologie 17, programme-canada 17, programme-australie 17, programme-etats-unis 13, programme-israel 12, programme-autres-pays 11, addictions 10, programme-danemark 10, recommandations 9, programme-france 8, nausees 7, digestif-autres 7, programme-pays-bas 5.

## Règles de saisie

- L'agent est la molécule ou le produit étudié (CBD, THC et dronabinol, nabilone, nabiximols, associations THC et CBD, produits à dominante).
  Un terme générique ne sert que si la source mélange les produits ou n'en donne pas la composition.
- Un suivi sans groupe témoin est « incertain ». Cela vaut pour le programme français, l'enquête allemande et les registres.
- Une différence non significative est « neutre ». Pour un effet indésirable, elle ne prouve pas la sécurité. Exception : 35637624, où une marge de non-infériorité prédéfinie est atteinte.
- « Contredit » veut dire significativement moins bien que le comparateur, ou recommandation défavorable (NICE, ASCO), précisée en note.
- Les événements indésirables graves partagent l'entité `adverse-events`. La gravité est dans la portée de la relation.

## Complément en texte intégral · CANN-SRC-5

Le 31 décembre 2026 à 13 h 41 à Paris, 12 relations ont été ajoutées à 5 sources après lecture de l’article en accès libre (PMID 38504198, 34520280, 34695720, 40748522, 42671837). La collection compte alors 1 977 relations, toujours sur 346 sources. Chaque passage porte l’adresse PMC et l’emplacement dans l’article.

Sur 16 textes lus, ces cinq-là donnaient une valeur exploitable. Les incohérences restantes figurent dans l’article lui-même et restent dans `deferrals.csv`.

## Second complément en texte intégral · CANN-SRC-6

Le 31 décembre 2026 à 16 h 13 à Paris, 97 relations ont été ajoutées à 17 sources déjà présentes. La collection compte alors 2 074 relations, toujours sur 346 sources. Sur 24 articles retenus, 22 étaient disponibles en entier et 17 donnaient des résultats exploitables.

- 42 relations viennent du tableau 3 de la méta-analyse PMID 35982439, par molécule (dronabinol, nabilone, CBD, nabiximols). Les lignes reposant sur un seul essai et les lignes de rétention ne sont pas saisies.
- 62 relations sont non significatives, 25 favorables à l’énoncé, 10 sans test ou sans groupe témoin. Un résultat non significatif ne prouve pas une absence d’effet.
- Le comparateur est une entité (`placebo` ou `active-controls`) pour les effets indésirables et l’essai PMID 39151115. Dose, date et mesure entrent dans l’identité du constat quand un article en donne plusieurs.
- Essai PMID 39151115 : gélules de 2,5 mg de THC et 2,5 mg de CBD, nombre ajusté par les participants. Ce n’est pas une posologie recommandée.

## Limites

- Extraction faite à partir des résumés pour PubMed et de passages choisis pour les rapports. Aucun texte intégral lu, aucune relecture humaine.
- Tri de 1 038 notices sur le titre et le résumé. La recherche n'est pas une revue systématique.
- Études répétées sur les mêmes patients : enquête allemande, registre britannique, cohorte QUEST, essai australien sur les nausées. Ne pas les additionner.
- Non récupérés : compte rendu de l'Assemblée nationale du 24 novembre 2026 (site hors ligne le 31 décembre), évaluation danoise de 2024, rapport suisse MeCanna 2022-2023, guide australien de la TGA.
- Rapport de la DGS consulté sur la copie de l'association Principes actifs, pas sur le site du ministère.
- Comptes de l'ANSM discordants sur les accidents cardiovasculaires dans le même compte rendu (octobre 2025), donc non saisis.
