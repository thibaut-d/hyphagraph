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
  | Main Dashboard | `201:1804` | layout global, sidebar `201:2101`, navbar, cartes KPI, cartes graphiques |
  | Tables | `101:9569` | tables de données (listes entités, sources, relations, file de revue) |
  | Profile | `101:9076` | pages compte / profil / paramètres |
  | Sign In | `101:9004` | connexion, mot de passe oublié, vérification e-mail |
  | Kanban | `101:9286` | piste éventuelle pour la file de revue |
  | NFT Marketplace | `101:10012` | grille de cartes (piste pour la découverte de sources) |

## Objectif

Remplacer l'apparence actuelle (thème MUI par défaut, barre de navigation
horizontale bleue, `Container maxWidth="lg"`) par le langage visuel Horizon :
sidebar fixe à gauche, navbar flottante avec fil d'Ariane et titre de page, fond
gris bleuté, cartes blanches très arrondies à ombre douce, typographie DM Sans,
couleur primaire violet-bleu, mode sombre. La navigation est réorganisée pour
exposer toutes les sections réelles de l'application.

## Décisions de cadrage

- **On reste sur MUI 7.** Horizon UI existe officiellement en Chakra UI et en
  Tailwind, pas en MUI. On reproduit le design via un thème MUI et quelques
  composants d'enveloppe ; on n'importe ni Chakra ni le code du template.
- On reprend le **langage visuel**, pas le contenu du template : pas de
  « NFT Marketplace », de carte bancaire, ni de bloc « Upgrade to PRO ».
- Le **comportement est inchangé** : mêmes routes, mêmes appels API, mêmes
  libellés i18n (hors nouvelles clés de menu). Une refonte, pas une refonte
  fonctionnelle.
- Travail sur dev (`dev.algiagraph.com`) uniquement ; la démo publique ne change
  qu'au moment d'une release explicite (`make demo-release`).

## Tokens relevés dans Figma (mode clair)

Valeurs lues avec `get_variable_defs` sur les frames `201:1804` et `101:9569`.

| Rôle | Token Figma | Valeur |
|---|---|---|
| Primaire | Primary/Purple Blue/500 | `#4318FF` |
| Fond de page | Secondary/Grey/300 | `#F4F7FE` |
| Texte principal (navy) | Secondary/Grey/900 | `#2B3674` |
| Texte secondaire | Secondary/Grey/600 | `#A3AED0` |
| Texte tertiaire | Secondary/Grey/700 | `#707EAE` |
| Placeholder | Secondary/Dark Grey/500 | `#8F9BBA` |
| Bordures / séparateurs | Secondary/Grey/400 · 500 | `#E9EDF7` · `#E0E5F2` |
| Fond léger | Secondary/Dark Grey/100 | `#EFF4FB` |
| Succès | Secondary/Positive | `#05CD99` |
| Erreur | Secondary/Negative | `#EE5D50` |
| Surface | Primary White | `#FFFFFF` |
| Ombre carte | Soft Shadow Style 1 | `0 18px 40px #7090B01F` |
| Police | — | DM Sans 500 / 700, letter-spacing -2 % |
| Échelle de texte | Display S / XS, Body M / S | 34/42, 24/32, 16/28, 14/24 |

À extraire encore : rayon des cartes et des boutons, couleur d'avertissement,
dégradé « Gradient Style 1 », palette complète du mode sombre (page `1:18051`).

## Navigation cible

État actuel (`frontend/src/components/Layout.tsx:36`,
`layout/DesktopNavigation.tsx`, `layout/MobileDrawer.tsx`) : barre horizontale
avec Accueil, Entités (+ sous-menu catégories), Sources, Recherche, File de
revue (superuser). Relations, Inférences et tous les outils de contribution
(imports, découverte, extraction en masse) ne sont accessibles que par des liens
internes ; Admin n'est atteint que via le menu profil ou Paramètres.

Sidebar proposée (sections masquées selon les droits) :

