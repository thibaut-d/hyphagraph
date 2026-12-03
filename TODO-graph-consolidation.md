# Consolidation du graphe — entités composites

Chantier lié depuis `TODO.md`. Format : `docs/PLANNING_GUIDE.md`. Cocher chaque
item dès qu'il est fait.

## Problème

Des faits sont figés dans le nom des entités au lieu d'être assemblés dans les
hyperarêtes : `chronic-low-back-pain`, `postoperative-opioid-consumption`,
`aquatic-physical-therapy`, `serious-adverse-effects`… Le même fait existe alors
sous plusieurs noms, les affirmations ne s'additionnent pas, et l'inférence
(« la somme ») est fragmentée.

Mesure du 2026-12-03 sur la base de production (lecture seule) :
- 2 892 entités actives ; **729** ont un slug « modificateur(s) + slug d'une
  autre entité existante », portant **3 991** relations.
- Exemple de famille éclatée : `low-back-pain` (35 relations),
  `chronic-low-back-pain` (183), `chronic-non-specific-low-back-pain` (80),
  `acute-low-back-pain` (27) — quatre îlots sans lien.
- Modificateurs les plus fréquents : chronic (26), acute, lumbar, peripheral,
  postoperative, preoperative, physical (6–7 chacun), persistent, poor,
  functional, severe, sham, all-cause…

Ce critère de nom est un **générateur de candidats**, pas une décision :
`type-2-diabetes`, `knee-osteoarthritis`, `phantom-limb-pain`,
`cognitive-behavioural-therapy` sont des concepts établis, et
`children-and-adolescents` sort du critère par accident.

## Ce qui existe déjà (à réutiliser, pas à doubler)

- `scripts/merge_synonyms.py` : synonymes stricts, proposition par le modèle
  léger + vérification par le modèle principal, plan relisible `--plan`.
- `scripts/normalize_outcomes.py` : `pain-intensity` → `pain`, l'aspect mesuré
  écrit dans `scope.outcome_measure` de chaque relation, puis fusion.
- `scripts/merge_number_duplicates.py`, `split_multi_agent.py`.
- `ExtractionCanonicalizer._wrapper_aliases` : « patients with fibromyalgia » →
  `fibromyalgia` à l'extraction, formulation gardée comme qualificatif.
- Portée des relations (`relation_revisions.scope`) déjà utilisée : `timeframe`
  (494), `duration` (190), `route` (189), `dosage` (104), `population` (85),
  `outcome_measure` (893)… et filtre par portée sur la fiche entité.
- Identité d'une affirmation (`app/services/inference/claims.py`,
  `_claim_identity`) : type + entités des rôles clés + type de comparateur. **La
  portée n'en fait pas partie.**
- Aucune hiérarchie entre entités. Fusion non réversible
  (`entity_merge_records` ne garde pas les rôles déplacés).

## Décision (2026-12-03) : approche hybride

