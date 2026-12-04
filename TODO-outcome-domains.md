# Lecture par domaine de critères de jugement

Statut : DOM-0 à DOM-5 faits (2026-12-03) : lecture par domaine en ligne sur algiagraph.com (release demo-20261203-204123, run `domains-2026-12-03-prod`). Décision du 2026-12-03 : on s'appuie sur les domaines
de référence OMERACT (fibromyalgie) et IMMPACT (douleur chronique), adaptés à nos données.

## Problème

Sur la fibromyalgie, 851 des 974 conclusions (87 %) reposent sur une seule étude. Le premier
facteur est l'éclatement des critères de jugement : pour la prégabaline, `sleep`,
`sleep-quality`, `sleep-problems` ; `global-improvement`, `patient-global-improvement`,
`patient-global-impression-of-change` ; `quality-of-life`, `health-related-quality-of-life`.
Ce ne sont pas des synonymes stricts (la fusion les refuse, à raison), mais ils relèvent
d'un même domaine.

On ne peut pas les additionner tels quels :
1. **Niveaux différents** : domaine (sommeil), aspect (qualité du sommeil), instrument (PSQI),
   seuil (PSQI amélioré de ≥ 3 points).
2. **Composites** : le FIQ, « symptômes de la fibromyalgie », ou `fibromyalgia` employé comme
   critère (77 conclusions) couvrent douleur, fatigue, sommeil et fonction à la fois. Les
   ranger sous un seul domaine serait faux.
3. **Double comptage** : les roll-ups actuels votent par relation ; une étude qui rapporte
   « qualité du sommeil » et « troubles du sommeil » vote deux fois pour « sommeil ».
4. **Aspects divergents** : la qualité du sommeil peut s'améliorer sans la durée ; une somme
   masquerait le désaccord.
5. **Ce qui ne se mélange pas** : comparateurs (placebo / actif / non précisé), seuils de
   répondeurs et scores moyens.
6. **Condition ou critère** : `pain` a 54 sous-types « est un » (`low-back-pain`…), qui sont
   des conditions. La hiérarchie « est un » ne peut donc pas servir de grille de domaines :
   « traite la lombalgie » n'est pas « améliore la douleur ».

## Sources de référence (PubMed)

