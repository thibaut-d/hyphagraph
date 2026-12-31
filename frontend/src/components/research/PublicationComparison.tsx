import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  ListItemButton,
  Stack,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import Expand from '@mui/icons-material/ExpandMoreRounded';
import Close from '@mui/icons-material/CloseRounded';
import { SectionCard } from '../ui';
import { FindingDirection, OriginalPassage } from './OriginalPassage';
import type { ClaimParticipant } from '../../types/inference';
import { participantName } from '../../utils/claimPresentation';
import { comparisonFields, findings, mixedScales, pairFor, type Finding } from './comparison';
import { assertionText } from './readingTrail';
import { ReviewOverlap } from './ReviewOverlap';
import { plotFor } from './contributions';
import { Contributions } from './TrialContributions';

const sides = ['A', 'B'];
const columns = { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1 };

function Mark({ side }: { side: number }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-grid',
        placeItems: 'center',
        flexShrink: 0,
        bgcolor: side ? 'text.primary' : 'primary.main',
        color: side ? 'background.paper' : 'primary.contrastText',
        fontSize: 13,
        fontWeight: 700,
        borderRadius: 1,
        width: 23,
        height: 23,
      }}
    >
      {sides[side]}
    </Box>
  );
}

interface Props {
  rows: Finding[];
  members: ClaimParticipant[];
}

