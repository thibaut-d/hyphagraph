# Recommandations sur les douleurs chroniques

[Répertoire français et liens vers le graphe](../../../docs/research/DOULEURS_CHRONIQUES.md)

[Détail des 142 énoncés fédéraux américains](../../../docs/research/DOULEURS_CHRONIQUES_US.md) · [250 ajouts sur la douleur chronique](../../../docs/research/DOULEURS_CHRONIQUES_TRANSVERSALES.md)

Ce registre de décembre 2026 sert à retrouver des énoncés dans des éditions précises. Il complète les recherches PubMed. Les deux scripts utilisent les dépendances existantes du backend.

## Préparer le lot

Depuis `backend/`, dans un environnement configuré pour HyphaGraph, utiliser le cache qui contient la transcription HHS décrite ci-dessous.

```sh
uv run python scripts/prepare_pain_guidance.py ../.temp/guidance
uv run python scripts/import_pain_guidance.py ../.temp/guidance/guidance.json
```

La première commande télécharge les documents manquants, sauf la transcription HHS, et met en cache les fichiers sous `.temp/`. Pour une nouvelle récupération, partir d’un répertoire contenant uniquement `hhs.pages.json`. La seconde commande exécute l'import sur la base configurée et annule la transaction. L'option `--apply` valide la transaction après les contrôles. Le fichier du lot contient des extraits de sources. Le conserver hors du dépôt. Utiliser uniquement un lot préparé localement à partir du registre vérifié.

- `sources.json` associe une clé à une édition, son organisme, sa juridiction, son périmètre et son URL. Seuls les identifiants bibliographiques vérifiés figurent dans les champs DOI et PMID.
- `statements.tsv` relie une entrée à son passage, ses participants et sa formulation française. Les positions servent à retrouver et comparer les entrées. Le grade reste celui de l'auteur. Une case vide indique qu'aucun grade distinct n'est renseigné pour ce passage.
- Les pages PDF sont comptées à partir de 1. Les documents HTML et résumés ont une page logique. Après réduction des blancs à une espace, `start` est inclus et `end` exclu, en caractères à partir de 0. Le SHA-256 de chaque document porte sur les extraits ordonnés joints par un saut de ligne. L'empreinte contrôle la reproduction du passage. Elle ne valide ni la paraphrase ni la pertinence clinique. Pour un passage à cheval sur deux pages, le repère pointe vers l'extrait retenu.
- `concepts.tsv` autorise la création des seuls concepts manquants identifiés dans ce corpus, avec une mention exacte. La résolution des synonymes et décompositions existantes est prioritaire.

## Transcription du rapport HHS

