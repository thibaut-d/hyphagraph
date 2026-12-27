import { useState } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AutoAwesome from '@mui/icons-material/AutoAwesomeRounded';
import { listSources } from '../../api/sources';
import { uploadDocument } from '../../api/extraction';
import { bulkImportPubMed } from '../../api/pubmed';
import { ExtractionPreview } from '../ExtractionPreview';
import { researchGraphs } from '../../api/researchGraphs';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDebounce } from '../../hooks/useDebounce';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { GuidancePreparation, GuidanceSources } from './GuidancePreparation';

export function PublicationPreparation() {
  const { t } = useTranslation();
  const [params, update] = useSearchParams();
  const id = params.get('publication');
  const [search, setSearch] = useState('');
  const [showHas, setShowHas] = useState(false);
  const [suggestions, setSuggestions] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importIssue, setImportIssue] = useState('');
  const pmid = search.trim().match(/^(?:PMID\s*:?\s*)?([1-9]\d{0,8})$/i)?.[1];
  async function importArticle() {
    if (!pmid || importing) return;
    setImporting(true);
    setImportIssue('');
    try {
      const imported = await bulkImportPubMed({ pmids: [pmid] });
      if (imported.source_ids.length === 1) {
        setSearch('');
        update({ prepare: '', publication: imported.source_ids[0] });
      } else {
        setImportIssue(imported.skipped_pmids?.includes(pmid) ? 'duplicate' : 'importFailed');
      }
    } catch {
      setImportIssue('importFailed');
    } finally {
      setImporting(false);
    }
  }
  const query = useDebounce(pmid ? '' : search.trim());
  const results = useAsyncResource({
    enabled: !id && query.length >= 3,
    deps: [query, id],
    load: () => listSources({ search: query, limit: 10 }),
  });
  return (
    <SectionCard title={t('publicationDraft.start')}>
      {id ? (
        <SelectedPublication key={id} id={id} />
      ) : (
        <Stack gap={1.5}>
          <Button
            variant="outlined"
            disabled={importing}
            aria-expanded={showHas}
            onClick={() => setShowHas(!showHas)}
          >
            {t('hasDraft.open')}
          </Button>
          {showHas && !importing && <GuidanceSources />}
          <Autocomplete
            open={suggestions && !pmid}
            onOpen={() => setSuggestions(true)}
            onClose={() => setSuggestions(false)}
            clearOnBlur={false}
            disabled={importing}
            options={
              query.length >= 3 && query === search.trim() && !results.loading
                ? (results.data?.items ?? [])
                : []
            }
            filterOptions={(options) => options}
            getOptionLabel={(item) => item.title}
            getOptionKey={(item) => item.id}
            loading={results.loading}
            noOptionsText={t(
              search.trim().length < 3 ? 'publicationDraft.min' : 'publicationDraft.empty',
            )}
            onChange={(_, item) => {
              if (item) {
                setSearch('');
                update({ prepare: '', publication: item.id });
              }
            }}
            onInputChange={(_, value, reason) => {
              if (reason === 'input' || reason === 'clear') {
                setSearch(value);
                setImportIssue('');
              }
            }}
            renderInput={(props) => <TextField {...props} label={t('publicationDraft.search')} />}
          />
          {!pmid && results.error && query.length >= 3 && <ReadingState request={results} />}
          {pmid && (
            <Button variant="outlined" disabled={importing} onClick={importArticle}>
              {t('publicationDraft.import', { pmid })}
            </Button>
          )}
          {importIssue && <Alert severity="warning">{t('publicationDraft.' + importIssue)}</Alert>}
          <Link component={RouterLink} to="/sources">
            {t('publicationDraft.browse')}
          </Link>
        </Stack>
      )}
    </SectionCard>
  );
}