export function PublicationComparison({ rows, members }: Props) {
  const { t, i18n } = useTranslation();
  const [params, update] = useSearchParams();
  const [editing, setEditing] = useState<0 | 1 | null>(null);
  const pair = pairFor(rows, params.get('relation'), params.get('against'));
  const results = params.get('panel') === 'results';
  const focused = params.get('panel') === 'contributions';
  const studies = focused || params.get('panel') === 'studies';
  const options = findings(rows);
  const sourceIds = Array.from(new Set(options.map((r) => r.source.source_id)));
  const reset = () => {
    const next = new URLSearchParams(params);
    for (const key of ['layer', 'relation', 'against', 'panel', 'via', 'branch']) next.delete(key);
    update(next, { replace: true });
  };
  if (!pair)
    return (
      <Alert severity="warning" action={<Button onClick={reset}>{t('research.retry')}</Button>}>
        {t(sourceIds.length < 2 ? 'compare.unavailable' : 'compare.invalid')}
      </Alert>
    );
  const fields = (row: Finding) => comparisonFields(row, members, i18n.language);
  const plots = pair.map(plotFor);
  const values = pair.map((row, i) => {
    const extracted = fields(row);
    if (plots[i]?.kind !== 'short') return extracted;
    return {
      ...extracted,
      timeframe: t('plots.shortTime'),
      sample: extracted.sample ? t('plots.sampleScope', { sample: extracted.sample }) : undefined,
    };
  });
  const citation = ({ source }: Finding) =>
    [source.source_authors?.[0] || source.source_title || t('research.unknown'), source.source_year]
      .filter(Boolean)
      .join(' · ');
  const outcomes = members
    .filter((m) => m.role_type === 'target' || m.role_type === 'outcome')
    .map((m) => participantName(m, i18n.language))
    .join(', ');
  const other = editing === 0 ? 1 : 0;
  const choose = (row: Finding) => {
    const next = new URLSearchParams(params);
    if (editing === 0 && row.relation.id !== params.get('relation')) {
      next.delete('via');
      next.delete('branch');
    }
    next.set(editing === 0 ? 'relation' : 'against', row.relation.id);
    setEditing(null);
    update(next);
  };
  const neutral = pair.some((r) => r.relation.direction === 'neutral');
  const limits = mixedScales(values[0].statistic, values[1].statistic);
  const methodKeys = [
    'population',
    'comparator',
    'outcome',
    'timeframe',
    'analysis',
    'sample',
  ] as const;
  const display = (v: ReturnType<typeof fields>, k: (typeof methodKeys)[number]) =>
    k === 'comparator' && v.within
      ? [t('compare.within'), v.comparator].filter(Boolean).join(' · ')
      : v[k];

  return (
    <Stack gap={1.5}>
      <SectionCard>
        <Stack gap={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={1}>
            <Typography
              component="h2"
              variant="h5"
              sx={{ '&::first-letter': { textTransform: 'uppercase' } }}
            >
              {outcomes || t('compare.action')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('research.sources')} · {sourceIds.length}
            </Typography>
          </Stack>
          <Box sx={columns} aria-label={t('compare.pair')} role="group">
            {pair.map((row, i) => (
              <Button
                key={sides[i]}
                variant="outlined"
                onClick={() => setEditing(i === 0 ? 0 : 1)}
                aria-label={t('compare.choose', { side: sides[i] }) + ' · ' + citation(row)}
                sx={{
                  minWidth: 0,
                  p: 1.2,
                  borderRadius: 2,
                  alignItems: 'stretch',
                  flexDirection: 'column',
                  textAlign: 'left',
                  justifyContent: 'space-between',
                  gap: 0.75,
                  borderColor: 'divider',
                  color: 'text.primary',
                  textTransform: 'none',
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Mark side={i} />
                  <Expand color="primary" />
                </Stack>
                <Typography component="span" fontSize={15} lineHeight={1.35} fontWeight={700}>
                  {citation(row)}
                </Typography>
                <FindingDirection relation={row.relation} />
              </Button>
            ))}
          </Box>
          <Tabs
            variant="fullWidth"
            value={studies ? 'studies' : results ? 'results' : 'methods'}
            sx={{ '& .MuiTab-root': { minWidth: 0, px: 0.25, fontSize: { xs: 14, sm: 16 } } }}
            aria-label={t('compare.action')}
            onChange={(_, panel) => {
              const next = new URLSearchParams(params);
              if (panel !== 'methods') next.set('panel', panel);
              else next.delete('panel');
              update(next, { replace: true });
            }}
          >
            <Tab value="methods" label={t('compare.methods')} />
            <Tab value="results" label={t('compare.results')} />
            <Tab value="studies" label={t('overlap.tab')} />
          </Tabs>
          {studies ? (
            <Stack gap={1.75} key={pair.map((row) => row.relation.id).join(':')}>
              {(focused || plots.some(Boolean)) && (
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  size="small"
                  color="primary"
                  aria-label={t('plots.scope')}
                  value={focused ? 'contributions' : 'studies'}
                  sx={{
                    '& .MuiToggleButton-root': {
                      minHeight: 44,
                      fontWeight: 700,
                      fontSize: 14,
                      textTransform: 'none',
                    },
                  }}
                  onChange={(_, value) => {
                    if (!value) return;
                    const next = new URLSearchParams(params);
                    next.set('panel', value);
                    update(next);
                  }}
                >
                  <ToggleButton value="studies">{t('plots.reviews')}</ToggleButton>
                  <ToggleButton value="contributions">{t('plots.findings')}</ToggleButton>
                </ToggleButtonGroup>
              )}
              {focused ? (
                <Contributions a={plots[0]} b={plots[1]} />
              ) : (
                <ReviewOverlap left={pair[0].source.source_url} right={pair[1].source.source_url} />
              )}
            </Stack>
          ) : results ? (
            <Stack gap={2}>
              <Stack gap={0.75} sx={{ bgcolor: 'action.hover', borderRadius: 2, p: 1.5 }}>
                <Typography fontWeight={700} variant="body2">
                  {t('compare.check')}
                </Typography>
                {neutral && <Typography variant="body2">{t('compare.neutral')}</Typography>}
                <Typography variant="body2">
                  {t(limits ? 'compare.units' : 'compare.caution')}
                </Typography>
              </Stack>
              {pair.map((row, i) => (
                <Stack key={row.relation.id} gap={0.75}>
                  <Stack direction="row" gap={1} alignItems="center">
                    <Mark side={i} />
                    <Typography fontWeight={700}>{t('compare.statistic')}</Typography>
                  </Stack>
                  <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {values[i].statistic || t('compare.unknown')}
                  </Typography>
                  {values[i].analysis && (
                    <Typography color="text.secondary" variant="body2">
                      {values[i].analysis}
                    </Typography>
                  )}
                  <OriginalPassage relation={row.relation} />
                  {assertionText(row.relation) && (
                    <Box component="details">
                      <Typography
                        component="summary"
                        color="primary"
                        sx={{ cursor: 'pointer', fontSize: 14 }}
                      >
                        {t('research.text')}
                      </Typography>
                      <Typography variant="body2" mt={1}>
                        {assertionText(row.relation)}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              ))}
            </Stack>
          ) : (
            <Stack divider={<Divider />} gap={1.5}>
              {methodKeys.map((key) => {
                const texts = values.map((v) => display(v, key));
                if ((key === 'analysis' || key === 'sample') && !texts.some(Boolean)) return null;
                return (
                  <Stack key={key} gap={0.85}>
                    <Typography component="h3" fontSize={16} fontWeight={700}>
                      {t('compare.' + key)}
                    </Typography>
                    {texts.map((text, i) => (
                      <Stack key={i} direction="row" gap={1} alignItems="flex-start">
                        <Mark side={i} />
                        <Typography
                          fontSize={15}
                          lineHeight={1.5}
                          color={text ? 'text.primary' : 'text.secondary'}
                        >
                          {text || t('compare.unknown')}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                );
              })}
            </Stack>
          )}
          {!studies && (
            <Typography color="text.secondary" variant="body2">
              {t('compare.interpret')}
            </Typography>
          )}
        </Stack>
      </SectionCard>
      <SectionCard title={t('research.sources')}>
        <Stack divider={<Divider />} gap={1.5}>
          {pair.map(({ relation, source }, i) => {
            const state = {
              reading: {
                query: params.toString(),
                sourceId: source.source_id,
                focusId: relation.id,
                members,
              },
            };
            return (
              <Stack key={relation.id} gap={1}>
                <Stack direction="row" alignItems="flex-start" gap={1}>
                  <Mark side={i} />
                  <Link
                    component={RouterLink}
                    state={state}
                    to={'/sources/' + source.source_id}
                    fontWeight={700}
                  >
                    {source.source_title || citation(pair[i])}
                  </Link>
                </Stack>
                <Button
                  component={RouterLink}
                  state={state}
                  to={'/relations/' + relation.id}
                  sx={{ alignSelf: 'start' }}
                >
                  {t('compare.trace')} {sides[i]}
                </Button>
              </Stack>
            );
          })}
          <Typography variant="body2" color="text.secondary">
            {t('compare.rule')} {t('compare.origin')}
          </Typography>
        </Stack>
      </SectionCard>
      {/* Unmount on selection so an interrupted exit cannot block the updated comparison. */}
      {editing !== null && (
        <Dialog
          open
          onClose={() => setEditing(null)}
          fullWidth
          maxWidth="sm"
          aria-labelledby="pick-finding"
          slotProps={{ paper: { sx: { m: 1.5, width: 'calc(100% - 24px)', maxHeight: '90dvh' } } }}
        >
          <DialogTitle
            id="pick-finding"
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 19,
            }}
          >
            {t('compare.choose', { side: sides[editing] })}
            <IconButton aria-label={t('compare.close')} onClick={() => setEditing(null)}>
              <Close />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers sx={{ p: 0, overflowWrap: 'anywhere' }}>
            {sourceIds
              .filter((id) => id !== pair[other].source.source_id)
              .map((id) => {
                const choices = options.filter((row) => row.source.source_id === id);
                return (
                  <Box key={id}>
                    <Box sx={{ bgcolor: 'action.hover', px: 2, py: 1.5 }}>
                      <Typography fontWeight={700}>{citation(choices[0])}</Typography>
                      <Typography color="text.secondary" variant="body2">
                        {choices[0].source.source_title}
                      </Typography>
                    </Box>
                    {choices.map((row, index) => {
                      const v = fields(row);
                      return (
                        <ListItemButton
                          key={row.relation.id}
                          selected={pair[editing].relation.id === row.relation.id}
                          onClick={() => choose(row)}
                          sx={{ py: 1.5, borderBottom: 1, borderColor: 'divider' }}
                        >
                          <Stack gap={0.5} minWidth={0}>
                            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                              <Typography variant="body2" fontWeight={700}>
                                {t('compare.index', { n: index + 1 })}
                              </Typography>
                              <FindingDirection relation={row.relation} />
                            </Stack>
                            <Typography variant="body2">
                              {display(v, 'comparator') || t('compare.unknown')}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {[v.outcome, v.timeframe, v.analysis, v.statistic]
                                .filter(Boolean)
                                .join(' · ')}
                            </Typography>
                          </Stack>
                        </ListItemButton>
                      );
                    })}
                  </Box>
                );
              })}
          </DialogContent>
        </Dialog>
      )}
    </Stack>
  );
}
