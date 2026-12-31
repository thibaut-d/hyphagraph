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

- `register.csv` : 1 905 notices retenues, avec le motif d'attribution. `state` vaut
  `created` (1 802) ou `existing` (103, déjà sur le site et laissées intactes). Quatre lignes
  portent une double attribution Eschalier|Caussade et une cinquième (11166472) porte
  Bouhassira|Attal|Benhaiem.
- `excluded.csv` : 1 794 notices écartées car hors douleur, sans auteur membre, ou homonymes
  tranchés contre l'appartenance.
- `undecided.csv` : 615 notices homonymes non tranchées, donc non importées. 607 d'entre elles
  échouent au test douleur enregistré et sortent donc du périmètre de leur cercle
  (conseil, lauréats, experts cités), quelle que soit l'identité : leur sort ne changera pas.
  Restent 6 notices du cercle `membre`, où le périmètre est toutes les publications (FA-6), et
  2 notices douleur de lauréats ou d'experts cités (FA-7).
- `people.csv` : les 56 personnes, leur cercle et leur volume retenu.
- `deferrals.csv` : une ligne par source à résumé (1 602), avec le lot de rédaction, le nombre
  de relations retenues et, pour chaque résultat laissé hors du graphe, son motif. 223 sources
  n'ont donné aucune relation : protocoles, revues narratives, consensus sans recommandation
  chiffrée, articles de méthode et lettres de chimie. Les lots `g57` (FA-4), `g58` (FA-5),
  `g59` (FA-6) et `g60` (FA-7) ajoutent 5, 3, 6 et 4 lignes. Les contradictions chiffrées rencontrées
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
- **43 restaient indécises** après la première passe. Une seconde passe (FA-5, 31 décembre) en a
  tranché 25 de plus : **3 retenues** (1656018, 7996542, 10782691, François Caussade, membre, par
  chaîne de coauteurs avec ses notices prouvées au laboratoire UPSA/Carpibem de Rueil-Malmaison)
  et **22 écartées** sur une identification positive d'une autre personne : les 10 notices Kremer
  (M. J. Kremer infirmier anesthésiste à Chicago, M. Kremer chirurgien à Bochum puis à Francfort,
  et quatre notices de 1945 à 1982, jusqu'à 68 ans avant la première publication documentée de la
  personne), quatre notices Kuhn (équipe new-yorkaise de Steinbrocker en 1953, trois notices
  autrichiennes signées Kühn), les quatre notices Joly (néphrologie à Necker et Synthélabo, alors
  que le membre exerce au Centre Jean Perrin de Clermont-Ferrand), les trois notices Picard
  (Université de Montréal, Phytronix Québec) et la notice Duclos de 1968.
- **FA-6, 31 décembre** : passe sur le cercle `membre`, où le périmètre est *toutes* les
  publications et pas seulement celles sur la douleur. Les 67 notices indécises de ce cercle ont
  été tranchées à 61. **10 retenues pour François Caussade** : 6 importées (7628824, 7954914,
  8057285, 8098641, 8487256, 9031754), toutes aux Laboratoires UPSA ou chez Carpibem à
  Rueil-Malmaison, affiliation prouvée par les trois notices retenues en FA-5 ; et 4 déjà au
  registre sous Eschalier (8764329, 9535995, 11531168, 11770008), dont la ligne porte désormais
  l'attribution double. **51 écartées** : les 23 notices Van Landeghem (A. A. van Landeghem,
  chimie clinique aux Pays-Bas de 1981 à 1999 ; A. Van Landeghem, imagerie à Gand de 2010 à 2013),
  les 20 notices Tixier (L. Tixier, pédiatrie parisienne de 1946 à 1963 ; L. Tixier,
  anatomopathologie à Clermont-Ferrand et Lyon), les 3 notices Chausse (P. Chausse, LAPSCO et
  météorologie physique), les 4 notices Ducki (S. Ducki, hygiène hospitalière à Nancy puis
  Grenoble) et 20800217 (R. Eschalier, cardiologie à Vichy). Lionel Tixier, Patrice Chausse et
  Alban Van Landeghem n'ont aucune publication sous leur patronyme, ce qui rend l'identification
  d'une autre personne décisive. **6 notices de membres restent indécises** : les deux notices
  Eschalier sans affiliation ni coauteur partagé (7194072 en 1980, 21549908 en 2011 ; vérifié,
  aucune autre cosignature avec Perriot, Gachon ou Payard dans PubMed) et les quatre notices
  Bouhassira du laboratoire de Steriade à l'Université Laval (1988-1990) : le même initiale et un
  champ voisin, mais ses notices prouvées de ces années sont toutes à l'INSERM U161 à Paris avec
  Le Bars et Villanueva, sans coauteur commun. Non forcées dans un sens ou dans l'autre.
- **FA-7, 31 décembre** : passe sur les 12 notices indécises des cercles `laureat` et `cite` qui
  passent le test douleur enregistré. **5 retenues** : 16098664 et 19117776 (Marie Besson, pendant
  sa bourse à la Pain Clinic du Bristol Royal Infirmary, étape de parcours confirmée par l'UNIGE
  et l'EACPT ; la seconde par les coauteurs Pickering, Chizh et Brook), 2118945 et 2825909
  (Joël Bockaert : Homburger cosigne 48 de ses notices et Premont 17, tous deux sur la première ;
  la seconde est montpelliéraine, sur l'adénylate cyclase, et PubMed ne connaît aucun autre
  Bockaert J), et 11166472, déjà sur le site sous Bouhassira et Attal, dont la ligne porte
  désormais Benhaiem : PubMed ne compte que deux notices Benhaiem JM, toutes deux sur l'hypnose
  clinique, et l'affiliation imprimée est le centre de la douleur d'Ambroise-Paré où il est
  praticien attaché. **5 écartées** : 10672625 (Philip Kuhn, historien de la psychanalyse),
  16001069 (Morgane Besson, Institut Pasteur) et les trois notices de radiologie tourangelle
  signées M. Besson. **2 laissées indécises** : 10967647, note suisse isolée sur la fibromyalgie,
  et 10740050, notice d'ophtalmologie pédiatrique parisienne, faute d'avoir pu identifier
  positivement une autre personne.
- **Attributions partagées propagées en base** : les cinq notices déjà importées sous un autre
  patronyme (8764329, 9535995, 11531168, 11770008, 11166472) portent maintenant le second nom
  dans `collection_people` de leur révision de source, et non plus seulement dans ce registre.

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
