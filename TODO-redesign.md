# Refonte design — template Horizon UI

Chantier de refonte totale de l'interface web de HyphaGraph (`frontend/`) sur le
modèle du template Horizon UI. Lien depuis `TODO.md`. Format : voir
`docs/PLANNING_GUIDE.md`. Cocher chaque item dès qu'il est fait.

## Source de design

- Figma : https://www.figma.com/design/rL6f3kxorhx1TVqoebz8Yz/Horizon-UI---Trendiest-Open-Source-Admin-Template-Dashboard--Community-?node-id=1-18052
  (fichier communautaire, clé `rL6f3kxorhx1TVqoebz8Yz`).
- Pages du fichier : `1:18052` Introduction, `0:1` pages en mode clair,
  `1:18051` pages en mode sombre.
- Frames de référence (mode clair) :

  | Frame | Nœud | Ce qu'on y prend |
  |---|---|---|
  | Main Dashboard | `201:1804` | layout global, sidebar `201:2101`, navbar, cartes KPI |
  | Tables | `101:9569` | tables de données (listes entités, sources, relations, file de revue) |
  | Profile | `101:9076` | pages profil / paramètres |
  | Sign In | `101:9004` | connexion, mot de passe oublié, vérification e-mail |

  Kanban (`101:9286`) et NFT Marketplace (`101:10012`) ne servent que de
  référence de style pour les cartes : réorganiser la file de revue en kanban
  changerait le flux et sort du périmètre.

## Objectif

Remplacer l'apparence actuelle (thème MUI par défaut, barre de navigation
horizontale bleue, `Container maxWidth="lg"`) par le langage visuel Horizon :
sidebar fixe à gauche, navbar avec fil d'Ariane et titre de page, fond gris
bleuté, cartes blanches très arrondies à ombre douce, typographie DM Sans,
couleur primaire violet-bleu, mode sombre. La navigation est réorganisée pour
exposer les sections réelles de l'application.

## Décisions de cadrage

- **On reste sur MUI 7.** Horizon UI existe officiellement en Chakra UI et en
  Tailwind, pas en MUI. On reproduit le design via un thème MUI et quelques
  composants d'enveloppe ; on n'importe ni Chakra ni le code du template.
- On reprend le **langage visuel**, pas le contenu du template : pas de
  « NFT Marketplace », de carte bancaire, ni de bloc « Upgrade to PRO ». Le
  logo « HORIZON FREE » est remplacé par le nom du site (`config/site.ts`).
- Le **comportement est inchangé** : mêmes routes (sauf `/notification-demo`,
  supprimée), mêmes appels API, aucun changement backend.
- **Les règles du produit priment sur le template** (`AGENTS.md`,
  `docs/product/UX.md`) : les contradictions restent visibles, la direction des
  preuves (soutient / contredit / hétérogène) reste lisible en clair comme en
  sombre, rien n'est masqué sur mobile.
- Travail visible sur dev (`dev.algiagraph.com`) uniquement ; la démo publique
  ne change qu'au moment d'une release explicite.

## Décisions prises (2026-12-02)

- [x] RDS-Q1 Recherche : champ en pilule dans la navbar, page `/search`
  conservée pour les résultats complets, pas d'entrée dans la sidebar.
- [x] RDS-Q2 Contribuer : section détaillée et repliable, une entrée par outil,
  visible seulement une fois connecté.
- [x] RDS-Q3 `/notification-demo` : à supprimer (route et `NotificationDemoView`).
- [x] RDS-Q4 Pas de branche dédiée. On attend la fin du chantier en cours
  (ingestion / backend, modifications non commitées dans `backend/`), puis la
  refonte prend la main sur dev et avance par commits sur `main`. Tant que la
  refonte n'est pas finie, une release ne doit pas publier `HEAD` : soit pas de
  release, soit `scripts/demo.sh release <ref>` avec le dernier commit
  antérieur à la refonte (`a9930a1` ou suivant, à noter au démarrage).
