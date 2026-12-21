import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Compare from '@mui/icons-material/CompareArrowsRounded';
import {
  comparisonQueue,
  compareReadings,
  pairReadings,
  type ManualDraft,
  type ManualRevision,
} from './manual';
import { matchingRule, matchContext, type ContextMatch, type Dimension } from './manualMatching';
import { useCopy } from './useCopy';
import { ContextValue } from './ManualContext';

type Props = { draft: ManualDraft; update: (d: ManualDraft) => void };
type Row = ReturnType<typeof comparisonQueue>[number];
function citation(r: ManualRevision) {
  return r.passage.origin === 'library' ? r.passage.source.citation : r.passage.reference;
}
const focus = {
  '&:hover': { borderColor: 'primary.main' },
  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
};

function section(m: Row) {
  if (m.state === 'reviewed') return 'matchDone';
  if (m.state === 'stale') return 'matchFocus';
  return m.status === 'incomplete' || m.status === 'separate' ? 'matchOther' : 'matchFocus';
}
function heading(m: ContextMatch) {
  if (m.differences.includes('kind')) return 'matchDifferentKind';
  if (m.status === 'incomplete' || m.status === 'separate' || !m.contrast)
    return 'matchStatus_' + m.status;
  return 'matchContrast_' + m.contrast;
}
function useExplanation() {
  const { t } = useCopy();
  return (m: ContextMatch) => {
    const changes = m.differences.filter((f) => f !== 'direction' && f !== 'quantity');
    const names = (list: Dimension[]) => list.map((f) => t('match_' + f)).join(', ');
    if (m.status === 'separate')
      return names(changes.filter((k) => k === 'comparator' || k === 'population' || k === 'kind'));
    if (m.missing.length) return t('matchMissing') + ' · ' + names(m.missing);
    if (changes.length === 2) return t('matchDifferentTimeUnit');
    if (changes.length) return t('matchChanged') + ' · ' + names(changes);
    return m.sameDocument ? t('matchSameDoc') : t('matchBased');
  };
}

export function MatchPrompt({ draft, update }: Props) {
  const { t } = useCopy();
  const matches = comparisonQueue(draft);
  if (!matches.length) return null;
  const count = (k: string) => matches.filter((m) => section(m) === k).length;
  const focusCount = count('matchFocus'),
    other = count('matchOther');
  const reviewed = count('matchDone');
  const label = [
    focusCount && t('matchLead', { pairs: focusCount }),
    reviewed && (focusCount || other) && t('cgReviewed', { count: reviewed }),
    other && t('matchAside', { pairs: other }),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <ButtonBase
      onClick={() => update({ ...draft, step: 'matches' })}
      aria-label={t('matchOpen') + ' · ' + (label || t('matchAll'))}
      sx={{
        bgcolor: 'background.default',
        color: 'primary.main',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1.75,
        py: 1,
        px: 1.25,
        gap: 1.25,
        textAlign: 'left',
        ...focus,
      }}
    >
      <Compare />
      <Stack component="span" flex={1}>
        <Typography component="span" fontSize={15} fontWeight={700}>
          {t('matchTitle')}
        </Typography>
        <Typography component="span" variant="body2" color="text.primary">
          {label || t('matchAll')}
        </Typography>
      </Stack>
      <Next />
    </ButtonBase>
  );
}

export function ManualMatches({ draft, update }: Props) {
  const { t } = useCopy();
  const matches = comparisonQueue(draft);
  const explain = useExplanation();
  return (
    <Stack gap={2.25}>
      {(['matchFocus', 'matchOther', 'matchDone'] as const).map((key) => {
        const rows = matches.filter((m) => section(m) === key);
        if (!rows.length) return null;
        return (
          <Stack key={key} gap={1} role="group" aria-label={t(key)}>
            <Typography component="h3" fontSize={16} fontWeight={700}>
              {t(key)} ({rows.length})
            </Typography>
            {rows.map((m) => {
              const [a, b] = pairReadings(draft, [...m.ids]);
              const highlight = key === 'matchFocus';
              return (
                <ButtonBase
                  key={m.ids.join('-')}
                  data-pair={m.ids.join('-')}
                  onClick={() => update(compareReadings(draft, ...m.ids))}
                  sx={{
                    textAlign: 'left',
                    width: '100%',
                    gap: 1,
                    border: 1,
                    borderRadius: 1.75,
                    borderColor: highlight ? 'primary.main' : 'divider',
                    bgcolor: highlight ? 'background.default' : 'background.paper',
                    pl: 1.75,
                    pr: 1,
                    py: 1.4,
                    ...focus,
                  }}
                >
                  <Stack component="span" gap={0.45} minWidth={0} flex={1}>
                    <Typography component="span" color="primary" fontSize={14} fontWeight={700}>
                      M{a.id} ↔ M{b.id} · {m.state === 'stale' ? t('pairStale') : t(heading(m))}
                    </Typography>
                    <Typography component="span" fontWeight={700} fontSize={15} lineHeight={1.4}>
                      {citation(a)}
                      <br />
                      {citation(b)}
                    </Typography>
                    <Typography
                      component="span"
                      fontSize={14}
                      lineHeight={1.4}
                      color="text.secondary"
                    >
                      {m.differences.includes('kind') ? (
                        <>
                          <ContextValue context={a.link.context} field="kind" /> /{' '}
                          <ContextValue context={b.link.context} field="kind" />
                        </>
                      ) : (
                        explain(m)
                      )}
                    </Typography>
                  </Stack>
                  <Next color="primary" fontSize="small" />
                </ButtonBase>
              );
            })}
          </Stack>
        );
      })}
      <Box
        component="details"
        sx={{
          '& summary': {
            cursor: 'pointer',
            minHeight: 44,
            color: 'primary.main',
            fontWeight: 700,
            fontSize: 14,
            py: 1.5,
          },
        }}
      >
        <summary>{t('matchWhy')}</summary>
        <Stack gap={1.25}>
          {['matchRule', 'matchRank', 'matchExact', 'matchContextNote'].map((k) => (
            <Typography key={k} variant="body2">
              {t(k)}
            </Typography>
          ))}
          <Typography variant="caption" color="text.secondary">
            {matchingRule}
          </Typography>
        </Stack>
      </Box>
    </Stack>
  );
}

