import { useState } from 'react';
import { Alert, Box, Button, Divider, Link, Stack, TextField, Typography } from '@mui/material';
import AutoAwesome from '@mui/icons-material/AutoAwesomeRounded';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { researchGraphs, type GraphVersion, type Preparation } from '../../api/researchGraphs';
import type { CardText } from '../../api/researchReviews';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';

interface Props {
  version: GraphVersion;
  editorQuestion?: string;
  disabled?: boolean;
  onApply?: (card: CardText, run: string) => void;
}

export function GraphPreparation({ version, editorQuestion, disabled, onApply }: Props) {
  const { t, i18n } = useTranslation();
  const [params, update] = useSearchParams();
  const [input, setInput] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useAsyncResource({
    deps: [version.graph_id, version.number],
    load: () => researchGraphs.preparation(version),
  });
  const result = request.data;
  const question = editorQuestion ?? input ?? result?.question ?? '';
  function showGraph(revision?: string) {
    const next = new URLSearchParams(params);
    next.set('workNode', version.entity_id);
    if (revision) next.set('evidenceRevision', revision);
    else next.delete('evidenceRevision');
    update(next);
    if (!revision)
      document.getElementById('selected-evidence')?.scrollIntoView?.({ block: 'start' });
  }
  async function generate() {
    if (!question.trim() || busy || disabled) return;
    setError('');
    setBusy(true);
    try {
      const language = i18n.language.startsWith('fr') ? 'fr' : 'en';
      request.setData(
        await researchGraphs.preparation(version, { question: question.trim(), language }),
      );
    } catch (e) {
      const status = (e as { statusCode?: number })?.statusCode;
      setError(status === 503 ? 'unavailable' : status === 429 ? 'limited' : 'failed');
    } finally {
      setBusy(false);
    }
  }
  if (request.loading || !result) return <ReadingState request={request} />;
  const { issue } = result;
  const blocked = issue && !['unsupported', 'changed'].includes(issue);
  return (
    <Stack gap={1.5}>
      <Stack direction="row" gap={1} alignItems="center">
        <AutoAwesome fontSize="small" color="primary" />
        <Typography component="h2" fontWeight={700}>
          {t('preparation.title')}
        </Typography>
      </Stack>
      {result.omitted > 0 && (
        <Alert severity="info">{t('preparation.omitted', { count: result.omitted })}</Alert>
      )}
      {issue && <Alert severity="warning">{t('preparation.' + issue)}</Alert>}
      {result.abstract_only && <Alert severity="info">{t('publicationDraft.abstract')}</Alert>}
      {result.document_only && <Alert severity="info">{t('publicationDraft.document')}</Alert>}
      {!blocked && (
        <>
          {onApply ? (
            <Typography variant="body2" color="text.secondary">
              {t('preparation.hint', { count: version.count })}
            </Typography>
          ) : (
            <TextField
              fullWidth
              size="small"
              label={t('practitionerCard.question')}
              value={question}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy || disabled}
              slotProps={{ htmlInput: { maxLength: 240 } }}
              helperText={t('preparation.hint', { count: version.count })}
            />
          )}
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button
              variant="contained"
              disabled={!question.trim() || busy || disabled}
              onClick={generate}
            >
              {t(busy ? 'preparation.busy' : 'preparation.generate')}
            </Button>
            {!onApply && <Button onClick={() => showGraph()}>{t('preparation.graph')}</Button>}
          </Stack>
        </>
      )}
      {error && <Alert severity="error">{t('preparation.' + error)}</Alert>}
      {!busy && !error && (
        <DraftPreview result={result} showGraph={showGraph} onApply={onApply} disabled={disabled} />
      )}
    </Stack>
  );
}

export function DraftPreview({
  result,
  showGraph,
  onApply,
  disabled,
}: Pick<Props, 'onApply' | 'disabled'> & {
  result: Preparation;
  showGraph?: (revision: string) => void;
}) {
  const { t } = useTranslation();
  const { proposal, run_id } = result;
  if (!proposal || !run_id) return null;
  return (
    <Stack gap={1.25} divider={<Divider />}>
      <Stack gap={1}>
        <Alert severity="warning">{t('care.warning')}</Alert>
        <Typography variant="body2" color="primary" fontWeight={700}>
          {t('care.' + proposal.entry)} · {t('preparation.private')}
        </Typography>
        <Typography component="h3" fontWeight={700}>
          {proposal.card.question}
        </Typography>
        <Typography variant="body2">{proposal.card.scope}</Typography>
      </Stack>
      {proposal.citations.map((c) => (
        <Stack key={c.relation} gap={0.75}>
          <Typography>{c.wording}</Typography>
          {c.condition && (
            <Typography variant="body2">
              <strong>{t('publicationDraft.condition')}</strong> · {c.condition}
            </Typography>
          )}
          {c.alternative && (
            <Typography variant="body2">
              <strong>{t('publicationDraft.alternative')}</strong> · {c.alternative}
            </Typography>
          )}
          <Box component="details">
            <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 0.75 }}>
              {t(
                c.document
                  ? 'publicationDraft.original'
                  : c.origin === 'abstract'
                    ? 'publicationDraft.viewAbstract'
                    : 'care.source',
              )}{' '}
              · {c.locator}
            </Box>
            <Typography
              component="blockquote"
              sx={{
                m: 0,
                bgcolor: 'action.hover',
                borderRadius: 2,
                p: 1.5,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {c.document?.excerpt ?? c.excerpt ?? c.quote}
            </Typography>
            {(c.document?.excerpt ?? c.excerpt ?? c.quote) !== c.quote && (
              <Typography variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
                {t('publicationDraft.quoted')} · {c.quote}
              </Typography>
            )}
            {c.scope_note && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                <strong>{t('publicationDraft.scopeNote')}</strong> · {c.scope_note}
              </Typography>
            )}
            {c.document && (
              <Stack gap={0.75} sx={{ mt: 1, overflowWrap: 'anywhere' }}>
                <Typography variant="caption" color="text.secondary">
                  {t(
                    c.document.kind === 'has'
                      ? 'hasDraft.indexed'
                      : c.document.kind === 'pmc'
                        ? 'publicationDraft.indexed'
                        : 'publicationDraft.stored',
                    { start: c.document.start + 1, end: c.document.end },
                  )}
                  <br />
                  SHA-256 · {c.document.sha256}
                </Typography>
              </Stack>
            )}
            <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1} py={1}>
              <Link href={c.url} target="_blank" rel="noopener noreferrer">
                {t(
                  c.document && !['pmc', 'has'].includes(c.document.kind)
                    ? 'publication.inspect'
                    : 'passage.open',
                )}
              </Link>
              {c.document?.kind === 'has' && (
                <Link
                  href={`/sources/${c.source}?relation=${c.relation}#relation-${c.relation}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('publication.inspect')}
                </Link>
              )}
              {showGraph && !onApply && (
                <Button onClick={() => showGraph(c.revision)}>{t('preparation.locate')}</Button>
              )}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t('preparation.source')} · {c.source_revision}
              <br />
              {t('preparation.relation')} · {c.revision}
            </Typography>
          </Box>
        </Stack>
      ))}
      <Stack gap={1}>
        <Typography variant="body2">
          <strong>{t('practitionerCard.limits')}</strong> · {proposal.card.limits}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {t('preparation.run')} · {result.model} · {run_id}
        </Typography>
        {onApply && !result.abstract_only && !result.document_only && (
          <Button
            disabled={disabled}
            variant="outlined"
            onClick={() => onApply(proposal.card, run_id)}
          >
            {t('preparation.apply')}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
