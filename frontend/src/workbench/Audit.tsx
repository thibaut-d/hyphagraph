import { MeasureProtocol } from './MeasurementView';
import { useState } from 'react';
import {
  Button,
  Checkbox,
  FormControlLabel,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Link,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Launch from '@mui/icons-material/OpenInNewRounded';
import { StatusBadge, DirectionBadge } from '../components/ui';
import { FilterDrawer } from '../components/filters/FilterDrawer';
import {
  type EvidenceScope,
  type Question,
  type Revision,
  type Corpus,
  evidenceFor,
} from './model';
import { participants } from './projection';
import { groupFor } from './reportSets';
import { impactLabel } from './briefImpact';
import { useCopy } from './useCopy';
import { Citation } from './Provenance';
import { EstimateDetails } from './Estimate';

export function PolicyList({ q, evidenceScope }: { q: Question; evidenceScope: EvidenceScope }) {
  const { t } = useCopy();
  return (
    <Stack gap={1} aria-live="polite">
      {q.assertions.map((a) => {
        const result = a.policy[evidenceScope];
        const branch = q.branches.find((b) => b.detail?.id === a.id || b.id === a.id);
        const subject =
          branch?.id === a.id && q.branches.filter((b) => b.id === a.id).length === 1
            ? branch.term.name
            : a.kind;
        return (
          <Box key={a.id}>
            <StatusBadge
              tone={
                result.status === 'include'
                  ? 'info'
                  : result.status === 'hold'
                    ? 'warning'
                    : 'pending'
              }
              label={
                a.id +
                ' · ' +
                (q.reviewMap ? t(groupFor(q.reviewMap, a.id).label) + ' · ' : '') +
                t(subject) +
                ' · ' +
                t(result.status)
              }
            />
            <Typography variant="body2">{t(result.reason)}</Typography>
          </Box>
        );
      })}
    </Stack>
  );
}
export function Policies({
  open,
  onClose,
  questions,
  evidenceScope,
  choose,
}: {
  open: boolean;
  onClose: () => void;
  questions: Question[];
  evidenceScope: EvidenceScope;
  choose: (p: EvidenceScope) => void;
}) {
  const { t } = useCopy();
  return (
    <FilterDrawer
      open={open}
      onClose={onClose}
      title={t('filters')}
      activeFilterCount={evidenceScope === 'approvedOnly' ? 1 : 0}
      onClearAll={() => choose('allEvidence')}
    >
      <Stack gap={2}>
        <Typography variant="body2">{t('policyApplied')}</Typography>
        <FormControlLabel
          control={
            <Checkbox
              checked={evidenceScope === 'approvedOnly'}
              onChange={(_, checked) => choose(checked ? 'approvedOnly' : 'allEvidence')}
            />
          }
          label={t('approvedOnly')}
        />
        <Typography variant="body2">
          {t(questions[0]?.series ? 'measurementPolicy' : evidenceScope + 'Text')}
        </Typography>
        <Divider />
        {questions.length > 0 && <Typography variant="subtitle2">{t('eligibility')}</Typography>}
        {questions.map((q) => (
          <PolicyList key={q.key} q={q} evidenceScope={evidenceScope} />
        ))}
      </Stack>
    </FilterDrawer>
  );
}

export function History({ events }: { events: Revision[] }) {
  const { t, lang } = useCopy();
  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">{t('trail')}</Typography>
      {!events.length && <Typography variant="body2">{t('notReviewed')}</Typography>}
      {events.map((e, i) => (
        <Box key={i}>
          <Typography variant="body2" fontWeight={700}>
            H1.{e.sequence} · {e.id} · {t(e.action)} · {e.actor} ·{' '}
            {new Date(e.at).toLocaleString(lang)}
          </Typography>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {e.reason} · {t(e.evidenceScope)} · {e.before || '∅'} → {e.after || '∅'}
          </Typography>
          {e.briefChange && (
            <Typography color="text.secondary" variant="body2">
              {t('impactFull')} · {t(impactLabel(e.briefChange))}
            </Typography>
          )}
        </Box>
      ))}
    </Stack>
  );
}

