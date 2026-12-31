-- Compare the public database with itself before and after the 058 -> 064
-- migration. Use psql -X -qAt -v ON_ERROR_STOP=1. Never print row contents.
\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '45s';
SET LOCAL TIME ZONE 'UTC';

DO $check$
DECLARE
    revision text;
    table_count integer;
BEGIN
    SELECT version_num INTO STRICT revision FROM public.alembic_version;
    SELECT count(*) INTO table_count FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> 'alembic_version';
    IF revision = '058_evidence_opinions' AND table_count = 36 THEN
        NULL;
    ELSIF revision = '064_fields_has' AND table_count = 40 THEN
        IF EXISTS (SELECT FROM public.physician_runs)
           OR EXISTS (SELECT FROM public.physician_publications)
           OR EXISTS (SELECT FROM public.reviewer_checks)
           OR EXISTS (SELECT FROM public.has_publications)
           OR EXISTS (SELECT FROM public.research_graph_revisions WHERE field_edits IS NOT NULL)
           OR EXISTS (SELECT FROM public.practitioner_drafts WHERE ai_run_id IS NOT NULL)
           OR EXISTS (SELECT FROM public.editorial_decisions WHERE human_confirmed IS DISTINCT FROM false)
        THEN
            RAISE EXCEPTION 'New workflow data detected, preserve all writes and investigate';
        END IF;
    ELSE
        RAISE EXCEPTION 'Unexpected migration % or table count %', revision, table_count;
    END IF;
    IF EXISTS (SELECT FROM public.long_running_jobs WHERE status IN ('RUNNING','PENDING')) THEN
        RAISE EXCEPTION 'Active or queued jobs';
    END IF;
END
$check$;

-- Keep the original JSON representation, including escaped characters that
-- PostgreSQL jsonb cannot represent. Sort the row hashes to ignore heap order.
SELECT format(
    $sql$
        SELECT %L, count(*),
               encode(sha256(convert_to(coalesce(string_agg(h, '' ORDER BY h COLLATE "C"), ''), 'UTF8')), 'hex')
        FROM (
            SELECT encode(sha256(convert_to(row_to_json(t)::text, 'UTF8')), 'hex') AS h
            FROM (SELECT %s FROM public.%I) AS t
        ) AS rows_to_check
    $sql$,
    p.tablename, string_agg(quote_ident(c.column_name), ', ' ORDER BY c.ordinal_position), p.tablename
)
FROM pg_tables AS p
JOIN information_schema.columns AS c
  ON p.schemaname = c.table_schema AND p.tablename = c.table_name
WHERE p.schemaname = 'public'
  AND p.tablename NOT IN ('alembic_version', 'physician_publications', 'physician_runs',
                          'reviewer_checks', 'has_publications')
  AND (p.tablename, c.column_name) NOT IN (
      ('practitioner_drafts', 'ai_run_id'), ('editorial_decisions', 'human_confirmed'),
      ('research_graph_revisions', 'field_edits')
  )
GROUP BY p.tablename ORDER BY p.tablename COLLATE "C"
\gexec
COMMIT;