- **Explorer**
  - Accueil `/`
  - Entités `/entities`, avec les catégories UI en sous-items repliables
  - Sources `/sources`
  - Relations `/relations`
  - Inférences `/inferences`
  - (pas d'entrée Recherche : elle vit dans la navbar, cf. RDS-Q1)
- **Contribuer** (connecté)
  - Ajouter une source `/sources/new`
  - Import PubMed `/sources/import-pubmed`
  - Découverte de sources `/sources/smart-discovery`
  - Extraction en masse `/sources/bulk-extraction`
  - Imports (entités / sources) `/entities/import`, `/sources/import`
  - Créer entité / relation `/entities/new`, `/relations/new`, `/relations/batch`
- **Administration** (superuser)
  - File de revue `/review-queue`
  - Administration `/admin` (nettoyage du graphe, fusion d'entités…)
- **Pied de sidebar** : nom du site, version, lien « Signaler un bug ».

Navbar (en haut de la zone de contenu, comme Horizon) : fil d'Ariane, titre de
page, recherche globale, bascule clair/sombre, choix de langue, avatar avec menu
profil (Profil, Mot de passe, Paramètres, Déconnexion). Le bouton « Signaler un
bug » peut rester dans la navbar ou passer en pied de sidebar.

Décisions (2026-12-02) :
- [x] RDS-Q1 Recherche : champ en pilule dans la navbar, page `/search`
  conservée pour les résultats complets, **pas d'entrée dans la sidebar**.
- [x] RDS-Q2 Contribuer : section détaillée et repliable, une entrée par outil,
  visible seulement une fois connecté.
- [x] RDS-Q3 `/notification-demo` : à supprimer (route et `NotificationDemoView`).

## Plan

### Phase 1 — Fondations du thème
- [ ] RDS-1 Extraire un module de thème `frontend/src/theme/` (palette, typo,
  formes, ombres, overrides de composants) et le brancher dans
  `frontend/src/main.tsx` à la place du `createTheme` minimal actuel.
- [ ] RDS-2 Charger DM Sans (paquet `@fontsource/dm-sans`, pas de CDN, pour
  rester utilisable hors ligne et sans fuite vers un tiers).
- [ ] RDS-3 Overrides MUI : `Card`/`Paper` (rayon, ombre douce, sans bordure),
  `Button` (primaire plein, rayon arrondi, sans majuscules), `TextField`
  (fond clair, bordure `#E0E5F2`), `Chip`, `Tabs`, `Table`
  (en-têtes gris `#A3AED0` en petites capitales, lignes sans quadrillage),
  `Dialog`, `Menu`, `Tooltip`, `Alert`.
- [ ] RDS-4 Mode sombre : palette relevée sur la page `1:18051`, préférence
  stockée côté client, respect de `prefers-color-scheme` par défaut.
- [ ] RDS-5 Supprimer les couleurs codées en dur dans les `sx` des vues au profit
  des tokens du thème (inventaire à faire avec `grep` sur `#`, `rgb(`,
  `color: "…"` dans `frontend/src`).

### Phase 2 — Coquille et navigation
- [ ] RDS-6 Nouveau `AppShell` : sidebar fixe 290 px (référence `201:2101`),
  contenu sur fond `#F4F7FE`, largeur fluide au lieu de
  `Container maxWidth="lg"`.
- [ ] RDS-7 Définir la navigation dans un seul fichier de config
  (`frontend/src/config/navigation.ts`) consommé par la sidebar desktop et le
  tiroir mobile ; supprimer la duplication actuelle entre `DesktopNavigation`
  et `MobileDrawer`.
- [ ] RDS-8 Sidebar : sections, état actif (texte primaire + barre verticale à
  droite comme dans Horizon), sous-items des catégories d'entités, filtrage par
  droits (`requiresAuth`, `requiresSuperuser`).
- [ ] RDS-9 Navbar : fil d'Ariane généré depuis les routes, titre de page,
  `GlobalSearch` restylé en pilule, bascule thème, `LanguageSwitch`,
  `ProfileMenu`.
- [ ] RDS-10 Mobile (< md) : sidebar en tiroir temporaire, navbar compacte,
  recherche via `MobileSearchDialog` restylé.
- [ ] RDS-10b Supprimer la route `/notification-demo` et
  `frontend/src/views/NotificationDemoView.tsx` (RDS-Q3), avec leurs tests.
- [ ] RDS-11 Nouvelles clés i18n de menu et de sections dans
  `frontend/src/i18n/en.json` et `fr.json`.

### Phase 3 — Composants partagés
- [ ] RDS-12 `PageHeader` (titre, sous-titre, actions) utilisé par toutes les
  vues de liste et de détail.
- [ ] RDS-13 `StatCard` (icône ronde + libellé gris + valeur navy) pour les
  compteurs de l'accueil et de l'administration.
- [ ] RDS-14 `DataTableCard` : table dans une carte avec titre, menu « … »,
  filtres et pagination, d'après le frame Tables `101:9569`.
- [ ] RDS-15 Badges de statut (approuvé / en attente / rejeté / erreur) sur le
  modèle « Complex Table » : pastille d'icône colorée + libellé.
- [ ] RDS-16 Restyler les blocs métier transverses : `InferenceBlock`,
  `EvidenceTrace`, `ExtractionPreview`, `ExtractedRelationsList`, composants
  `synthesis/`, `disagreements/`, `evidence/`.

### Phase 4 — Vues
- [ ] RDS-17 Accueil (`HomeView`) façon tableau de bord : compteurs (sources,
  entités, relations, inférences), dernières sources ingérées, accès rapides.
  Données issues des endpoints existants uniquement.
- [ ] RDS-18 Listes : `EntitiesView`, `SourcesView`, `RelationsView`,
  `InferencesView`, `SearchView` sur `DataTableCard`.
- [ ] RDS-19 Détails : `EntityDetailView`, `SourceDetailView`,
  `RelationDetailView`, `ClaimDetailView`, `SynthesisView`, `EvidenceView`,
  `DisagreementsView`, `ExplanationView` en grille de cartes.
- [ ] RDS-20 Formulaires : création / édition entité, source, relation, imports,
  PubMed, découverte, extraction en masse.
- [ ] RDS-21 Administration et `ReviewQueueView` (évaluer la vue Kanban
  `101:9286` pour la file de revue, sans changer le flux).
- [ ] RDS-22 Compte : `AccountView` (connexion, d'après Sign In `101:9004`),
  mot de passe oublié / réinitialisation / vérification e-mail, `ProfileView`,
  `SettingsView`, `ChangePasswordView`.

### Phase 5 — Finition et livraison
- [ ] RDS-23 Mettre à jour les tests unitaires de navigation
  (`frontend/src/components/__tests__`, `views/__tests__`) et les tests e2e qui
  dépendent de la barre actuelle : `e2e/tests/navigation/navigation.spec.ts`,
  `search/global.spec.ts`, `i18n/language-switch.spec.ts`,
  `auth/token-refresh.spec.ts`, `synthesis/viewing.spec.ts`,
  `disagreements/viewing.spec.ts`, `sources/export.spec.ts`,
  `relations/export.spec.ts`.
- [ ] RDS-24 Contrôle d'accessibilité : contrastes du gris `#A3AED0` sur blanc
  (probablement sous 4.5:1 pour du texte courant ; le réserver aux libellés
  secondaires ou l'assombrir), navigation clavier de la sidebar, focus visibles.
- [ ] RDS-25 Captures avant / après des pages principales en clair et sombre,
  desktop et mobile, sur dev.
- [ ] RDS-26 Release vers algiagraph.com (sur go explicite).

## Modules impactés

- `frontend/src/main.tsx`, nouveau `frontend/src/theme/`
- `frontend/src/components/Layout.tsx`, `components/layout/*`,
  `components/ProfileMenu.tsx`, `components/GlobalSearch.tsx`
- nouveau `frontend/src/config/navigation.ts`
- `frontend/src/views/*` (38 vues), composants métier de `frontend/src/components/`
- `frontend/src/i18n/en.json`, `fr.json`
- `frontend/package.json` (police)
- tests `frontend/src/**/__tests__`, `e2e/tests/**`

## Validation

- `cd frontend && npx tsc --noEmit && npm run lint && npm test`
- Suite e2e (`docker-compose.e2e.yml`, voir `docs/development/E2E_TESTING_GUIDE.md`)
- Vérification visuelle sur `dev.algiagraph.com` à 375 px, 768 px et 1440 px,
  en clair et en sombre.

## Risques

- Volume : 38 vues et de nombreux `sx` en ligne. Mitigation : poser thème et
  coquille d'abord ; l'essentiel du gain visuel vient des overrides globaux,
  les vues suivent ensuite par lots.
- Tables denses : le style aéré d'Horizon réduit la densité, alors que les
  vues de preuves sont riches en données. Prévoir une variante compacte.
- Tests e2e cassés par le changement de navigation : adapter les sélecteurs
  aux rôles ARIA (`navigation`, `link`) plutôt qu'à la structure.
- Contraste du gris secondaire (voir RDS-24).

## Statut

planned — plan rédigé le 2026-12-02, aucune implémentation commencée.