export function Audit({
  sourceOnly,
  id,
  corpus,
  evidenceScope,
  events,
  close,
  select,
}: {
  sourceOnly: boolean;
  id: string;
  corpus: Corpus;
  evidenceScope: EvidenceScope;
  events: Revision[];
  close: () => void;
  select: (id: string) => void;
}) {
  const { t } = useCopy();
  const q = corpus.questions.find((c) => c.assertions.some((a) => a.id === id))!;
  const a = evidenceFor(q, id);
  const group = q.reviewMap && groupFor(q.reviewMap, id);
  const secondary = group && group !== q.reviewMap?.groups[0];
  const [direction, setDirection] = useState('all');
  const directions = Array.from(
    new Set(q.assertions.flatMap((item) => (item.direction ? [item.direction] : []))),
  );
  const visible = q.assertions.filter(
    (item) =>
      (!group || group.findings.includes(item.id)) &&
      (!q.series || item.observation?.metric === a.observation?.metric) &&
      (direction === 'all' || item.direction === direction),
  );
  const fields: Record<string, string> = q.series
    ? { protocolQuality: a.methods, extraction: a.fidelity, reviewState: a.review }
    : {
        methods: a.methods,
        certainty: a.certainty,
        grade: a.grade,
        agreement: secondary ? 'notAssessed' : q.agreement,
        extraction: a.fidelity,
        reviewState: a.review,
      };
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="md"
      onClose={close}
      aria-labelledby="audit-title"
    >
      <DialogTitle id="audit-title">
        {t('evidence')} · {id}{' '}
        <Typography variant="body2" component="span" display="block">
          {t(q.series ? 'demoMeasurement' : 'sim')}
        </Typography>
      </DialogTitle>
      <DialogContent dividers key={id}>
        <Stack gap={2.25}>
          <Box>
            <Citation source={a.source} />
            <Typography variant="subtitle2" mt={2} color="text.secondary">
              {t(a.source.continuation ? 'entryExcerpt' : a.source.url ? 'excerpt' : 'simExcerpt')}
            </Typography>
            <Typography
              component="blockquote"
              lang={a.source.language}
              sx={{
                m: 0,
                pl: 2,
                my: 1,
                borderLeft: 3,
                borderColor: 'primary.main',
                fontSize: q.series ? '0.92rem' : '1.15rem',
                whiteSpace: 'pre-line',
                overflowWrap: 'anywhere',
              }}
            >
              “{a.source.excerpt}”
            </Typography>
            {a.source.continuation && (
              <>
                <Typography variant="subtitle2" mt={2} color="text.secondary">
                  {t('choiceExcerpt')}
                </Typography>
                <Typography
                  component="blockquote"
                  lang={a.source.language}
                  sx={{
                    m: 0,
                    pl: 2,
                    my: 1,
                    borderLeft: 3,
                    borderColor: 'primary.main',
                    overflowWrap: 'anywhere',
                  }}
                >
                  “{a.source.continuation}”
                </Typography>
              </>
            )}
            {a.source.branchContext && (
              <Box component="details" my={1.5}>
                <Typography component="summary" color="primary" sx={{ cursor: 'pointer' }}>
                  {t('choiceExcerpt')}
                </Typography>
                <Typography component="blockquote" lang={a.source.language} sx={{ m: 1 }}>
                  “{a.source.branchContext}”
                </Typography>
              </Box>
            )}
            {a.source.columns && <Typography variant="body2">{t(a.source.columns)}</Typography>}
            {a.source.url && (
              <Link
                href={a.source.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ display: 'inline-flex', minHeight: 44, alignItems: 'center', gap: 1 }}
              >
                {t('openDocument')} <Launch fontSize="small" />
              </Link>
            )}
          </Box>
          {!sourceOnly && (
            <>
              {q.series && <MeasureProtocol q={q} id={id} />}
              {a.estimate && <EstimateDetails assertion={a} />}
              <Box>
                <Typography variant="body2" color="text.secondary">
                  {t('auditReference')} · {id}-1
                </Typography>
                <Typography fontWeight={700}>
                  {t(a.kind)} · {t(a.statement)}
                </Typography>
                <Typography variant="body2">
                  {t(q.scope)} ·{' '}
                  {participants(q, id)
                    .map((c) => t(c.role) + ' — ' + t(c.name))
                    .join(' · ')}
                </Typography>
                <Typography variant="body2">{t(group?.note ?? q.limits)}</Typography>
                {!secondary && q.comparison === 'byReview' && (
                  <Typography variant="body2">{t('overlapNote')}</Typography>
                )}
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' },
                  gap: 1.75,
                  p: 2,
                  bgcolor: 'background.default',
                  borderRadius: 1.5,
                }}
              >
                {Object.entries(fields).map(([field, value]) => (
                  <Box key={field}>
                    <Typography variant="body2" color="text.secondary">
                      {t(field)}
                    </Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {t(value)}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Box>
                <Typography variant="h6" component="h3">
                  {t('derivation')} · {corpus.policyVersion}
                </Typography>
                <Typography variant="body2">
                  {t(
                    q.series
                      ? 'pairedRule'
                      : (q.calculation ??
                          (q.comparison
                            ? 'noJointPool'
                            : a.kind === 'finding'
                              ? 'noPool'
                              : 'noVote')),
                  )}
                </Typography>
                {directions.length > 1 && (
                  <Stack
                    direction="row"
                    gap={1}
                    flexWrap="wrap"
                    alignItems="center"
                    useFlexGap
                    my={1}
                  >
                    <Button
                      size="small"
                      variant={direction === 'all' ? 'outlined' : 'text'}
                      onClick={() => setDirection('all')}
                    >
                      {t('all')}
                    </Button>
                    {directions.map((d) => (
                      <Button
                        size="small"
                        key={d}
                        aria-pressed={direction === d}
                        variant={direction === d ? 'outlined' : 'text'}
                        onClick={() => setDirection(d)}
                      >
                        <DirectionBadge direction={d} />
                      </Button>
                    ))}
                    <Typography role="status" variant="body2">
                      {visible.length}/{q.assertions.length} · {t(q.agreement)}
                    </Typography>
                  </Stack>
                )}
                {visible.map((item) => (
                  <Stack
                    key={item.id}
                    direction="row"
                    alignItems="center"
                    flexWrap="wrap"
                    useFlexGap
                    gap={1}
                  >
                    <Button
                      aria-pressed={item.id === id}
                      variant={item.id === id ? 'outlined' : 'text'}
                      onClick={() => select(item.id)}
                    >
                      {item.id} · {t(item.observation?.protocol ?? item.kind)}
                    </Button>
                    {!q.series && <DirectionBadge direction={item.direction} />}
                    <Typography variant="body2">
                      {t(item.policy[evidenceScope].status)} ·{' '}
                      {t(item.policy[evidenceScope].reason)}{' '}
                      {item.weight !== undefined && ' · ' + t('weight') + ' ' + item.weight}{' '}
                      {item.duplicateOf && t('duplicate') + ' ' + item.duplicateOf}
                    </Typography>
                  </Stack>
                ))}
              </Box>
              <Typography variant="body2" color="text.secondary">
                {q.series?.snapshot ?? corpus.snapshot} · {corpus.updated} ·{' '}
                {t(q.series ? 'measureDraft' : 'metadata')}
              </Typography>
              <Divider />
              {!q.series && <History events={events.filter((e) => e.id === id)} />}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{t('close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
