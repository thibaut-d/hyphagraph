# Douleurs chroniques et diagnostic · PubMed, 21 décembre 2026

Ce registre fixe le périmètre documentaire de la recherche sur le graphe
de référence d’[AlgiaGraph](https://algiagraph.com/sources). Il sert à retrouver
les publications examinées, y compris les résultats écartés. Le suivi des travaux
reste dans [TODO.md](../../../TODO.md#chronic-pain-meta-analyses--21-december-2026).

## Choix des affections

Le point de départ est le groupe des [dix affections douloureuses qui se
chevauchent](https://pmc.ncbi.nlm.nih.gov/articles/PMC13390051/). Plusieurs peuvent
coexister chez une même personne. Cette sélection inclut des syndromes cliniques
et des tableaux douloureux dont la cause peut être difficile à identifier.
Elle ne constitue ni un classement par fréquence, ni un outil de diagnostic.

Cinq groupes complètent la recherche en raison de difficultés de repérage ou
de diagnostic différentiel. La [spondyloarthrite axiale](https://www.nice.org.uk/guidance/NG65/chapter/Recommendations)
peut être confondue avec une lombalgie mécanique. Une
[neuropathie des petites fibres](https://pubmed.ncbi.nlm.nih.gov/30289758/)
peut s’accompagner d’études de conduction nerveuse normales.
Le [syndrome douloureux régional complexe](https://www.nhs.uk/conditions/complex-regional-pain-syndrome/diagnosis/)
ne se confirme pas par un test unique. L’[hypermobilité symptomatique](https://www.ncbi.nlm.nih.gov/sites/books/NBK1279/)
nécessite une distinction entre plusieurs diagnostics. L’[adénomyose](https://pubmed.ncbi.nlm.nih.gov/40287215/)
peut passer inaperçue du fait de la diversité des présentations et des critères
d’imagerie. L’[endométriose](https://www.who.int/fr/news-room/fact-sheets/detail/endometriosis)
et l’adénomyose sont suivies séparément.

## Méthode de recherche

[queries.json](queries.json) donne la requête exacte, sa traduction par PubMed,
l’horodatage UTC et le nombre de résultats pour chacun des 15 groupes.
Les 30 appels ESearch ont été contrôlés par comparaison du nombre annoncé
avec les PMID distincts reçus. Les notices XML ont ensuite été récupérées
par lots de 100 avec EFetch. Chaque liste de réponse a été rapprochée des
identifiants demandés. Il n’y a pas de seuil de pertinence limité aux 60
premières réponses, ni de restriction d’année, d’âge ou de langue.

- `broad` recherche les termes dans le titre ou le résumé et, selon le groupe,
  les descripteurs MeSH. La recherche combine le type de publication et
  des variantes de « meta-analysis » dans le titre.
- `main` cible le titre ou le sujet MeSH principal. Des résultats complémentaires
  sont retenus lorsque des abréviations, des variantes terminologiques ou un
  sous-groupe explicite justifient le rapprochement.
- [screening.csv](screening.csv) contient un PMID par ligne. Les groupes sont
  séparés par `|`. La colonne `retained_topics` est vide hors sélection.
  `alias_pmid` signale un identifiant différent déjà présent pour le même DOI.
  Les versions successives d’une revue qui ont des DOI différents restent
  distinctes. Elles peuvent réutiliser les mêmes essais.
- Les travaux sur toutes les dimensions des affections sont recherchés.
  Par exemple, la recherche sur l’endométriose inclut les travaux sur la
  fertilité. La rubrique des petites fibres inclut des altérations objectivées
  sans diagnostic de neuropathie. Le rattachement à une rubrique n’établit
  aucune relation médicale.

## Lecture du registre

| Valeur de `screen` | Notices | Interprétation |
|---|---:|---|
| `indexed` | 2 415 | Type PubMed Meta-Analysis ou Network Meta-Analysis, avec résumé et sujet retenu |
| `title_quantitative` | 434 | Titre explicite et vocabulaire quantitatif dans le résumé, attribution à vérifier |
| `title_screened` | 46 | Candidats supplémentaires après seconde lecture des titres et extraits de résumés |
| `secondary` | 719 | Mention secondaire ou pertinence du sous-groupe à établir |
| `publication_type` | 262 | Protocole, lettre, commentaire, correction ou autre type à vérifier |
| `ambiguous` | 28 | Sigle ambigu ou risque de confusion avec une autre affection |
| `no_abstract` | 22 | Texte insuffisant pour l’extraction |
| `editorial_alert` | 19 | Alerte éditoriale, notice de retrait ou publication retirée |
| `title_review` | 18 | Type incertain ou synthèse de synthèses |
| `animal` | 5 | Travaux chez l’animal |
| `preprint` | 4 | Prépublication |
| `concern_rescinded` | 1 | Publication existante dont [la revue a levé l’alerte](https://pubmed.ncbi.nlm.nih.gov/32139370/) |

Les trois premières lignes forment le corpus documentaire. La classification
est un tri. Même le type attribué par PubMed ne garantit pas une combinaison
quantitative effective. Les résumés des PMID 18646078, 27723170, 28990665,
34627209 et 38029775 signalent explicitement l’absence de regroupement.
Le graphe conserve leur indexation et indique `review_quality.meta_analysis=false`.
Le PMID 27849389 présente les résultats du PMID 23284879. Les deux notices
n’apportent pas deux ensembles indépendants d’essais.

## Contrôle des relations

La source est rapprochée par PMID, puis par DOI normalisé. Le PMID 42489003
renvoie à la source déjà enregistrée sous 42289384 pour le DOI 10.2196/90289.
Les nouveaux documents sont identifiés par `pain_ma_run=pubmed-20261221`.
Les résumés complétés ont une nouvelle révision avec
`pubmed_text_restored=pubmed-20261221`. Les documents médicaux sont les
titres et résumés de PubMed. Les textes intégraux n’ont pas été dépouillés.

La couverture relationnelle compte les sources ayant au moins une relation
non rejetée avec une révision courante confirmée. Les extractions en attente
sont suivies à part. L’extraction initiale privilégie les recouvrements entre
affections, la démarche diagnostique et les résultats des résumés restaurés.
Les passages et les rôles sont contrôlés par les services du backend. Le
statut `auto_verified` ne vaut pas relecture humaine. Ne pas additionner
les nombres par affection, les résultats de sous-groupes ou les essais
réutilisés dans plusieurs revues.

Pour reproduire le rapprochement, repartir des PMID du registre, appliquer
les alias, puis consulter la révision courante de chaque source et ses
relations par `source_id`. Pour actualiser la recherche, relancer les
requêtes avec ESearch, comparer les ensembles de PMID et examiner tout
changement d’indexation, de version ou de statut éditorial avec EFetch.
Un nouvel instantané doit conserver l’original. Ce registre n’est pas un
fichier de thèmes à passer directement à `scripts/ingest.py`.