- [x] RDS-Q5 Police : paquet `@fontsource/dm-sans` autorisé.

## Écarts avec le brief UX à résorber

La refonte contredit `docs/product/UX.md` sur quatre points. Le brief doit être
mis à jour **dans le même chantier** (RDS-27), sinon le code et la doc de
référence divergent.

| Brief actuel | Refonte |
|---|---|
| §2.3.3 desktop : barre de menu horizontale avec menus déroulants | sidebar verticale fixe |
| §2.3.1 bascule mobile/desktop à 900 px (`md`) | sidebar permanente à partir de 1200 px (`lg`), tiroir en dessous : 290 px de sidebar laissent trop peu de place entre 900 et 1200 px |
| §3.1 / §4.2 menu principal limité à Accueil, Entités, Sources, Compte ; §3.2 le reste accessible seulement depuis les pages | menu avec Relations, Inférences, section Contribuer, section Administration |
| §5.1 « le drawer est strictement réservé aux filtres » | la sidebar de navigation n'est pas un drawer de filtres ; les `FilterDrawer` (6 usages, ancrés à droite par défaut) restent à droite pour ne pas entrer en conflit avec elle |

## Tokens relevés dans Figma (mode clair)

Valeurs lues avec `get_variable_defs` sur les frames `201:1804` et `101:9569`.
Contraste mesuré (WCAG) sur blanc / sur le fond `#F4F7FE`.

| Rôle | Token Figma | Valeur | Contraste |
|---|---|---|---|
| Primaire | Primary/Purple Blue/500 | `#4318FF` | 7.46 / 6.96 |
| Fond de page | Secondary/Grey/300 | `#F4F7FE` | — |
| Texte principal (navy) | Secondary/Grey/900 | `#2B3674` | 11.15 / 10.40 |
| Texte tertiaire | Secondary/Grey/700 | `#707EAE` | 3.97 / 3.71 |
| Placeholder | Secondary/Dark Grey/500 | `#8F9BBA` | 2.78 / 2.59 |
| Texte secondaire | Secondary/Grey/600 | `#A3AED0` | **2.21** / 2.06 |
| Bordures / séparateurs | Secondary/Grey/400 · 500 | `#E9EDF7` · `#E0E5F2` | — |
| Fond léger | Secondary/Dark Grey/100 | `#EFF4FB` | — |
| Succès | Secondary/Positive | `#05CD99` | **2.06** / 1.92 |
| Erreur | Secondary/Negative | `#EE5D50` | 3.32 / 3.10 |
| Surface | Primary White | `#FFFFFF` | — |
| Ombre carte | Soft Shadow Style 1 | `0 18px 40px #7090B01F` | — |
| Police | — | DM Sans 500 / 700, letter-spacing -2 % | — |
| Échelle de texte | Display S / XS, Body M / S | 34/42, 24/32, 16/28, 14/24 | — |

Le template échoue au seuil AA (4.5:1 pour le texte courant, 3:1 pour le gros
texte et les icônes) sur le gris secondaire, le placeholder, le vert et le
rouge. Règle retenue : ces teintes servent de fonds, de bordures et de
décoration ; pour le texte et les icônes porteuses de sens, on utilise une
variante assombrie (`palette.*.dark` ou `text.secondary` ≥ 4.5:1). C'est
important ici : `success` / `error` / `warning` sont utilisés 124 fois dans
`frontend/src` et portent en partie la direction des preuves.

### Relevé complémentaire (RDS-0b)

- Rayons : cartes 20 px, boutons « … » 10 px, champ de recherche et barre de
  navbar en pilule (30–49 px), barres de progression 21 px.
- Menu latéral (`201:2101`) : 290 px, logo 26 px gras, séparateur à 130 px,
  entrées de 36 px espacées de 20 px, texte 16 px medium, entrée active en gras
  avec barre verticale de 4 px (`#4318FF`, `#7551FF` en sombre) au bord droit.
