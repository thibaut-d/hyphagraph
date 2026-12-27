# Mise en ligne d’AlgiaGraph · Recherche et Médecin

**Mise en ligne vérifiée le 27 décembre 2026.** [Suivi UX-DEC-22 et 23](../TODO.md#mise-en-production--27-décembre-2026). Cette opération est terminée. Ne pas la relancer.

Le tag `demo-20261227-160205` du VPS pointe sur le commit contrôlé sur [dev](https://dev.algiagraph.com/about/physician), `b6f58e81bb1452134ed4cb435066814a7172ebfc`. Il réunit Médecin `53f62371` et Recherche `b9d3f12a`. Le serveur sert [algiagraph.com](https://algiagraph.com) avec la pile Docker `hyphagraph-demo`. La procédure est celle du [guide du VPS](DEPLOY.md#0-demo-and-dev-on-the-ovh-vps-current-setup).

## Résultat de la bascule

| Le 27 décembre, heure de Paris | Contrôle |
|---|---|
| 17 h 01 min 29 s | Début de la protection des écritures sur le seul hôte public. Lectures disponibles, POST bloqués (503), traitements et déploiements verrouillés. |
| 17 h 01 min 34 s | Première sauvegarde 058. Relecture complète et restauration dans un PostgreSQL 16 sans réseau. Les 36 empreintes correspondent à la base publique. Conteneur jetable supprimé. |
| 17 h 03 min 28 s | Deuxième sauvegarde 058 par le script de déploiement, avant démarrage des nouvelles images. Relecture intégrale vérifiée. |
| 17 h 04 min 04 s | Publication vérifiée sur le VPS. Le précédent tag est `demo-20261227-151455`. La base publique passe de `058_evidence_opinions` à `064_fields_has` sans changement de conteneur. |
| 17 h 05 min 17 s | Dernière comparaison identique. Écritures rétablies, configuration initiale du proxy vérifiée, quatre verrous libérés. Les sept lectures et trois actions privées exigent une connexion (401). Les conteneurs sont sains et dev reste protégé. |

Les deux archives privées du VPS (mode 0600) sont `/srv/backups/hyphagraph/hyphagraph-20261227T160134Z-pre-common-064.dump` et `/srv/backups/hyphagraph/hyphagraph-20261227T160328Z-pre-demo-20261227-160205.dump`. **Les écritures ont repris. Toute restauration doit tenir compte des modifications ultérieures.**

Les quatre relevés des 36 tables, avant, après restauration isolée, après migration et juste avant réouverture, ont la même empreinte SHA-256 `838b90fb4fcf9d2a331ec8193b9fd437d202a64c5c5f03d6608051cb535e178a`. Les 3 430 sources, 8 524 révisions de sources, 27 140 relations et 27 697 révisions de relations sont conservées. Le compteur public de 26 713 relations correspond au [filtre des révisions courantes, confirmées et non rejetées](../backend/app/services/query_predicates.py#L19).

Essayer le [guide Médecin](https://algiagraph.com/about/physician), [Orienter](https://algiagraph.com/?mode=physician&care=referral) et [l’article sur l’acupuncture](https://algiagraph.com/?topic=acupuncture&context=fibromyalgia&claim=282437f2171d1406&relation=58b10d30-f3d4-40ba-b533-f1a4ee025d48). Chrome a vérifié dix variantes en français à 320, 390 et 1 366 px et en anglais à 390 et 1 366 px. Les liens de citation, le bandeau IA, la trace de correction et l’avertissement d’édition périmée ont été contrôlés. Les 124 passages HAS sont disponibles. Recherche retrouve le tableau 2, ligne 9, colonne 4 et demande une connexion pour proposer une correction. Aucune habilitation ni publication créée sur le site.

## État de départ et répétition avant migration

| Contrôle du 27 décembre | Production | Développement |
|---|---|---|
| Code et schéma | `0dd969bb` · `058_evidence_opinions` | `b6f58e81` · `064_fields_has` |
| Tables applicatives | 36 | 40 |
| Sources et révisions | 3 430 et 8 524 | 3 430 et 8 180 |
| Relations et révisions | 27 140 et 27 697 | 25 488 et 26 045 |
| Guides HAS | 2 éditions, 114 + 10 relations | Mêmes identifiants, textes et empreintes des révisions associées |

**Conserver la base publique.** Une copie de dev écarterait des données. Comparer les tables de production à elles-mêmes de part et d’autre de la bascule. Les décomptes du tableau sont un relevé historique.

- PostgreSQL 16 isolé, départ au commit public avec 80 lignes de test incluant fiche, avis et relecture. Le passage direct de 058 à 064 puis une seconde exécution ont conservé toutes les colonnes d’origine. La copie de récupération 058 est identique. Ce contrôle a utilisé une copie locale de base de test, sans restaurer la base publique.
- Les nouvelles tables sont `physician_runs`, `physician_publications`, `reviewer_checks` et `has_publications`. Aucun accord humain, aucune publication ni correction privée ne doit être créé par la migration.
- La dernière archive observée, `hyphagraph-20261227T151527Z-pre-demo-20261227-151455.dump`, a été lue intégralement. Elle précède le passage à 058. Elle ne constitue pas le point de retour de cette opération.
- Le [contrôle SQL en lecture seule](../scripts/verify-058-to-064.sql) a produit 36 empreintes sur chaque schéma. Avec la version candidate, les 1 369 tests serveur et 152 tests d’interface passent. Le parcours de publication et de retrait a été vérifié sur des comptes fictifs isolés. Aucune validation clinique ne découle de ces essais.

## Procédure archivée du passage de 058 à 064

Les consignes ci-dessous documentent les contrôles de cette opération. Elles ne s’appliquent qu’à son état de départ, avant la reprise des écritures.

1. **Avant de lancer quoi que ce soit**, confirmer le créneau et le responsable avec les sessions en cours. Depuis `/srv/hyphagraph`, relever `bash scripts/demo.sh status`, `git status -sb`, le commit du candidat, la version publique et la révision unique de sa base. Vérifier les images précédentes et l’espace libre. Suspendre si la référence publique a changé, si le dépôt a des changements concurrents, si un traitement est actif ou si un contrôle échoue.
2. **Protéger les écritures.** Réserver une fenêtre de maintenance avec fermeture effective des écritures publiques et des traitements automatiques. Laisser accessibles les lectures requises par la sonde. Contrôler les sessions et les travaux `PENDING` ou `RUNNING` avant la sauvegarde et jusqu’à la fin des vérifications. Le script de déploiement ne garantit pas cette protection. En particulier, il traite un échec de lecture des travaux comme zéro. Ne pas forcer.
3. **Sauvegarder et vérifier.** Sur le VPS, employer `BACKUP_DB_CONTAINER=hyphagraph-demo-db-1 bash scripts/backup-db.sh pre-common-064`. Noter le chemin exact. Relire le fichier avec `docker exec -i hyphagraph-demo-db-1 pg_restore -f /dev/null < "$archive"` après avoir affecté ce chemin à `archive`. Restaurer dans une base jetable isolée et vérifier la révision 058 ainsi que les empreintes. Garder la sauvegarde privée. Prélever la référence publique comme indiqué ci-dessous.
4. **Après feu vert explicite**, depuis le dépôt du VPS, utiliser la référence exacte avec `bash scripts/demo.sh release b6f58e81bb1452134ed4cb435066814a7172ebfc`. Le script construit les images, prend une autre sauvegarde, migre et teste deux URL. Aucune copie de base entre environnements. Garder le tag précédent, le nouveau tag, les chemins des sauvegardes et les heures UTC.
5. **Avant de rouvrir les écritures**, contrôler les conteneurs, le nouveau tag et le schéma unique `064_fields_has`. Comparer les 36 empreintes. Sur HTTPS, attendre 200 pour l’accueil, `/api/entities/?limit=1`, `/about/physician` et `/api/physician/examples`. Ouvrir le guide dans Chrome, vérifier les quatre entrées, dix variantes, les liens HAS, le bandeau IA et la trace de correction. Vérifier l’article d’acupuncture, le retour au graphe et l’invite de connexion. Attendre 401 sans compte sur `/api/research-graphs/guidance`, les tâches de publication, la relecture et les corrections privées. Aucune fiche fictive ni habilitation de test à créer sur le site.
6. **Fin de fenêtre.** Si l’ensemble concorde, rétablir les accès et les traitements dans leur état initial. Refaire une lecture publique, vérifier les journaux et consigner le résultat dans UX-DEC-23. Toute nouvelle écriture invalide la possibilité de restaurer simplement la sauvegarde antérieure.

## Comparer les données sans transférer les lignes

Exécuter depuis la branche de préparation, dans Bash, avant puis après la bascule avec les variables de la même session. Le script de contrôle est lu localement. Seuls les noms des tables, nombres de lignes et empreintes reviennent du VPS.

```bash
set -euo pipefail
umask 077
mkdir -p .temp
proof=$(mktemp -d .temp/prod-064.XXXXXX)
capture_public_tables() {
  ssh -o BatchMode=yes algiagraph-dev \
    'docker exec -i hyphagraph-demo-db-1 psql -X -U hyphagraph -d hyphagraph -qtA -v ON_ERROR_STOP=1' \
    < scripts/verify-058-to-064.sql > "$proof/$1"
  test "$(wc -l < "$proof/$1")" -eq 36
}
capture_public_tables before
```

Après le passage à 064 et avant la réouverture, exécuter `capture_public_tables after` puis `cmp "$proof/before" "$proof/after"`. Une différence ou un échec impose de garder les écritures fermées et d’identifier la table concernée. Le contrôle omet uniquement les ajouts de schéma de cette opération et vérifie leur état initial séparément.

## Retour arrière

Le [script de publication](../scripts/demo.sh) peut restaurer automatiquement la base si les sondes échouent après migration. Cette restauration écrase les écritures intervenues depuis sa sauvegarde. **Si la fermeture des écritures ne peut pas être garantie, reporter la bascule.**

- En cas d’échec automatique, vérifier d’abord quelle version est réellement en service. Ne pas enchaîner un deuxième retour arrière. Vérifier le tag, la révision, les conteneurs, les empreintes et les lectures publiques.
- Si une anomalie est découverte après les sondes, maintenir la fermeture des écritures. Conserver une nouvelle sauvegarde de l’état observé. Si le précédent est bien `demo-20261227-151455`, la sauvegarde vérifiée et aucune écriture à récupérer, employer le retour interactif `bash scripts/demo.sh rollback` après validation de la restauration. Contrôler de nouveau les 36 tables et le schéma 058.
- Si des écritures sont intervenues ou si leur absence est incertaine, conserver les deux états. Réconcilier d’abord sur une copie isolée et convenir de la récupération avant toute restauration destructive. Une ancienne API seule ne reconnaît pas le schéma 064.