function SelectedPublication({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const request = useAsyncResource({
    deps: [id],
    load: () => researchGraphs.inspectPublication(id),
  });
  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [extraction, setExtraction] =
    useState<Awaited<ReturnType<typeof researchGraphs.extractPublication>>>();
  const [file, setFile] = useState<File>();
  const [truncated, setTruncated] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const plan = request.data;
  const choice = plan?.topics.find((c) => c.id === topic) ?? plan?.topics[0];
  const blocked = !plan || plan.conflicts > 0 || !choice || choice.count > 8;
  async function execute(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSaveNotice('');
    try {
      await action();
    } catch (e) {
      const status = (e as { statusCode?: number })?.statusCode;
      if (status === 422) {
        setTopic('');
        await request.reload();
      }
      setError(
        status === 422
          ? 'changed'
          : status === 503
            ? 'unavailable'
            : status === 429
              ? 'limited'
              : 'failed',
      );
    } finally {
      setBusy(false);
    }
  }
  function attach() {
    if (!file || !plan?.can_attach) return;
    return execute(async () => {
      try {
        const result = await uploadDocument(id, file);
        if (result.source_id !== id) throw new Error('Source mismatch');
        setTruncated(result.truncated);
        setFile(undefined);
        await request.reload();
      } catch {
        setError('uploadFailed');
      }
    });
  }
  function extract() {
    const revision = plan?.extract_revision;
    if (!revision) return;
    return execute(async () => {
      const result = await researchGraphs.extractPublication(id, revision);
      if (result.preview.source_id !== id) throw new Error('Source mismatch');
      setExtraction(result);
    });
  }
  function prepare() {
    if (blocked || !question.trim()) return;
    return execute(async () => {
      const graph = await researchGraphs.preparePublication(id, {
        question: question.trim(),
        language: i18n.language.startsWith('fr') ? 'fr' : 'en',
        topic: choice.id,
        fingerprint: plan.fingerprint,
      });
      navigate('/?prepare=' + graph.graph_id);
    });
  }
  return (
    <Stack gap={1.5} sx={{ overflowWrap: 'anywhere' }}>
      <ReadingState request={request} />
      {plan && !request.loading && (
        <>
          <Link component={RouterLink} to={'/sources/' + id} fontWeight={700}>
            {plan.title}
          </Link>
          {truncated && <Alert severity="warning">{t('publicationDraft.truncated')}</Alert>}
          {plan.guidance ? (
            <GuidancePreparation
              key={plan.fingerprint}
              source={id}
              guidance={plan.guidance}
              fingerprint={plan.fingerprint}
              missing={plan.missing}
              busy={busy}
              execute={execute}
            />
          ) : plan.conflicts > 0 ? (
            <Alert severity="warning">{t('publicationDraft.conflict')}</Alert>
          ) : plan.can_attach ? (
            <>
              <Typography variant="body2">{t('publicationDraft.attachHint')}</Typography>
              <Button component="label" variant="outlined" disabled={busy}>
                {t('publicationDraft.chooseFile')}
                <input
                  type="file"
                  hidden
                  accept=".pdf,.txt,application/pdf,text/plain"
                  disabled={busy}
                  onChange={(event) => setFile(event.target.files?.[0])}
                />
              </Button>
              {file && (
                <Button variant="contained" disabled={busy} onClick={attach}>
                  {t('publicationDraft.attach', { name: file.name })}
                </Button>
              )}
            </>
          ) : plan.extract_revision ? (
            <>
              {!extraction && (
                <Typography variant="body2">
                  {plan.extract_kind && plan.extract_kind !== 'abstract'
                    ? t('publicationDraft.documentHint', { kind: plan.extract_kind.toUpperCase() })
                    : t('publicationDraft.extractHint')}
                </Typography>
              )}
              {!extraction && (
                <Button
                  variant="contained"
                  disabled={busy}
                  onClick={extract}
                  startIcon={<AutoAwesome />}
                >
                  {t(busy ? 'preparation.busy' : 'publicationDraft.extract')}
                </Button>
              )}
              {extraction &&
                (extraction.preview.relation_count === 0 ? (
                  <Alert severity="warning">{t('publicationDraft.unmatched')}</Alert>
                ) : (
                  <>
                    <Alert severity="warning">{t('care.warning')}</Alert>
                    <Typography variant="body2">
                      {t('publicationDraft.review')}{' '}
                      {extraction.omitted > 0 &&
                        t('publicationDraft.omitted', { count: extraction.omitted })}
                    </Typography>
                    <ExtractionPreview
                      preview={extraction.preview}
                      expectedSourceRevision={plan.extract_revision}
                      onCancel={() => setExtraction(undefined)}
                      onSaveComplete={(saved) => {
                        setExtraction(undefined);
                        setSaveNotice(
                          saved.warnings.length ||
                            saved.skipped_relations.length ||
                            !saved.relations_created
                            ? 'partial'
                            : 'saved',
                        );
                        void request.reload();
                      }}
                    />
                  </>
                ))}
            </>
          ) : !choice ? (
            <Alert severity="info">{t('publicationDraft.none')}</Alert>
          ) : (
            <>
              <Typography variant="body2">
                {t('publicationDraft.coverage', {
                  passages: plan.passages,
                  abstracts: plan.abstracts,
                  documents: plan.documents ?? 0,
                  missing: plan.missing,
                })}
              </Typography>
              {plan.abstracts > 0 && (
                <Alert severity="info">{t('publicationDraft.abstract')}</Alert>
              )}
              {!!plan.documents && <Alert severity="info">{t('publicationDraft.document')}</Alert>}
              {plan.topics.length > 1 && (
                <TextField
                  select
                  label={t('publicationDraft.topic')}
                  value={choice.id}
                  disabled={busy}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  {plan.topics.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.label} · {c.count}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {choice.count > 8 ? (
                <Alert severity="info">{t('preparation.size')}</Alert>
              ) : (
                <TextField
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  disabled={busy}
                  label={t('practitionerCard.question')}
                  helperText={t('preparation.hint', { count: choice.count })}
                  slotProps={{ htmlInput: { maxLength: 240 } }}
                />
              )}
            </>
          )}
        </>
      )}
      {error && <Alert severity="error">{t('preparation.' + error)}</Alert>}
      {saveNotice && (
        <Alert severity={saveNotice === 'saved' ? 'success' : 'warning'}>
          {t('publicationDraft.' + saveNotice)}
        </Alert>
      )}
      <Stack direction="row" gap={1} flexWrap="wrap">
        {!blocked && !request.loading && (
          <Button
            variant="contained"
            startIcon={<AutoAwesome />}
            onClick={prepare}
            disabled={busy || !question.trim()}
          >
            {t(busy ? 'preparation.busy' : 'preparation.generate')}
          </Button>
        )}
        <Button component={RouterLink} to="/?prepare=" disabled={busy}>
          {t('publicationDraft.change')}
        </Button>
      </Stack>
    </Stack>
  );
}