- Navbar (`201:2093`) : pilule blanche de 61 px, rayon 30 px, ombre
  `14px 17px 40px 4px rgba(112,144,176,0.08)`, champ de recherche `#F4F7FE`.
- Tables (`201:1971`) : titre 24 px gras, en-têtes 14 px medium en capitales,
  séparateur sous l'en-tête, lignes de 49 px, texte 14 px gras.
- Mode sombre (page `1:18051`) : fond `#0B1437`, surfaces `#111C44`,
  primaire `#7551FF`, succès `#01B574`, texte blanc.
- Avertissement : le template n'en définit pas ; `#FFB547` (convention Horizon)
  en sombre, `#A15C00` en clair pour le contraste.
- Le quota Figma MCP de l'offre Starter a été atteint pendant ce relevé : la
  suite du chantier s'appuie sur ces valeurs et les captures déjà faites.

### Choix de la phase 1

- `src/theme/` : `tokens.ts` (valeurs), `createAppTheme.ts` (thème clair et
  sombre), `ColorModeContext.tsx` + `useColorMode.ts` (mode mémorisé côté
  client). Test : `src/theme/__tests__/createAppTheme.test.tsx` vérifie le
  contraste AA de toutes les couleurs de texte sur fond et surface.
- Couleurs de texte conformes AA : gris secondaire `#5D6A93` (au lieu de
  `#707EAE` / `#A3AED0`), succès `#007A52`, erreur `#C4392D`, avertissement
  `#A15C00`, info `#0B6BCB` en clair ; en sombre, primaire `#9F86FF` avec texte
  foncé sur les boutons pleins (le `#7551FF` du template n'atteint pas 4.5:1 sur
  `#111C44`).
- `theme.shape.borderRadius` = 10 : les `sx={{ borderRadius: 1 | 2 }}` existants
  donnent 10 / 20 px.
- Le mode **par défaut reste clair** tant que les vues n'ont pas été vérifiées en
  sombre ; suivre `prefers-color-scheme` est reporté à RDS-25.
- Direction des preuves : déjà portée par un libellé ou un score à côté de la
  couleur (`InferenceBlock`, `SourceRelationsSection`, `InferencesView`).

## Navigation cible

État actuel (`frontend/src/components/Layout.tsx:36`,
`layout/DesktopNavigation.tsx`, `layout/MobileDrawer.tsx`) : barre horizontale
avec Accueil, Entités (+ sous-menu catégories), Sources, Recherche, File de
revue (superuser). Relations, Inférences et les outils de contribution ne sont
accessibles que par des liens internes ; Admin n'est atteint que via le menu
profil ou Paramètres.

Sidebar (sections masquées selon les droits) :

- **Explorer**
  - Accueil `/`
  - Entités `/entities`, avec les catégories UI en sous-items repliables
  - Sources `/sources`
  - Relations `/relations`
  - Inférences `/inferences`
- **Contribuer** (connecté, repliable)
  - Ajouter une source `/sources/new`
  - Import PubMed `/sources/import-pubmed`
  - Découverte de sources `/sources/smart-discovery`
  - Extraction en masse `/sources/bulk-extraction`
  - Importer des sources `/sources/import`, des entités `/entities/import`
  - Créer une entité `/entities/new`, une relation `/relations/new`,
    des relations en lot `/relations/batch`
- **Administration** (superuser)
  - File de revue `/review-queue`
  - Administration `/admin`
- **Pied de sidebar** : « Signaler un bug ».

Navbar : fil d'Ariane, titre de page, recherche globale en pilule, bascule
clair/sombre, choix de langue, avatar avec menu profil (Profil, Mot de passe,
Paramètres, Déconnexion ; Admin y reste pour les superusers).

## Plan

Chaque phase se termine par : `tsc --noEmit`, lint et tests unitaires verts,
tests e2e touchés réparés, captures sur dev. On ne laisse pas de tests cassés
d'une phase à l'autre.