Le serveur du [rapport HHS de 2019](https://www.hhs.gov/sites/default/files/pmtf-final-report-2019-05-23.pdf) a refusé le téléchargement direct lors de la collecte. Les 22 passages proviennent de la lecture du PDF dans l’index web. Le format `pdf_transcript` exige le fichier externe `hhs.pages.json`, avec `url` et un dictionnaire `pages` indexé par numéro de page PDF sous forme de chaîne. Les positions concernent les extraits retenus sur chaque page, dans l’ordre du rapport et séparés par une espace. La préparation contrôle l’URL et l’empreinte des passages.

Pour reproduire ce lot depuis une base déjà alimentée, la requête PostgreSQL suivante restitue le JSON du cache. Enregistrer le résultat seul en UTF-8 dans le répertoire de préparation. Cette restauration a été comparée à la transcription initiale. Un contrôle indépendant du contenu requiert de relire les pages du rapport.

```sql
WITH pages AS (
    SELECT sr.url, split_part(rr.scope->>'passage_url', '#page=', 2) AS page,
           string_agg(st.matched_span, ' ' ORDER BY rr.scope->>'guidance_key') AS excerpt
    FROM source_revisions sr
    JOIN staged_extractions st ON st.source_id = sr.source_id
    JOIN relation_revisions rr ON rr.relation_id = st.materialized_relation_id
    WHERE sr.is_current AND rr.is_current
      AND sr.source_metadata->>'guidance_document' = 'hhs'
      AND rr.scope->>'guidance_batch' = 'pain-guidance-2026-12'
    GROUP BY sr.url, split_part(rr.scope->>'passage_url', '#page=', 2)
)
SELECT json_build_object('url', url, 'pages', json_object_agg(page, excerpt))
FROM pages GROUP BY url;
```

## Textes fédéraux américains

L’émetteur (`issuer`, puis `origin` dans le graphe) permet de sélectionner les textes du CDC, du VA/DoD, du NIH (NIAMS, NIDCR, NIDDK) et de la FDA. Le domaine de l’hébergeur ne suffit pas à identifier l’émetteur. Le site de l’État de Californie héberge par exemple un guide de l’ACOEM.

| Valeur de `guidance_type` | Contenu fédéral | Type de source | Nombre d’énoncés |
|---|---|---|---:|
| `guideline` | Guides cliniques et exemples d’application | `guideline` | 84 |
| `task_force_report` | Rapport du groupe interagences HHS | `report` | 22 |
| `patient_guidance` | Fiches destinées aux patients | `report` | 33 |
| `safety_communication` | Alerte de pharmacovigilance | `report` | 3 |

Dans les fiches grand public, l’année de révision est celle affichée par l’organisme. Les fiches et l’alerte n’ont pas de grade clinique. La clé `cmi` identifie le guide sur la maladie chronique multisymptomatique. Les points 3 à 9 citent plusieurs syndromes et chaque point garde un identifiant unique. Un comptage par syndrome peut donc inclure une même relation dans plusieurs catégories. La clé `fdags` cible le risque de dépression respiratoire, toutes indications confondues.

## Contrôles dans le graphe

Le guide CDC conserve son identifiant et ses quatre relations antérieures. Le registre place les onze ajouts après ces quatre lignes. Le champ `previous_sha256` autorise une extension uniquement si la sélection précédente correspond exactement au début de la nouvelle, avec les mêmes identifiants bibliographiques, le même texte et les mêmes empreintes de relations. Le script vérifie les extractions conservées avant de créer une révision de la source. Une sélection altérée ou une relation écartée bloque l’extension. Les extractions portant sur un trouble de l’usage doivent rester reliées au diagnostic.

Le script identifie les notices par URL, titre, PMID ou DOI et vérifie les passages avant de réutiliser une notice. En cas de conflit, vérifier l'édition et les révisions existantes. Une nouvelle édition demande un examen des différences. Ne pas remplacer une empreinte simplement pour faire passer un contrôle.

Les services habituels créent les sources et leurs révisions, valident les passages et matérialisent les extractions du lot uniquement. L'utilisateur d'import est le premier administrateur actif par date de création, comme dans `ingest.py`. Le modèle d'indexation est enregistré. Aucun réviseur humain n'est renseigné. La vérification automatique porte sur l'extrait et la structure. Les paraphrases françaises sont fournies dans `assertion_text` et dans les notes, dont le service actuel utilise la clé `en` par défaut, quelle que soit la langue du texte.

Le vocabulaire actuel emploie la relation `other` et les rôles `condition` et `target`. La position est portée par `scope.guidance_position`. La direction d'effet reste vide. La mention « Neutral » sur une fiche source ne préjuge donc pas de la position de l'auteur. `evidence_context.statement_kind=background` exclut ces énoncés des votes d'efficacité. `guidance_batch=pain-guidance-2026-12` et `guidance_key` identifient chaque ligne.

En vérification, relire les relations courantes via `/api/relations/by-source/{source_id}`, comparer les repères, rôles et grades, puis relancer la commande sans `--apply`. Le rapport doit indiquer zéro ajout pour les sources et les relations et une liste vide pour les nouveaux concepts. Le test ciblé est `tests/test_pain_guidance.py`.

## Sept passages HAS pour les consultations du 28 décembre 2026

Le registre préparé passe de 563 à 570 passages, répartis sur 36 documents. Ce décompte décrit le registre et ne prouve pas l’application en base. Reproduire les positions avec pypdf 6.5.0. Une autre extraction, en particulier avec 6.10.0, peut décaler les pages 17 et 31 du guide. Si une empreinte diffère, vérifier le PDF et les limites du passage avant toute nouvelle indexation.

- Les 16 entrées initiales de `path` restent dans le même ordre. Les lignes Neurologie et Cancérologie suivent le numéro de tableau 4 imprimé, pages 31 et 32. Les exemples d’affections graves du § 2.2 précèdent la conduite générale, qui garde sa propre relation.
- Les deux paragraphes de `oncopain` viennent de la fiche spécifique à la douleur du cancer. La portée du document `opi` reste inchangée.
- La fiche `gonalgie` distingue les indications de l’imagerie de deuxième intention du recours spécialisé. Le passage `apsarthrose` concerne la hanche uniquement et s’arrête à la référence 79.

Vérifier après import la conservation des relations précédentes, les rôles effectifs et les révisions attribuées. Une relation liée à un document ne prouve pas quelle révision historique de ce document était utilisée. Ne pas reprendre les identifiants d’une simulation.
