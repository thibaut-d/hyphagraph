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
import { researchGraphs } from '../../api/researchGraphs';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDebounce } from '../../hooks/useDebounce';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';

export function PublicationPreparation() {
  const { t } = useTranslation();
  const [params, update] = useSearchParams();
  const id = params.get('publication');
  const [search, setSearch] = useState('');
  const query = useDebounce(search.trim());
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
          <Autocomplete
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
              if (reason === 'input' || reason === 'clear') setSearch(value);
            }}
            renderInput={(props) => <TextField {...props} label={t('publicationDraft.search')} />}
          />
          {results.error && query.length >= 3 && <ReadingState request={results} />}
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
  const plan = request.data;
  const choice = plan?.topics.find((c) => c.id === topic) ?? plan?.topics[0];
  const blocked = !plan || plan.conflicts > 0 || !choice || choice.count > 8;
  async function prepare() {
    if (blocked || busy || !question.trim()) return;
    setBusy(true);
    setError('');
    try {
      const graph = await researchGraphs.preparePublication(id, {
        question: question.trim(),
        language: i18n.language.startsWith('fr') ? 'fr' : 'en',
        topic: choice.id,
        fingerprint: plan.fingerprint,
      });
      navigate('/?prepare=' + graph.graph_id);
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
  return (
    <Stack gap={1.5} sx={{ overflowWrap: 'anywhere' }}>
      <ReadingState request={request} />
      {plan && !request.loading && (
        <>
          <Link component={RouterLink} to={'/sources/' + id} fontWeight={700}>
            {plan.title}
          </Link>
          {plan.conflicts > 0 ? (
            <Alert severity="warning">{t('publicationDraft.conflict')}</Alert>
          ) : !choice ? (
            <Alert severity="info">{t('publicationDraft.none')}</Alert>
          ) : (
            <>
              <Typography variant="body2">
                {t('publicationDraft.coverage', {
                  passages: plan.passages,
                  abstracts: plan.abstracts,
                  missing: plan.missing,
                })}
              </Typography>
              {plan.abstracts > 0 && (
                <Alert severity="info">{t('publicationDraft.abstract')}</Alert>
              )}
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