### Phase 0 — Préparation
- [x] RDS-0a Chantier backend clos le 2026-12-02. **Commit de référence pour
  toute release pendant la refonte : `7a41b18`** (`scripts/demo.sh release 7a41b18`).
- [x] RDS-0b Compléter le relevé Figma : rayons (cartes, boutons, champs),
  couleur d'avertissement, dégradé « Gradient Style 1 », palette complète de la
  page sombre `1:18051`.
- [x] RDS-0c Captures « avant » des pages principales (accueil, listes, détail
  entité, détail source, file de revue, connexion) à 375 px et 1440 px, gardées
  dans `.temp/redesign/before/`.

### Phase 1 — Fondations du thème
- [x] RDS-1 Module de thème `frontend/src/theme/` (palette clair et sombre,
  typo, formes, ombres, overrides de composants), branché dans
  `frontend/src/main.tsx` à la place du `createTheme` minimal actuel.
- [x] RDS-2 Ajouter `@fontsource/dm-sans` (poids 400, 500, 700) et l'importer
  dans `main.tsx`.
- [x] RDS-3 Overrides MUI : `Card`/`Paper` (rayon, ombre douce, sans bordure),
  `Button` (rayon arrondi, sans majuscules), `TextField`, `Chip`, `Tabs`,
  `Table` (en-têtes en petites capitales, sans quadrillage), `Dialog`, `Menu`,
  `Tooltip`, `Alert`, `Snackbar` (notifications de
  `notifications/NotificationContext.tsx`).
- [x] RDS-4 Mode sombre : préférence stockée côté client (lecture et écriture
  protégées), `prefers-color-scheme` par défaut. La bascule visible arrive avec
  la navbar en phase 2.
- [x] RDS-5 Variantes de couleurs sémantiques conformes AA pour le texte et les
  icônes (voir la règle sous le tableau des tokens) ; vérifier sur les écrans
  de synthèse et de contradictions que la direction des preuves reste
  distinguable, y compris sans la couleur (icône ou libellé).

### Phase 2 — Coquille et navigation
- [x] RDS-6 Nouveau `AppShell` : sidebar fixe 290 px (référence `201:2101`),
  contenu sur fond `#F4F7FE`, largeur fluide au lieu de
  `Container maxWidth="lg"`. Sidebar permanente à partir de `lg`.
- [x] RDS-7 Navigation décrite dans un seul fichier
  (`frontend/src/config/navigation.ts`), consommé par la sidebar et le tiroir
  mobile ; fin de la duplication entre `DesktopNavigation` et `MobileDrawer`.
- [x] RDS-8 Sidebar : sections, état actif (texte primaire + barre verticale),
  sous-items des catégories d'entités, filtrage par droits, navigation au
  clavier.