- OMERACT 9, fibromyalgie (Mease et al., J Rheumatol 2009,
  [10.3899/jrheum.090367](https://doi.org/10.3899/jrheum.090367)) : à mesurer dans tous les
  essais : douleur, sensibilité (tenderness), fatigue, impression globale du patient, fonction
  multidimensionnelle, troubles du sommeil ; dans certains essais : dyscognition, dépression ;
  intérêt de recherche : raideur, anxiété, imagerie fonctionnelle, biomarqueurs du LCR.
- IMMPACT, douleur chronique (Turk et al., Pain 2003,
  [10.1016/j.pain.2003.08.001](https://doi.org/10.1016/j.pain.2003.08.001)) : douleur,
  fonctionnement physique, fonctionnement émotionnel, évaluation de l'amélioration et
  satisfaction du participant, symptômes et effets indésirables, disposition du participant
  (adhésion, abandons). Instruments recommandés (Dworkin et al., J Pain 2008,
  [10.1016/j.jpain.2007.09.005](https://doi.org/10.1016/j.jpain.2007.09.005)) : NRS 0–10,
  BPI/MPI interférence, BDI/POMS, PGIC.

## Grille de domaines proposée (DOM-1 la fige)

| Domaine | Origine | Exemples d'aspects / instruments |
|---|---|---|
| Douleur | OMERACT, IMMPACT | intensité, soulagement ≥ 30/50 %, NRS, VAS |
| Sensibilité à la pression | OMERACT | seuil de douleur à la pression, points sensibles, algométrie |
| Fatigue | OMERACT | fatigue, vitalité, MFI |
| Sommeil | OMERACT | qualité, troubles, PSQI, MOS-Sleep |
| Fonction physique | IMMPACT (OMERACT : fonction) | capacité fonctionnelle, 6MWT, HAQ, interférence BPI |
| Fonctionnement émotionnel | IMMPACT ; OMERACT : dépression (certains essais), anxiété (recherche) | sous-domaines dépression, anxiété ; BDI, HADS |
| Cognition | OMERACT (certains essais) | dyscognition, attention, mémoire |
| Impression globale du patient | OMERACT, IMMPACT | PGIC, PGI-I, satisfaction |
| Raideur | OMERACT (recherche) | raideur matinale |
| Effets indésirables | IMMPACT | événements indésirables, sous-domaines par type |
| Disposition | IMMPACT | adhésion, abandons, abandons pour effets indésirables |
| Qualité de vie | hors des deux listes ; très présent dans nos données | SF-36, EQ-5D (composite, voir plus bas) |

« Impact multidimensionnel » (FIQ, FIQR, `fibromyalgia-symptoms`, `fibromyalgia` comme
critère) n'est pas un domaine qu'on additionne : c'est un **composite** (voir le modèle).
La qualité de vie est traitée de la même façon : composite qui couvre physique et mental
(SF-36 PCS / MCS se rangent eux sous fonction physique / fonctionnement émotionnel).

## Modèle

Une couche à part, distincte de la hiérarchie « est un » (problème 6), qui ne s'applique
qu'aux entités en **position de critère** (rôle `target` des relations de traitement) :

- **Domaines** : liste fixe et versionnée (fichier de données dans le dépôt, avec la source de
  chaque domaine), pas des entités du graphe libre.
- **Rattachement d'une entité à un domaine**, avec un type de lien :
  - `aspect` : l'entité est un aspect du domaine (qualité du sommeil → sommeil). Compte dans
    le domaine.
  - `instrument` : l'entité est un instrument ou un seuil d'un domaine (PSQI → sommeil ;
    réduction de la douleur ≥ 30 % → douleur). Compte dans le domaine, détail affiché.
  - `covers` : composite (FIQ couvre douleur, fatigue, sommeil, fonction). **Ne compte
    jamais** dans ces domaines ; affiché dans une ligne « impact global » et rappelé dans le
    détail de chaque domaine couvert.
- Une entité sans rattachement sûr reste hors domaine (en cas de doute, pas de changement).

## Règles de lecture d'un domaine

Pour un traitement A, une condition C et un domaine D :
1. On réunit les relations « A traite … » sur C dont le critère est rattaché à D par
   `aspect` ou `instrument`.
2. **Une étude = une voix** par (A, C, D, catégorie de comparateur) : si ses relations dans D
   vont toutes dans le même sens, sa voix suit ce sens ; si elles divergent, sa voix est
   « mitigée » et l'étude est signalée.
3. Les **catégories de comparateur restent séparées** : un verdict contre placebo, un contre
   traitement actif, un « non précisé ».
4. Le **détail par aspect / instrument** est toujours affiché avec son propre score ; un
   désaccord entre aspects est mis en évidence, pas moyenné.
5. La lecture par domaine est présentée comme un regroupement, à côté des conclusions
   détaillées, qui ne changent pas.

## Plan

### DOM-0 — Inventaire (lecture seule, gratuit)
- 577 entités distinctes en position de critère dans les relations de traitement
  (2 822 rôles) ; les 300 plus fréquentes couvrent 90 % des rôles ; 307 n'apparaissent qu'une
  fois. Catégories : outcomes 304, diseases 146, symptoms 96, biomarkers 15, autres 16.
- Mesure du 2026-12-03 sur la fibromyalgie (classement approximatif par mots-clés, sans IA,
  sur les 595 conclusions « traite » et leurs 98 critères) :
  - répartition : douleur 138, composites (FIQ, `fibromyalgia`, symptômes…) 112, émotionnel 83,
    sommeil 63, qualité de vie 63, fatigue 37, fonction physique 37, sensibilité 14, impression
    globale 8, raideur 5, autres 4 ; 31 non classées (coûts, `responder-rate`, `safety`…) ;
  - gain : sur 517 conclusions à une seule étude, **103 (20 %)** rejoindraient un domaine où
    figure une autre conclusion du même traitement et du même comparateur ; les groupes à
    ≥ 2 études passeraient de 78 conclusions à 90 groupes ;
  - **plafond réel** : 146 sources seulement portent des relations de traitement sur la
    fibromyalgie, et **95 des 146 traitements (65 %) ne sont étudiés que par une seule
    source** ; 457 des 539 couples traitement–critère n'ont qu'une source. L'éclatement des
    critères n'explique donc qu'une part des 87 % : le corpus est petit au regard du nombre
    d'interventions.
  - point de vigilance : nos sources sont des revues systématiques et méta-analyses ; deux
    revues sur le même traitement reprennent souvent les mêmes essais. Additionner des revues
    compte ces essais plusieurs fois. À traiter avant de présenter des sommes comme plus
    solides qu'elles ne sont.

### DOM-1 — Grille et stockage
- Fait : `backend/data/outcome_domains.json` (13 domaines dont 2 sous-domaines, sources
  citées), table `entity_outcome_domains` (migration 035), `OutcomeDomainService` (une entité
  compte dans un seul domaine ; un composite couvre ≥ 2 domaines et ne compte dans aucun ;
  jamais les deux), annulation par lot dans `undo_consolidation.py`. Tests : 5.
- Suite d'une fusion : les liens de l'entité fusionnée deviennent inertes ; la cible, si elle
  n'est pas classée, l'est à la passe suivante (`--skip-plan`).
- Fichier `backend/data/outcome_domains.json` : domaines, sous-domaines (émotionnel →
  dépression, anxiété ; effets indésirables → types), libellés en/fr, source.
- Table `entity_outcome_domains` (entité, domaine, type de lien, origine, raison, run, actif /
  désactivé avec date et raison) : réversible comme les autres opérations de consolidation.

### DOM-2 — Classement des critères
- Fait : `scripts/classify_outcome_domains.py`. Plan `backend/data/outcome-domains/domains-2026-12-03.json`
  (577 critères, $0,79) : proposés 115 aspects, 46 instruments, 19 composites, 397 « aucun »
  (surtout des maladies) ; après vérification et ma relecture (19 décisions notées
  « review ») : 93 aspects, 36 instruments, 10 composites. Règle de relecture : une douleur
  nommée par sa localisation ou son contexte (`chronic-cervical-pain`, `joint-pain`) est une
  maladie, hors domaine, comme `chronic-pain` ou `neck-pain` ; sinon la lecture « douleur »
  d'un traitement mélangerait des maladies. Appliqué sur dev (139 liens, run
  `domains-2026-12-03-dev`).
- Script en deux temps comme `consolidate_compounds.py` : modèle léger propose (domaine + type
  de lien ou « aucun »), modèle principal vérifie ; plan JSON relu par moi avant application ;
  `--skip-plan` pour les passes suivantes.
- Les nouvelles entités en position de critère seront classées au même moment que les
  synonymes, lors d'une ingestion lancée à la demande.

### DOM-3 — Calcul et API
- Fait : `app/services/inference/domains.py`, `GET /api/inferences/entity/{ref}/domains`
  (`DomainReadingRead` : `domains` + `composites`). Tests : 6 (une étude deux aspects = une
  voix ; aspects divergents = voix mitigée ; composite jamais compté ; comparateurs séparés ;
  sous-domaine lu dans son domaine ; critère non classé exclu).
- Dev, fibromyalgie : 329 lectures par domaine et 91 composites ; 2,7 s, 660 Ko. Prégabaline
  contre placebo : douleur 6 études, sommeil 3 (`sleep-problems` + `sleep`), impression
  globale 3 (trois critères jusque-là séparés), fatigue 3 (sans effet).
- Choix : une étude dont les résultats divergent sur un même critère (deux doses) vote la
  moyenne de ses directions et compte comme « mitigée » ; le score d'un domaine peut donc
  différer de celui de la conclusion détaillée correspondante, qui compte une voix par
  direction.
- Calcul des lectures par domaine (règles ci-dessus) côté inférence, servi à part comme les
  roll-ups (`GET /api/inferences/entity/{ref}/domains`), chargé en arrière-plan.
- Tests : double comptage (une étude, deux aspects → une voix), aspects divergents, composite
  jamais compté, comparateurs séparés.

### DOM-4 — Affichage ✅ (fiche condition d'abord, choix du 2026-12-03)
- Fait : `OutcomeDomainSection` sur la fiche entité (un bloc par domaine dans l'ordre de la
  grille, 5 lignes puis « afficher les autres », détail dépliable par critère, bloc « impact
  global » pour les composites). Les constats sans traitement sont masqués.
- Prévu initialement : sur la fiche d'un traitement et d'une condition : une section « Par domaine » (domaine,
  verdict, nombre d'études, détail dépliable par aspect, ligne « impact global »).
- Maquette à valider avant de coder.

### DOM-5 — Production ✅
- Fait le 2026-12-03 : sauvegarde `hyphagraph-20261203T204306Z-pre-domains-2026-12-03.dump`,
  release demo-20261203-204123 (migration 035), plan relu appliqué (139 liens, 0 refus, run
  `domains-2026-12-03-prod`). Annulation : `undo_consolidation.py --run domains-2026-12-03-prod --confirm`.
- Mesure fibromyalgie : avant, ~13 % des constats `treats` reposaient sur plus d'une source ;
  après, 18 % des 329 constats par domaine (59) reposent sur plusieurs études, et 91 mesures
  composites sont mises à part. Prégabaline vs placebo : douleur 6 études, sommeil 3,
  impression globale 3, fatigue 3 (sans effet net).
- ~~Libellé « Bénéfique » dans « Effets indésirables »~~ : réglé par DOM-7.
- Sauvegarde, mise en ligne, application du plan relu, mesure avant / après sur la
  fibromyalgie.

### DOM-6 — Chevauchement des revues ✅ (choix du 2026-12-03 : « revue la plus récente »)
- Mesure (production, 2026-12-03, PubMed) : sur 198 sources fibromyalgie, 154 revues
  systématiques ou méta-analyses, 13 revues narratives, 12 essais, toutes enregistrées
  « study ». Quand PubMed donne les références des revues (~la moitié), 46 paires de revues
  d'un même constat sur 48 partagent des essais. « Prégabaline vs placebo, douleur,
  6 études » = 6 méta-analyses (2010-2017) des mêmes essais pivots.
- Type de source : `source_metadata.study_design` d'après les types de publication PubMed
  (`app/utils/study_design.py`), à l'import et par `scripts/classify_source_designs.py`
  (`--apply --run R`, `--refresh R`, `--undo R`). Retirées (« WITHDRAWN », rétractées) :
  `withdrawn`, ne votent jamais.
- Règle (`inference/domains.py`, `select_votes`) : si un constat a une revue systématique
  ou méta-analyse, seule la plus récente vote (la « tête »), avec les études primaires
  parues après elle ; les autres sources sont mises de côté et affichées comme
  concordantes ou discordantes. Le type se lit d'abord au niveau du constat
  (`evidence_context.study_design`) : une revue qui rapporte un seul essai compte comme un
  essai (cas réel : revue pédiatrique 2017 sur un essai de 107 jeunes).
- Étendue le 2026-12-04 à la lecture générale des constats, aux regroupements par
  sous-types et aux explications (`inference/review_overlap.py`, partagé).
- « Contesté » (choix du 2026-12-04) : si la revue de tête contredit au moins 2 sources
  mises de côté, leur position moyenne reçoit une voix aussi lourde que la sienne ; le
  verdict retombe vers l'incertain au lieu de basculer. Cas réel : Cochrane 2018
  (« bénéfices contrebalancés par les effets indésirables ») contre les revues antérieures
  favorables sur la duloxétine et le milnacipran. Mesure dev : 974 constats fibromyalgie,
  705 avec une revue de tête, 6 changements de verdict (10 sans « contesté »).
- Limite : « la plus récente » n'est pas toujours la plus large.
- **Remplacé le 2026-12-04 (choix : pondérer les revues plutôt qu'en choisir une)** : aucun
  critère de choix (la plus récente, la plus large) ne garantit la qualité ni l'impartialité
  d'une revue. Désormais toutes les revues d'un constat forment **un seul vote** (aussi
  lourd qu'une source : pas de double comptage des mêmes essais), dont la position est la
  moyenne des leurs, pondérée par ce que chacune rapporte dans son résumé
  (`study_design.review_weight`) : méthode = 1 + 0,5 risque de biais évalué + 0,5 GRADE +
  0,25 méta-analyse ; taille = 0,5 + log10(1 + nombre d'études)/2 bornée à [0,5 ; 1,5] ;
  revue narrative (ou sans recherche systématique) 0,25 ; retirée 0. Les études primaires
  parues après la dernière revue systématique votent à part ; les antérieures sont réputées
  couvertes par les revues. « Les revues divergent » (remplace « contesté ») : au moins
  2 revues et au moins 25 % de leur poids de chaque côté ; le vote des revues compte alors
  comme mitigé. Critères lus par `scripts/extract_review_quality.py` (`--plan`,
  `--apply --run R`, `--undo R`) dans `source_metadata.review_quality`. Limite : c'est la
  qualité *annoncée* dans le résumé, pas une évaluation du texte intégral (conflits
  d'intérêts, recouvrement réel des essais inclus : non lus).

### DOM-7 — Effets indésirables ✅ (2026-12-03)
- Les effets indésirables arrivent surtout en `increases_risk` / `causes` (vertiges,
  nausées, abandons pour effets indésirables), pas en `treats`. Le domaine
  `adverse_events` les lit comme des nuisances : toute relation `increases_risk` / `causes`
  dont l'agent est un traitement de la lecture (agent d'une relation `treats`, hors
  conditions) y compte, quelle que soit sa cible ; un constat `treats` sur un critère
  d'effets indésirables (« la tDCS est sûre ») compte avec sa direction inversée.
- Affichage : « Plus d'effets indésirables » (score positif), « Pas d'excès d'effets
  indésirables » (un excès a été cherché et non trouvé, ce qui n'est pas « moins »),
  « Pas de différence ». Le sous-groupe s'affiche (« sévérité : serious »).
- Erreur d'extraction repérée : « la tolérance du nabilone était faible » a été extrait en
  `treats tolerability supports`.

### Corpus — essais récents (2026-12-03)
- `backend/ingestion/fibromyalgia-trials.json` (essais randomisés depuis 2019, thèmes de
  traitement). Premier lot : 30 essais, 6 fusions de synonymes relues, 23 nouveaux critères
  rattachés (run `domains-2026-12-03b-prod`). Un caractère NUL dans un résumé a interrompu le
  lot (corrigé dans la matérialisation, puis reprise de l'auto-validation).
- Fibromyalgie : 362 → 419 constats par domaine, 9 → 15 avec plusieurs voix. Les essais
  ajoutent surtout des traitements nouveaux (TNX-102 SL…) plutôt que des voix sur les
  constats existants : pour renforcer ceux-ci, cibler les essais par traitement déjà présent.

### Qualité — sens des constats (2026-12-04)
- `scripts/audit_finding_direction.py` : constats `treats` enregistrés « supports » dont la
  phrase contient un indice négatif ou porte sur tolérance / sécurité / effets indésirables ;
  le modèle principal vérifie (ok / contradicts / neutral / not_treatment), plan relu,
  application par nouvelle révision (rôles copiés, `scope.direction_audit`) ou rejet
  réversible, `--undo` depuis le rapport appliqué.
- Production : 301 candidats, 16 corrections (`data/direction-audit/`, run
  `direction-2026-12-04-prod`) : 6 sens inversés (nabilone, cannabinoïdes « faible
  tolérance », duloxétine moins bien tolérée que les ISRS), 2 « sans différence », 8 rejetés
  car pas des traitements (« manque de formation » comme frein au diagnostic, facteurs
  prédictifs, association observationnelle). Un verdict du modèle corrigé à la relecture.

## Questions ouvertes (à trancher une par une, au fil des phases)

- ~~Où afficher la lecture par domaine en premier~~ : fiche condition (2026-12-03).
- ~~Effets indésirables~~ : intégrés (DOM-7).
- `fibromyalgia` comme critère (« la prégabaline traite la fibromyalgie ») : composite
  « impact global », ou lecture à part « efficacité globale » ?