export function ContextCheck({ a, b }: { a: ManualRevision; b: ManualRevision }) {
  const { t } = useCopy();
  if (!a.link.context && !b.link.context) return null;
  const m = matchContext(a, b);
  const differentKind = m.differences.includes('kind');
  const note =
    differentKind &&
    [a, b].every((r) => ['effect', 'relevance'].includes(r.link.context?.kind ?? ''))
      ? 'matchDifferentGoal'
      : m.status === 'incomplete'
        ? 'matchCaution'
        : m.status === 'separate' || m.status === 'check'
          ? 'matchWarning'
          : 'matchAutonomy';
  return (
    <Stack gap={1.25}>
      <Stack gap={0.5}>
        <Typography fontSize={16} fontWeight={700} component="h3" color="primary">
          {t(heading(m))}
        </Typography>
        <Typography fontSize={15} lineHeight={1.35}>
          {a.link.subject} → {a.link.object}
        </Typography>
      </Stack>
      <Box
        component="table"
        aria-label={t('matchContext')}
        sx={{
          width: '100%',
          tableLayout: 'fixed',
          borderSpacing: 0,
          textAlign: 'left',
          fontSize: 14,
          lineHeight: 1.4,
          '& th, & td': {
            py: 1,
            px: 0.75,
            verticalAlign: 'top',
            borderBottom: 1,
            borderColor: 'divider',
            overflowWrap: 'anywhere',
          },
          '& th': { fontWeight: 700 },
          '@media (max-width: 359px)': {
            '& thead th:first-of-type': { width: 104 },
            '& th, & td': { px: 0.5 },
          },
          '& td[colspan]': { textAlign: 'center', verticalAlign: 'middle' },
          '& td + td, & thead th:last-child': { borderLeft: 1, borderColor: 'divider' },
          '& thead th': { color: 'primary.main', bgcolor: 'background.default' },
        }}
      >
        <thead>
          <tr>
            <th scope="col">{t('matchField')}</th>
            {[a, b].map((r) => (
              <th key={r.id} scope="col">
                M{r.id}
                <Typography
                  display="block"
                  color="text.primary"
                  component="span"
                  fontSize={13}
                  fontWeight={700}
                  lineHeight={1.35}
                >
                  {citation(r)}
                </Typography>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {m.fields.map((field) => {
            const differing = m.differences.includes(field),
              missing = m.missing.includes(field);
            return (
              <Box
                component="tr"
                key={field}
                sx={{ bgcolor: differing ? 'background.default' : 'transparent' }}
              >
                <th scope="row">
                  {t(
                    ['comparator', 'time'].includes(field) ? 'match_' + field : 'matchRow_' + field,
                  )}
                  <Typography
                    component="span"
                    sx={{
                      display: 'block',
                      fontWeight: 700,
                      fontSize: 12,
                      color: differing ? 'warning.main' : 'text.secondary',
                    }}
                  >
                    {t(missing ? 'matchUnknown' : differing ? 'matchDiff' : 'matchBoth')}
                  </Typography>
                </th>
                {!differing && !missing && a.link.context?.[field] === b.link.context?.[field] ? (
                  <td colSpan={2}>
                    <ContextValue context={a.link.context} field={field} />
                  </td>
                ) : (
                  [a, b].map((r) => (
                    <td key={r.id}>
                      <ContextValue context={r.link.context} field={field} />
                    </td>
                  ))
                )}
              </Box>
            );
          })}
        </tbody>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {t(note)} {m.contrast === 'uncertainty' && t('matchNoConclusion')}
      </Typography>
      <Typography component="h3" fontSize={16} fontWeight={700}>
        {t('matchRead')}
      </Typography>
    </Stack>
  );
}
