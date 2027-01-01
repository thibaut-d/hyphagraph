# Cannabis médical par molécule et programmes officiels · 31 décembre 2026

Registre de la collection `cannabis-medical-20261231`, importée sur algiagraph.com.
Suivi dans `TODO.md`, tâche CANN-SRC. Travaux et scripts : `.temp/pain-ma/CANN/` et `.temp/pain-ma/CANN-R/`.

## Contenu

- La collection regroupe 360 sources, dont 347 notices PubMed et 13 documents officiels.
- Les 2 074 relations proviennent de 346 sources. Les 14 autres sont documentaires ou sans résultat extrait.
- [Registre](register.csv) des sources et [résultats différés](deferrals.csv) avec leurs motifs.

Répartition des sources par thème

Douleur 40, programme-royaume-uni 30, psychiatrie 26, epilepsie 23, programme-allemagne 20, cancer 19, securite 19, spasticite 18, sommeil 18, neurologie 17, programme-canada 17, programme-australie 18, programme-etats-unis 13, programme-israel 12, programme-autres-pays 12, addictions 10, programme-danemark 11, recommandations 9, programme-france 9, nausees 7, digestif-autres 7, programme-pays-bas 5.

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

- Pour les articles référencés dans PubMed, l’extraction s’appuie sur les résumés, complétés par la lecture du texte intégral pour les 12 relations de CANN-SRC-5 et les 97 de CANN-SRC-6. Pour les documents officiels, la base conserve des passages sélectionnés dans la langue d’origine. Les vérifications automatisées ne valent pas relecture humaine.
- Tri de 1 038 notices sur le titre et le résumé. La recherche n'est pas une revue systématique.
- Études répétées sur les mêmes patients : enquête allemande, registre britannique, cohorte QUEST, essai australien sur les nausées. Ne pas les additionner.
- Les quatre compléments CANN-SRC-2 documentent des programmes ou des publications institutionnelles. L’import ne leur attribue aucune relation clinique.
- Rapport de la DGS consulté sur la copie de l'association Principes actifs, pas sur le site du ministère.
- Comptes de l'ANSM discordants sur les accidents cardiovasculaires dans le même compte rendu (octobre 2025), donc non saisis.

## Correction de la marque Cesamet

Le 31 décembre 2026 à 13 h 20 à Paris, la marque [Cesamet](https://algiagraph.com/search?q=Cesamet) a été rattachée à la [nabilone](https://algiagraph.com/entities/nabilone), conformément à la [notice FDA, p. 1](https://www.accessdata.fda.gov/drugsatfda_docs/label/2022/018677Orig1s017lbl.pdf#page=1).
Le [reçu de correction](cesamet.json) conserve l’identifiant du terme, les deux rattachements successifs et la référence de l’événement d’audit. Les trois entités et les relations sont restées séparées. La notice américaine sert à identifier la substance. Elle ne détermine pas ses conditions d’accès en France.

## Complément documentaire du 31 décembre 2026

Les [quatre reçus](official-revisions.json) associent chaque notice à sa révision initiale, au passage en langue originale, à son empreinte et à son édition. Le fichier texte conservé contient le titre et le passage avec son repère.

- [France, séance du 24 novembre 2026](https://algiagraph.com/sources/413bd60c-deca-41cb-9a43-072c5d87ef8e). Le passage du compte rendu a été vérifié sur les [sous-titres officiels](https://videos.assemblee-nationale.fr/Datas/an/19749382_6b0594e254f3c/files/hemi_20261124144506_1.srt), segments 882 et 883. La [réponse filmée](https://videos.assemblee-nationale.fr/video.19749382_6b0594e254f3c.2eme-seance--questions-au-gouvernement--relance-et-decentralisation-du-logement-vote-solennel---24-novembre-2026?timecode=6181200) reste consultable pendant la maintenance du site des comptes rendus. La ministre annonce une échéance, sans établir que le décret est paru.
- [Danemark, évaluation de novembre 2024](https://algiagraph.com/sources/2b0b7ac5-47c6-4fd0-a657-568ebc7b6650). Les deux fichiers du Parlement dépendent du même document 1131696. Le chiffre de la page 81 porte sur les ordonnances délivrées.
- [Suisse, rapport MeCanna publié en 2025](https://algiagraph.com/sources/6faf4736-11ad-4f4a-8913-aeaab8656ec4). Les notifications de la page 3 portent sur la période d’août 2022 à juillet 2023. Elles ne mesurent pas la réponse au traitement.
- [Australie, guide de la TGA](https://algiagraph.com/sources/5f46a5c7-a75b-44dd-8c70-f6f5efe4ca2e). La version HTML 1.1 est datée du 28 novembre 2024. Les essais et études observationnelles recensés relèvent de la synthèse initiale de 2017. Son PDF antérieur ne constitue pas un second document dans ce lot.
