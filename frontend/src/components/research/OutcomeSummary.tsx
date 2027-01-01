import { DirectionCounts } from './ClaimSummary';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, Divider, ListItemButton, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import { useSearchParams } from 'react-router-dom';
import { publicReadingParams } from './discoveryLinks';
import { SectionCard } from '../ui';
import {
  formatClaimComparators,
  formatQualifier,
  participantName,
} from '../../utils/claimPresentation';
import { opposed } from './researchSelection';
import { OriginalPassage } from './OriginalPassage';
import type { OutcomeRow } from './outcomeIndex';
import type { ClaimInference } from '../../types/inference';

export function OutcomeSummary({
  rows,
  total,
  change,
}: {
  rows: OutcomeRow[];
  total: number;
  change: (key: string, value: string | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const [params, update] = useSearchParams();
  const selected = params.get('outcome');
  const current = rows.find((row) => row.key === selected);
  const title = (row: OutcomeRow) => {
    const label = participantName(row.target, i18n.language);
    const kind =
      row.kind === 'causes'
        ? t('outcomes.cause')
        : row.kind === 'increases_risk'
          ? t('outcomes.risk')
          : t('relations.kinds.' + row.kind, { defaultValue: row.kind });
    return row.kind === 'treats' ? label : label + ' · ' + kind;
  };
  const counts = (row: OutcomeRow) =>
    t('research.sourceCount', { count: row.sources.size }) +
    ' · ' +
    t('outcomes.groups', { count: row.groups.length });
  const back = (
    <Button
      startIcon={<Back />}
      sx={{ alignSelf: 'start' }}
      onClick={() => change('outcome', null)}
    >
      {t('outcomes.back')}
    </Button>
  );
  if (!selected)
    return (
      <SectionCard
        title={t('outcomes.title')}
        subtitle={t('outcomes.scope', {
          shown: rows.reduce((n, r) => n + r.groups.length, 0),
          total,
        })}
      >
        <Button sx={{ mb: 1 }} onClick={() => change('outcome', 'all')}>
          {t('outcomes.all', { count: total })}
        </Button>
        <Stack divider={<Divider />}>
          {rows.map((row) => {
            const located = row.groups.reduce((n, g) => n + g.located.length, 0);
            const abstracts = row.groups.reduce((n, g) => n + g.abstracts.length, 0);
            const articles = row.groups.reduce((n, g) => n + g.articles.length, 0);
            return (
              <ListItemButton
                key={row.key}
                onClick={() => change('outcome', row.key)}
                sx={{ px: 0, py: 1.75, gap: 1, justifyContent: 'space-between' }}
              >
                <Stack gap={0.4}>
                  <Typography fontWeight={700} fontSize={17}>
                    {title(row)}
                  </Typography>
                  <Typography variant="body2">{counts(row)}</Typography>
                  {(row.disputed || row.conflict) && (
                    <Typography
                      fontWeight={700}
                      variant="body2"
                      sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1 }}
                    >
                      {row.conflict ? t('outcomes.caution') : t('outcomes.diverge')}
                    </Typography>
                  )}
                  {!!located && (
                    <Typography variant="body2" color="primary">
                      {t('outcomes.located', { count: located })}
                    </Typography>
                  )}
                  {!!articles && (
                    <Typography variant="body2">
                      {t('articleMatch.count', { count: articles })}
                    </Typography>
                  )}
                  {!!abstracts && (
                    <Typography variant="body2">
                      {t('abstractMatch.count', { count: abstracts })}
                    </Typography>
                  )}
                </Stack>
                <Next color="primary" />
              </ListItemButton>
            );
          })}
        </Stack>
      </SectionCard>
    );
  if (!current)
    return (
      <>
        {back}
        <Alert severity="warning">{t('outcomes.incomplete')}</Alert>
      </>
    );
  const open = (claim: ClaimInference, relation?: string, against?: string) => {
    const next = publicReadingParams(params);
    for (const k of ['relation', 'against', 'layer', 'via', 'branch', 'panel']) next.delete(k);
    next.set('claim', claim.claim_id);
    if (relation) next.set('relation', relation);
    if (against) {
      next.set('against', against);
      next.set('layer', 'compare');
    }
    update(next);
  };
  const hasPassages = current.groups.some(
    (g) => g.located.length || g.abstracts.length || g.articles.length,
  );
  return (
    <>
      {back}
      <SectionCard title={title(current)} subtitle={counts(current)}>
        {!hasPassages && <Typography variant="body2">{t('outcomes.noPassage')}</Typography>}
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 1 }}>
            {t('outcomes.method')}
          </Box>
          <Typography variant="body2">
            {t('outcomes.limit')} {t('outcomes.notCombined')}
          </Typography>
        </Box>
        <Stack divider={<Divider />}>
          {current.groups.map(
            ({ claim, located, abstracts, articles, transcript, conflict: flags }) => {
              const multiple =
                claim.comparators.length > 1 || (claim.comparator_texts?.length ?? 0) > 1;
              const comparator = formatClaimComparators(claim, t, i18n.language);

              const [a, b] = located;
              const canCompare =
                located.length === 2 && a.source_id !== b.source_id && claim.context_count === 0;
              return (
                <Stack key={claim.claim_id} gap={1.25} py={2}>
                  <Box>
                    <Typography component="h3" fontSize={17} fontWeight={700}>
                      {multiple
                        ? t('outcomes.' + claim.comparator_category)
                        : (comparator ?? t('outcomes.' + claim.comparator_category))}
                    </Typography>
                    {multiple && (
                      <Box component="details">
                        <Box
                          component="summary"
                          sx={{ cursor: 'pointer', color: 'primary.main', py: 1 }}
                        >
                          {t('outcomes.varied')}
                        </Box>
                        <Box component="ul" sx={{ pl: 2 }}>
                          {claim.comparators
                            .map((c) => participantName(c, i18n.language))
                            .concat(claim.comparator_texts ?? [])
                            .map((text, index) => (
                              <Typography component="li" variant="body2" key={index}>
                                {text}
                              </Typography>
                            ))}
                        </Box>
                      </Box>
                    )}
                    {claim.qualifiers?.map((q, i) => (
                      <Typography variant="body2" key={i}>
                        {formatQualifier(q, t)}
                      </Typography>
                    ))}
                    <Typography variant="body2" color="text.secondary">
                      {t('research.sourceCount', { count: claim.source_count })} ·{' '}
                      {t('research.extractedCount', { count: claim.finding_count })}
                    </Typography>
                  </Box>
                  {opposed(claim) && (
                    <Typography
                      fontWeight={700}
                      variant="body2"
                      sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1 }}
                    >
                      {t('outcomes.diverge')}
                    </Typography>
                  )}
                  {flags ? (
                    <Typography fontWeight={700}>{t('outcomes.conflict')}</Typography>
                  ) : (
                    <DirectionCounts claim={claim} compact />
                  )}
                  {[...located, ...abstracts].map((r) => (
                    <Stack key={r.id}>
                      <OriginalPassage relation={r} showNote />
                      <Button sx={{ alignSelf: 'start' }} onClick={() => open(claim, r.id)}>
                        {t('outcomes.audit')}
                      </Button>
                    </Stack>
                  ))}
                  {canCompare && (
                    <Button
                      variant="outlined"
                      sx={{ alignSelf: { sm: 'start' } }}
                      onClick={() => open(claim, a.id, b.id)}
                    >
                      {t('outcomes.compare')}
                    </Button>
                  )}
                  {articles.map((r) => (
                    <OriginalPassage key={r.id} relation={r} onInspect={() => open(claim, r.id)} />
                  ))}
                  {!located.length && !abstracts.length && (!articles.length || !!transcript) && (
                    <Button
                      sx={{ alignSelf: 'start' }}
                      endIcon={<Next />}
                      onClick={() => open(claim, transcript?.id)}
                    >
                      {t(transcript ? 'abstractMatch.inspect' : 'outcomes.evidence')}
                    </Button>
                  )}
                </Stack>
              );
            },
          )}
        </Stack>
      </SectionCard>
    </>
  );
}