- [x] RDS-9 Navbar : fil d'Ariane, titre de page, `GlobalSearch` restylé,
  bascule thème, `LanguageSwitch`, `ProfileMenu`. Le fil d'Ariane s'appuie sur
  le `handle` des routes (`createBrowserRouter`, `app/routes.tsx`) ; pour les
  pages de détail, la vue fournit le libellé (nom de l'entité ou de la source)
  via un contexte de titre de page, sans requête supplémentaire.
- [x] RDS-10 Sous `lg` : sidebar en tiroir temporaire qui se ferme après
  navigation, navbar compacte, recherche via `MobileSearchDialog` restylé.
- [x] RDS-10b Supprimer la route `/notification-demo` et
  `frontend/src/views/NotificationDemoView.tsx`, avec leurs tests.
- [x] RDS-11 Nouvelles clés i18n de menu et de sections dans
  `frontend/src/i18n/en.json` et `fr.json`.
- [x] RDS-12 Réécrire `components/__tests__/Layout.test.tsx` et
  `MobileDrawer.test.tsx` ; adapter `e2e/tests/navigation/navigation.spec.ts`,
  `search/global.spec.ts`, `i18n/language-switch.spec.ts` et les autres specs
  qui passent par la barre actuelle (`auth/token-refresh`,
  `synthesis/viewing`, `disagreements/viewing`, `sources/export`,
  `relations/export`), avec des sélecteurs par rôle ARIA.

Choix de la phase 2 :
- Le titre de page reste dans la page (son `h…`) ; la navbar ne porte que le
  fil d'Ariane (section / entrée active, ou page hors menu). Il est calculé
  depuis `config/navigation.ts` (entrée la plus longue qui correspond), pas
  depuis des `handle` de routes : aucune route n'a eu à changer.
- Sur téléphone, le fil d'Ariane ne montre que la page courante.
- `GlobalSearch` n'a plus de libellé flottant (pilule) ; son nom accessible
  reste « Search the knowledge base ».
- e2e : `navigation.spec.ts` et `search/global.spec.ts` adaptés (sidebar par
  rôle `navigation` « Navigation », recherche depuis la navbar). Suites
  navigation, search et i18n lancées sur la pile `docker-compose.e2e.yml` :
  14 réussis, 5 échecs **identiques sur le commit d'avant la refonte
  (`7a41b18`)**, donc préexistants (voir RDS-E1).

- [x] RDS-E1 (corrigé le 2026-12-04 : une requête /me ou refresh interrompue ne
  déconnecte plus ; aides de test mises à jour ; suite e2e verte, 190 passés)
  Échecs e2e préexistants, hors refonte (constatés le 2026-12-02 sur
  `7a41b18` et après la phase 2) :
  `e2e/tests/search/global.spec.ts:15`, `:33`, `:53`, `:100` — après
  `loginAsAdminViaAPI`, `/search` et `/entities/new` affichent la page de
  connexion (`POST /api/auth/refresh` → 401) ; et
  `e2e/tests/i18n/language-switch.spec.ts:59` attend que le titre « Sources »
  change en français, alors que le mot est identique dans les deux langues.
  À corriger : la session injectée par l'aide de test (ou le refresh), et
  l'assertion i18n (viser un libellé qui diffère entre EN et FR).
  Observé aussi à la main sur la pile e2e : après connexion, un rechargement
  complet de page perd la session (`POST /api/auth/refresh` → 401 « Refresh
  token cookie is missing »), alors que le cookie `refresh_token` est bien posé
  (`HttpOnly; Path=/api/auth; SameSite=lax`, sans `Secure`). Piste : le front
  sur `:3001` appelle l'API sur `:8001`.

### Phase 3 — Composants partagés
- [x] RDS-13 `PageHeader` (titre `h1`, sous-titre, actions). Il n'alimente pas
  la navbar : le titre reste dans la page (choix de la phase 2).
- [x] RDS-14 `StatCard` (icône ronde, libellé, valeur).
- [x] RDS-15 `DataTableCard` : table dans une carte avec titre, actions,
  filtres et pagination (frame Tables `101:9569`), avec une variante dense pour
  les vues de preuves.
- [x] RDS-16 Badges de statut (approuvé / en attente / rejeté / erreur) :
  icône + libellé, jamais la couleur seule.
- [x] RDS-17 États communs : chargement (squelettes), vide, erreur.
- [x] RDS-18 Restyler les blocs métier transverses : `InferenceBlock`,
  `EvidenceTrace`, `ExtractionPreview`, `ExtractedRelationsList`, composants
  `synthesis/`, `disagreements/`, `evidence/`, `filters/FilterDrawer`.

Choix de la phase 3 :
- Composants dans `frontend/src/components/ui/` : `PageHeader`, `StatCard`,
  `SectionCard`, `DataTableCard` (avec `dense`), `StatusBadge` (icône +
  libellé), `LoadingState` / `EmptyState` / `ErrorState`. Tests :
  `components/ui/__tests__/ui.test.tsx`.
- `ErrorState` a le rôle `alert` et affiche toujours le message : un échec de
  chargement ne peut pas passer pour « aucune donnée ».
- RDS-18 : le thème suffit pour la plupart des blocs métier. Corrections
  ciblées : table des preuves dans `DataTableCard` dense avec colonnes Rôles et
  Source élargies ; en-têtes de table à interligne serré ; `EvidenceTrace` sans
  `text.disabled` ; **page entité : la lecture calculée affiche un état de
  chargement au lieu de « No data » / « No computed relationships » pendant les
  ~5 s de l'API d'inférence** (`InferenceSection`, `EntityAISynthesisBlock`).
- Reste pour la phase 4 : `text.disabled` dans `ReviewQueueView.tsx:277–318`
  (passer à `StatCard` avec `hint`) ; en-tête « Confidence » coupé dans les
  tables des désaccords (`components/disagreements/`).

- [x] RDS-E3 (corrigé le 2026-12-02 : affichage progressif dans
  `InferenceBlock`, contradictions et affirmations disputées toujours listées
  en premier ; sur prod le bouton de synthèse IA restait grisé ~10 s sur
  ordinateur et bien plus sur téléphone). La fiche entité rend toutes les affirmations d'un
  coup : ~430 000 px de haut pour fibromyalgia (970 claims), au point qu'une
  capture d'écran Chromium sort blanche. Paginer ou replier `InferenceBlock`
  par type de relation (`components/entity/InferenceSection.tsx`).
- [x] RDS-E4 (corrigé le 2026-12-04 : jeu de données aligné sur la forme réelle
  des extractions, résumé en chaîne) Le jeu de données e2e de la file de revue
  (`backend/app/api/test_helpers.py:148`) stocke `summary` sous forme
  `{"en": ...}` alors que le schéma (`backend/app/llm/schemas.py:134`) et le type
  frontend (`frontend/src/types/extraction.ts:28`) attendent une chaîne ; les
  7 899 extractions réelles de dev sont des chaînes. Résultat : la file de revue
  plante sur la pile e2e (« Objects are not valid as a React child »). Corriger
  le jeu de données de test.
- [ ] RDS-E2 (atténué le 2026-12-05 : cache des lectures 12 h, 0,2 s une fois
  chaud ; premier appel encore ~3,7 s en prod ; depuis le 2026-12-05,
  `scripts/warm-readings.sh` préchauffe aussi `/detail` pour 40 entités) `GET /api/inferences/entity/{id}/detail` prend
  ~4,7 s sur dev pour fibromyalgia (970 claims, 1 315 preuves, mesuré le
  2026-12-02). À examiner côté backend ; l'interface l'affiche désormais comme
  un chargement.

### Phase 4 — Vues (36 vues, par lots)
Pour chaque lot : remplacer les couleurs codées en dur des `sx` par les tokens
du thème (8 fichiers en contiennent aujourd'hui) et passer sur les composants
de la phase 3.
- [x] RDS-19 (fait en phase 5) Accueil (`HomeView`) : compteurs entités, sources, relations à
  partir du `total` des listes paginées existantes, dernières sources, accès
  rapides. Pas de compteur d'inférences : elles sont calculées à la lecture et
  aucun endpoint ne fournit de total.
  Fait : bandeau sur le dégradé de marque (`brand` du thème, plus de
  `#667eea`/`#764ba2`), `StatCard` entités / sources / relations avec actions
  Créer / Tout voir, pastilles d'icône harmonisées. Le total des relations est
  chargé à part et affiche « Total indisponible » s'il échoue. « Dernières
  sources » non fait : l'ordre renvoyé par `listSources` n'est pas garanti
  chronologique.
- [x] RDS-20 Listes : `EntitiesView`, `SourcesView`, `RelationsView`,
  `InferencesView`, `SearchView`.
  Lot 1 fait le 2026-12-02 : `PageHeader` + `DataTableCard` sur les cinq
  listes, états vide / chargement / erreur communs, nouveau `DirectionBadge`
  (soutient / contredit / neutre, icône + libellé). Corrigé au passage :
  traduction `inferences.showing` qui attendait `{{count}}` alors que le code
  passe `rows` / `entities` / `total` (le sous-titre affichait la variable
  brute) ; `PageHeader` laisse passer les actions sous le titre quand elles
  sont nombreuses (Sources en a 8).
- [x] RDS-21 Détails : `EntityDetailView`, `SourceDetailView`,
  `RelationDetailView`, `ClaimDetailView`, `SynthesisView`, `EvidenceView`,
  `DisagreementsView`, `ExplanationView`.
  Lot 2 fait le 2026-12-02 : nouvel `EntityPageHeader` (fil d'Ariane, titre,
  actions, onglets Vue d'ensemble / Synthèse / Désaccords / Preuves) sur la
  fiche entité, la synthèse, les désaccords, les preuves et l'affirmation ;
  en-têtes `PageHeader` pour source et relation ; compteurs de synthèse et de
  désaccords en `StatCard` ; tables soutien / contradiction empilées sous
  `xl` (elles débordaient côte à côte) ; fil d'Ariane tronqué pour les titres
  de source longs. `ExplanationView` n'est qu'une redirection : rien à faire.
- [x] RDS-22 Formulaires : création / édition entité, source, relation,
  imports, PubMed, découverte, extraction en masse.
  Lot 3 fait le 2026-12-02 : `PageHeader` (titre, description, bouton retour
  libellé au lieu d'une icône sans nom) sur les 12 vues de formulaire et
  d'import ; formulaires dans une `SectionCard` de 960 px max, alignée à
  gauche. Vérifié par captures sur la pile e2e connectée en admin. Corrigé :
  la section Contribuer du menu restait repliée quand on arrivait sur une de
  ses pages par navigation interne. Non traité (préexistant) :
  `PubMedImportView` et `BulkSourceExtractionView` ne passent pas par i18n
  (textes anglais en dur).
- [x] RDS-23 `AdminView` et `ReviewQueueView` (même flux, nouveau style).
  Lot 4 fait le 2026-12-02 : `PageHeader` + onglets soulignés pour
  l'administration, compteurs en `StatCard` sur l'administration et la file de
  revue (plus aucun `text.disabled` dans `frontend/src`). Vérifié sur la pile
  e2e. Pendant ces captures, la pile e2e exposée publiquement a été exploitée :
  voir la section « Security » de `TODO.md` (corrigé : ports sur 127.0.0.1).
- [x] RDS-24 Compte : `AccountView` (d'après Sign In `101:9004`), mot de passe
  oublié / réinitialisation / vérification e-mail, `ProfileView`,
  `SettingsView`, `ChangePasswordView`.

  Lot 5 fait le 2026-12-02 : nouvel `AuthCard` (carte centrée, titre `h1`,
  champs à libellé au-dessus via `LabelledField`) pour la connexion et les
  quatre pages mot de passe oublié / réinitialisation / vérification d'e-mail /
  renvoi, qui étaient en HTML brut avec des couleurs codées en dur (illisibles
  en mode sombre) ; `PageHeader` + cartes pour profil, paramètres, mot de passe.
  (Correction : l'accueil, RDS-19, avait été oublié ; repéré par l'audit de la
  phase 5 et fait à ce moment-là.)

### Phase 5 — Finition et livraison
- [x] RDS-25 Contrôle d'accessibilité : contrastes réels à l'écran en clair et
  sombre, focus visibles, navigation clavier complète, cibles tactiles ≥ 44 px.
  Fait le 2026-12-02. Audit axe-core 4.10 (WCAG 2 A/AA) sur 11 pages de dev,
  en clair et en sombre : d'abord `list` (sections du menu), un indicateur de
  chargement sans nom, et en sombre du texte blanc sur puces sémantiques
  (3,3:1), un lien « Forgot password? » en `#1976d2`, des boutons blancs à
  texte violet ; après corrections **22/22 pages sans violation**. Zones
  tactiles : boutons et onglets à 44 px min. sur écran tactile
  (`pointer: coarse`), 0 cible trop petite mesurée sur 3 pages à 375 px.
  Clavier : contour de focus net (`Mui-focusVisible`), lien « Aller au
  contenu ». Dernières couleurs codées en dur retirées (inscription, puces de
  catégorie à texte calculé par `getContrastText`). Le mode suit désormais
  `prefers-color-scheme` quand l'utilisateur n'a rien choisi.
- [x] RDS-26 Captures « après » comparées à RDS-0c, en clair et sombre,
  375 / 768 / 1440 px.
- [x] RDS-27 Mettre à jour `docs/product/UX.md` (écarts listés plus haut) et
  `AGENTS.md`, dont la section « Local environment » décrit encore
  `algiagraph.com` comme stack de dev.
  RDS-26 fait : 48 captures « après » (8 pages × 375 / 768 / 1440 px × clair /
  sombre) comparées aux 16 « avant » dans une page privée :
  https://claude.ai/artifact/StUtJzAyYDWpkiXTuQkDY9 (fichiers dans
  `.temp/redesign/before/` et `after/`, non versionnés).
  RDS-27 fait : `docs/product/UX.md` (barre latérale + navbar, point de rupture
  `lg`, menu à trois sections, tiroirs de filtres à droite, langage visuel) et
  `AGENTS.md` (piles démo / dev / local / e2e réelles, ports e2e en boucle
  locale).
- [x] RDS-28 Release de `HEAD` vers algiagraph.com, sur go explicite, une fois
  les phases 1 à 5 terminées.

## Modules impactés

- `frontend/src/main.tsx`, nouveau `frontend/src/theme/`
- `frontend/src/components/Layout.tsx`, `components/layout/*`,
  `components/ProfileMenu.tsx`, `components/GlobalSearch.tsx`,
  `components/filters/FilterDrawer.tsx`
- nouveau `frontend/src/config/navigation.ts`, `frontend/src/app/routes.tsx`
- `frontend/src/views/*` (36 vues hors `LegacyPropertyRedirect` et
  `NotificationDemoView`), composants métier de `frontend/src/components/`
- `frontend/src/i18n/en.json`, `fr.json`
- `frontend/package.json` (`@fontsource/dm-sans`)
- tests `frontend/src/**/__tests__`, `e2e/tests/**`
- `docs/product/UX.md`, `AGENTS.md`

## Validation

- `cd frontend && npx tsc --noEmit && npm run lint && npm test`
- Suite e2e (`docker-compose.e2e.yml`, voir
  `docs/development/E2E_TESTING_GUIDE.md`) en fin de phase 2 et de phase 4.
- Vérification visuelle sur dev.algiagraph.com à 375, 768 et 1440 px, en clair
  et en sombre.

## Risques

- Release accidentelle d'un état intermédiaire : `demo.sh release` publie
  `HEAD` par défaut ; pendant la refonte, toujours passer le commit de
  référence (RDS-Q4).
- Volume : 36 vues et de nombreux `sx` en ligne. Les overrides globaux de la
  phase 1 apportent l'essentiel du changement visuel ; les vues suivent par
  lots.
- Lisibilité scientifique : le style aéré d'Horizon réduit la densité et ses
  couleurs sémantiques sont trop pâles. Variante dense (RDS-15) et variantes AA
  (RDS-5).
- `InferencesView` charge l'inférence entité par entité
  (`views/InferencesView.tsx:149`) ; la mettre dans le menu principal la rendra
  plus visitée. À surveiller sur dev ; un correctif serait un chantier backend
  séparé.
- Tests e2e cassés par la nouvelle navigation : réparés dans la phase 2 même
  (RDS-12), pas en fin de chantier.

## Statut

done — publié sur algiagraph.com le 2026-12-02 (release `demo-20261202-212333`, commit `b925292`). Retour arrière possible : `make demo-rollback`.