- **Composition ad hoc** (le modificateur décrit la mesure, le moment
  d'évaluation, le cadre, l'intensité, la voie… d'un même concept) →
  **éclatement** : l'entité est fusionnée dans l'entité de base et le
  modificateur devient un qualificatif typé dans la portée de chaque relation
  concernée. Exemples : `postoperative-opioid-consumption` →
  `opioid-consumption` + `timeframe: postoperative` ;
  `aquatic-physical-therapy` → `physical-therapy` + `setting: aquatic`.
- **Sous-type établi** (le modificateur définit un sous-groupe cliniquement
  distinct : chronique/aigu, type 1/type 2, localisation anatomique d'une
  maladie…) → **l'entité reste**, reliée à son parent par un lien « est un »
  (`chronic-low-back-pain` → `low-back-pain` → `back-pain` → `pain`). La lecture
  d'une entité additionne ses sous-types **tout en montrant le détail par
  sous-type** : on ne mélange jamais aigu et chronique sans le dire.
- **Concept différent** (le nom ressemble mais le sens n'est pas une
  spécialisation) → rien.
- **Prévention** : l'extraction produit des entités atomiques et range les
  modificateurs dans la portée, sinon le nettoyage serait perpétuel.
- Conforme à la politique d'ingestion autonome (option A) : décisions
  automatiques à deux modèles ; **dans le doute, aucun changement** ; on mesure
  le système, on ne relit pas le contenu à la main.

## Plan

### Phase 0 — Mesure et classification à blanc (lecture seule)
- [x] GC-0a Base de dev rafraîchie depuis la démo le 2026-12-03.
- [x] GC-0b Générateur de candidats : modificateurs en tête, en fin **et** autour
  (`chronic-non-specific-low-back-pain` → `low-back-pain`), tête la plus longue,
  exclusion des conjonctions et prépositions (`children-and-…`). Résultat du
  2026-12-03 : **1 028 candidats, 5 202 relations, 342 familles** (préfixe 628,
  suffixe 268, les deux 132). Les familles confirment qu'il faut classer :
  `oswestry-disability-index` est un questionnaire et non un sous-type de
  `disability`, `conditioned-pain-modulation` un mécanisme distinct de `pain`,
  `obstructive-sleep-apnea` une autre maladie que `sleep`, alors que
  `adults-aged-18-65` s'éclate en `adults` + tranche d'âge.
- [x] GC-0c Classification à blanc par le modèle léger (éclater / sous-type /
  différent, + type de qualificatif), vérification par le modèle principal
  comme `merge_synonyms.py`. Rapport : effectifs par classe, échantillons,
  coût. Aucune écriture. Coût estimé : modèle léger pour 1 028 candidats par
  lots, modèle principal pour vérifier les propositions ; plafond de dépense
  dans le script (ordre de grandeur : quelques dollars, < 15 $).

Résultats GC-0c (2026-12-03, `scripts/consolidate_compounds.py`, plan JSON hors
dépôt, **2,13 $**, 55 appels, aucune écriture) sur 1 028 candidats :

| Décision finale | Entités | Relations |
|---|---|---|
| Sous-type (lien « est un ») | 346 | 2 899 |
| Qualificatif (éclatement) | 165 | 608 |
| Inchangé (différent ou rejeté par la vérification) | 517 | 1 705 |

Qualificatifs : outcome_measure 35, location 33, timeframe 28, population 23,
severity 16, setting 15, route 10, dosage 4, frequency 1. La vérification a
rejeté 81 propositions (`sham-acupuncture`, `prolonged-postoperative-opioid-use`,
`cognitive-behavioural-therapy` → `behavioural-therapy`…).

Échantillon aléatoire relu (25 + 25 + 15) : sous-types et « différents »
justes à ~90 % (`low-dose-naltrexone` bien classé sous-type et non dose de
naltrexone) ; éclatements justes pour population, voie, moment, mais
**`abdominal-pain` → `pain` (location) ou `lumbar-facet-pain` → `pain`
additionneraient en silence des douleurs distinctes**, car la portée n'entre
pas dans l'identité d'une affirmation. Incohérence aussi entre
`persistent-pain` (qualificatif) et `chronic-pain` (sous-type).

- [x] GC-0d Décidé le 2026-12-03 (« somme avec détail ») : les qualificatifs de sous-groupe (population, severity,
  timeframe, location, route, dosage, setting, frequency) entrent dans
  l'identité de l'affirmation et sont additionnés seulement dans la vue
  parente avec détail (même mécanisme que les sous-types, phase 3) ; seul
  `outcome_measure` reste additionné directement (comportement actuel de
  `normalize_outcomes.py`).

### Phase 1 — Hiérarchie « est un »
- [x] GC-1 Table `entity_subsumptions` (enfant, parent, origine
  règle/modèle, raison, auteur, date, actif) + migration Alembic ; refus des
  cycles et des auto-liens ; historique conservé (désactivation, pas
  suppression). Service + lecture API (parents/enfants dans la fiche entité).
  Tests. Mise à jour `docs/architecture/DATABASE_SCHEMA.md`.
  Fait le 2026-12-03 : modèle `EntitySubsumption`, migration
  `032_entity_subsumptions` (aller-retour vérifié sur dev), service
  `EntitySubsumptionService` (DAG, plusieurs parents, cycles refusés,
  désactivation historisée), report des liens dans `EntityMergeService` lors
  d'une fusion, `GET /api/entities/{ref}/hierarchy`. Tests :
  `tests/test_entity_subsumption.py` (12) ; suite backend complète verte
  (1 002). Base de dev migrée, table vide tant que la phase 2 n'est pas
  appliquée.

### Phase 2 — Décomposition réversible
- [x] GC-2a Enregistrement de décomposition : entité source, cible, qualificatif
  écrit, **liste des rôles et relations touchés**, pour pouvoir annuler.
  Script d'annulation testé.
  Fait le 2026-12-03 : table `entity_decompositions` (migration
  `033_entity_decompositions`, aller-retour vérifié sur dev),
  `EntityDecompositionService.decompose/undo`. Ce n'est **pas** une fusion :
  ni `EntityMergeRecord` ni terme ajouté à la tête, sinon l'extraction
  résoudrait « abdominal pain » vers `pain` en perdant le qualificatif.
  Refus complet si information perdue (tête déjà dans le même rôle, clé déjà
  posée). `outcome_measure` va dans la clé de portée simple (hors identité,
  GC-0d) sans jamais écraser la valeur de l'extraction. Annulation :
  `scripts/undo_consolidation.py --run <label>` (aperçu sans `--confirm`),
  ordre par dépendances (chaînes `chronic-postsurgical-pain` →
  `postsurgical-pain` → `pain`). Tests : `tests/test_entity_decomposition.py` (9).
- [x] GC-2b `scripts/consolidate_compounds.py` (`--plan` relisible, `--apply`)
  appliquant classification → éclatement (fusion + qualificatif en portée) ou
  lien « est un ». Réutilise le service de fusion existant.
  Fait le 2026-12-03 : `--apply <plan> --run <label>` relit un plan existant
  (aucun appel modèle) ; liens « est un » d'abord, puis éclatements du plus
  long au plus court ; une transaction par entrée ; rapport
  `<plan>.<label>.applied.json`.
- [x] GC-2d Identité d'une affirmation (`app/services/inference/claims.py`,
  `_claim_identity`) : y ajouter les qualificatifs de sous-groupe de la portée
  (GC-0d), `outcome_measure` restant hors identité. À livrer **avant** tout
  éclatement en production, sinon les preuves éclatées seraient additionnées
  sans détail. Vérifier l'effet sur les affirmations existantes (les clés de
  portée `timeframe`, `population`, `route`, `dosage`… sont déjà présentes sur
  ~1 100 relations) et le documenter dans `COMPUTED_RELATIONS.md`.
  Fait le 2026-12-03. Constat : les clés de portée existantes sont du texte
  libre (`timeframe` « 3 months », « end of treatment »…) ; les mettre dans
  l'identité aurait fragmenté presque toutes les affirmations. Retenu : la
  décomposition écrit une clé dédiée normalisée `subgroup.<rôle>.<clé>`
  (portée plate, compatible `ScopeFilter`), et seule celle-ci entre dans
  l'identité, uniquement sur un rôle clé ; ajoutée seulement si présente, donc
  aucun identifiant existant ne change (aucune clé `subgroup.*` sur dev,
  test qui recalcule l'ancien hachage). Exposé dans `ClaimInference.qualifiers`
  et dans l'énoncé (« douleur (localisation : abdominal) »), i18n en/fr.
  Tests : 4 backend, 2 frontend. Documenté dans `COMPUTED_RELATIONS.md` §1.
- [x] GC-2c Application sur dev, mesures avant/après : nombre d'entités,
  part de composites, entités par famille, affirmations et preuves par
  affirmation, temps de l'API d'inférence.
  Fait le 2026-12-03, run `compounds-2026-12-03` : 346 liens « est un »,
  163 éclatements, 2 refus (`older-adults` : `adults` déjà en population ;
  `joint-pain` : localisation déjà posée par `knee-joint-pain`).

  | Mesure (dev) | Avant | Après |
  |---|---|---|
  | Entités actives | 2 892 | 2 729 |
  | Candidats composites | 1 028 | 865 |
  | Relations | 5 196 | 5 196 |
  | Affirmations | 4 461 | 4 448 |
  | Affirmations avec ≥ 2 preuves | 418 | 424 |
  | Affirmations à qualificatif de sous-groupe | 0 | 263 |
  | API inférence fibromyalgia / pain | 2,80 s / 1,97 s | 2,89 s / 1,95 s |

  Le nombre d'affirmations bouge peu, c'est voulu (GC-0d) : les sous-groupes
  restent des affirmations distinctes tant que la phase 3 ne les additionne
  pas avec détail dans la lecture du parent. Annulation testée sur les
  données réelles : retour exact à l'état initial (empreinte md5 des rôles,
  portées et entités identique à la sauvegarde), puis réapplication.
  Sauvegarde dev avant application dans le scratchpad de session.
  Constats à traiter :
  - quelques qualificatifs médiocres (`exercise-interventions` → `exercise`,
    setting « exercise interventions » : c'était un synonyme) → revue de la
    liste des 163 avant la production (GC-5) ;
  - l'ancienne URL d'un composite éclaté (`/entities/abdominal-pain`) répond
    404, comme déjà pour les fusions → redirection vers la tête (GC-3b) ;
  - l'extraction peut recréer un composite éclaté (son slug est libre) → GC-4
    doit lire `entity_decompositions` pour résoudre vers tête + qualificatif.

### Phase 3 — Inférence qui remonte les sous-types
- [x] GC-3 Lecture d'une entité : ses affirmations propres + des affirmations
  agrégées sur ses descendants **et sur ses qualificatifs de sous-groupe**
  (rôle clé remplacé par l'entité lue), **avec le détail par sous-type ou
  qualificatif** (score, nombre de preuves, contradictions). Les
  contradictions d'un sous-type restent visibles au niveau parent.
  `docs/architecture/COMPUTED_RELATIONS.md` mis à jour. Tests.
  Attention au temps de l'API (déjà ~4,7 s pour fibromyalgia, RDS-E2).
- [x] GC-3b Interface : « inclut N sous-types » sur la fiche, détail par
  sous-type dans l'affirmation, liens parent/enfants.
  Fait le 2026-12-03. Backend : `app/services/inference/rollup.py`,
  `InferenceRead.rollup_claims` séparé de `claim_inferences` (inchangées,
  aucune preuve comptée deux fois dans une liste), `breakdown` par partie
  (direct / sous-type / sous-groupe) avec score et comptes propres ; roll-up
  seulement s'il apporte quelque chose (≥ 2 parties ou un sous-type) ;
  explication des roll-ups via `get_claim` avec les relations d'origine.
  `RelationRepository.list_by_entities` (une requête pour tous les
  descendants). Interface : section « En incluant les sous-types et
  sous-groupes » avec détail par partie (liens vers les sous-types,
  contradictions en couleur), liens « Sorte de / Sous-types » sous l'en-tête de
  la fiche (`EntityHierarchyLinks`). Tests : backend 6
  (`tests/test_inference_rollup.py`), frontend 4. Vérifié à l'écran sur dev
  (low-back-pain : exercise-therapy → pain additionne CNSLBP 5 pour,
  aiguë 4 nuls, chronique 1 pour).
  Mesures dev : pain 92 descendants, 891 roll-ups, API ~3,2 s (2,0 s avant),
  +1,5 Mo de réponse ; fibromyalgia 16 roll-ups, ~3,4 s (2,9 s). Coût à
  traiter avec RDS-E2 (pagination ou chargement à la demande des roll-ups).
  Reste : redirection de l'URL d'un composé éclaté vers sa tête (404 comme
  pour les fusions).

### Phase 4 — Prévention à l'extraction
- [x] GC-4 Règle de prompt (entités atomiques, modificateurs en portée),
  généralisation de `_wrapper_aliases` aux modificateurs connus, résolution
  vers l'entité de base existante ; évaluation avant/après avec
  `scripts/eval_extraction.py`.
  Fait le 2026-12-03, autrement que prévu :
  - **Résolution à la matérialisation**
    (`app/services/extraction_review/compound_resolution.py`) : un slug qui
    n'existe pas et qui a été éclaté (`entity_decompositions`, chaînes
    suivies) devient la tête + le qualificatif écrit en portée
    (`subgroup.<rôle>.<clé>`, jamais d'écrasement) ; idem pour
    `<modificateur>-<entité existante>` quand le modificateur a été éclaté
    ≥ 2 fois avec la même clé et jamais gardé comme sous-type (hors
    `outcome_measure`). Une entité existante gagne toujours. Tête et composé
    dans le même rôle : un seul rôle, sans qualificatif. Branché dans
    `materialize_entity`, `materialize_relation` et l'auto-commit. Tests :
    `tests/test_extraction_compound_resolution.py` (5).
  - Mesure gratuite sur les 4 070 slugs distincts extraits (dev) : 165 sont
    désormais ramenés vers leur tête (160 par éclatement enregistré, 5 par
    modificateur appris : `topical-lidocaine`, `serious-adverse-events`…)
    au lieu de recréer le composé ; 260 (6 %) restent des formes composées
    nouvelles, souvent légitimes (`complex-regional-pain-syndrome-i`,
    `incremental-cost-effectiveness-ratio`).
  - **Pas de règle de prompt** : écrire « pain + scope.location » en texte
    libre ferait additionner en silence les sous-groupes (contraire à
    GC-0d), et distinguer une circonstance d'un sous-type établi demande le
    contexte du graphe que le modèle d'extraction n'a pas ; il aurait fallu
    changer le schéma d'extraction et payer une évaluation pour un gain
    incertain. Les composés nouveaux passent plutôt par une reclassification
    périodique : `consolidate_compounds.py --plan new.json --skip-plan
    <plans précédents>` ne classe que les candidats jamais vus (0 aujourd'hui
    sur dev), puis `--apply`.

### Phase 5 — Production
- [x] GC-5a Relecture du plan (faite par l'agent, l'utilisateur ne valide pas le
  contenu) : 16 éclatements et 3 liens « est un » rejetés, motif dans le champ
  `review` de `backend/data/consolidation/compounds-2026-12-03.json` (plan
  relu, versionné pour la production et pour `--skip-plan`). Rejetés :
  synonymes (`exercise-interventions`, `muscle-strength`…), concepts
  distincts (`central-pain-processing`, `high-intensity-laser-therapy`,
  `persistent-pain` ≈ `chronic-pain`), mesures qui ne doivent pas être
  additionnées en silence (`sleep-quality`, `sleep-efficiency`,
  `total-sleep-time`, `physical-function` vers « function »,
  `mental-/physical-quality-of-life`, `sf-36-pcs`, `fiqr-symptoms`,
  effets indésirables psychiatriques), faux « est un »
  (`joint-targeted-steroid-injection` → steroid, `childhood-trauma` → trauma,
  `sglt2-inhibitor-monotherapy` → monotherapy). Rejoué sur dev (run
  `compounds-2026-12-03-reviewed`) : 343 liens, 147 éclatements, 2 refus ;
  entités actives 2 745, affirmations 4 455, 243 à qualificatif.
- [x] GC-5 Sauvegarde, application du plan sur la base réelle, release — chaque
  étape sur feu vert explicite.
  Fait le 2026-12-03 (feux verts « Lance » puis « go ») : release
  `demo-20261203-153520` (migrations 032/033, tables vides, site vérifié) ;
  sauvegarde `/srv/backups/hyphagraph/hyphagraph-20261203T170028Z-pre-consolidation-2026-12-03.dump` ;
  aucun candidat nouveau sur la base réelle (copie dev du jour), donc pas de
  reclassification ; `--apply` du plan relu, run `compounds-2026-12-03-prod` :
  343 liens, 147 éclatements, 2 refus — identique à dev.

  | Mesure (production) | Avant | Après |
  |---|---|---|
  | Entités actives | 2 892 | 2 745 |
  | Candidats composites | 1 028 | 881 |
  | Affirmations | 4 461 | 4 455 |
  | Affirmations avec ≥ 2 preuves | 418 | 422 |
  | Affirmations à qualificatif | 0 | 243 |
  | API fibromyalgia / pain | 3,35 s / 1,92 s | 3,15 s / 3,76 s |

  Annulation si besoin : `scripts/undo_consolidation.py --run
  compounds-2026-12-03-prod --confirm` dans le conteneur API de la démo.

### Suites
- [x] GC-6 Redirection de l'URL d'un composé éclaté ou fusionné vers sa tête
  (404 aujourd'hui).
  Fait le 2026-12-03 : `GET /entities/{ref}` (lecture seule, jamais les
  écritures) suit un slug éclaté (chaînes) ou fusionné (chaînes, y compris
  cible éclatée ensuite) et renvoie l'entité avec `moved_from`
  {slug, reason, qualifiers} ; la fiche redirige vers l'URL canonique et
  affiche « “abdominal pain” est désormais rattaché à cette entité, avec un
  qualificatif : localisation : abdominal ». Tests : backend 2, frontend 1 ;
  vérifié sur dev.
- [x] GC-7 Performance des roll-ups (pain : 1,9 → 3,8 s, +1,5 Mo) : chargement
  à la demande ou pagination, avec RDS-E2.
  Fait le 2026-12-03 : roll-ups servis à part
  (`GET /api/inferences/entity/{ref}/rollups`), chargés en arrière-plan par
  la fiche après la lecture principale (`useEntityInference`). Dev : pain
  lecture principale 2,1 s (au lieu de 3,8 s), roll-ups 3,0 s en arrière-plan ;
  fibromyalgia 2,8 s + 2,6 s ; low-back-pain 0,1 s + 0,6 s. Le coût de fond
  de l'API (RDS-E2) reste à traiter.
- [x] GC-8 Reclassification périodique des nouveaux candidats
  (`--plan new.json --skip-plan backend/data/consolidation/*.json`, relecture,
  `--apply`) : à brancher dans l'ingestion autonome, sur feu vert (cron de
  production).
  Fait le 2026-12-03 (feu vert « Ok pour les deux ») : `scripts/consolidate-cron.sh`,
  hebdomadaire (dimanche 05:23 UTC), plafond $3, plans conservés dans
  `/srv/hyphagraph-ingest/consolidation/` pour ne jamais reclasser un candidat ;
  application sans les mises en commun `outcome_measure` (`--no-pooling`, principale
  source d'erreurs à la relecture). Testé de bout en bout sur dev (composé
  factice `postdischarge-nausea` → nausea + timeframe, $0,01, puis annulé et
  retiré). Documenté dans `docs/DEPLOY.md`.

## Validation
- Tests backend ciblés + suite inférence ; tests frontend des vues touchées.
- Mesures de GC-2c et de l'ingestion (taux d'admission, fragmentation) avant /
  après ; temps de réponse de l'API d'inférence.

## Risques
- Mauvaise classification par le modèle (fusion de sous-groupes distincts) :
  deux modèles, doute = rien, décompositions annulables (GC-2a).
- Additionner des sous-groupes différents : évité par la hiérarchie +
  détail par sous-type (GC-3), jamais par simple fusion.
- Performance : la remontée ajoute des relations à une API déjà lente.
- Coût LLM de la classification (estimé en GC-0c avant toute application).

## Statut
done (phases 0 à 5) le 2026-12-03, en production ; GC-6, GC-7 et GC-8 faits.
