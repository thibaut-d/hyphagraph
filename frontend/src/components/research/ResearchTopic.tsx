import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { physicianSelection } from './physicianLinks';
import { topicQuery } from './topicNavigation';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { getEntity } from '../../api/entities';
import { getInferenceForEntity } from '../../api/inferences';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { participantName } from '../../utils/claimPresentation';
import { ClaimSummary } from './ClaimSummary';
import { entityPath } from '../../utils/entityPath';
import type { ClaimParticipant, InferenceRead } from '../../types/inference';
import { SectionCard } from '../ui';
import { ResearchEvidence } from './ResearchEvidence';

import { ReadingState } from './ReadingState';
import { filterClaims } from './researchSelection';
import { outcomeIndex } from './outcomeIndex';
import { OutcomeSummary } from './OutcomeSummary';
import { WorkingSelection, OpenSelection } from './WorkingSelection';
import { WorkSummary } from './WorkSummary';
import { Physician, ReadingModes } from './Journeys';
import { StudyPanel } from './StudyPanel';
import { studyReading } from './studyReading';

export function ResearchTopic({ topic }: { topic: string }) {
  const [params] = useSearchParams();
  const work = params.get('work') === '1' && params.get('mode') !== 'physician';
  return <TopicReader key={topic + ':' + work} topic={topic} work={work} />;
}

function TopicReader({ topic, work }: { topic: string; work: boolean }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const q = params.get('q');
  const researchDetail =
    params.get('mode') !== 'physician' && (params.get('claim') || params.get('outcome'));
  useEffect(() => {
    document.scrollingElement?.scrollTo?.(0, 0);
  }, []);
  const request = useAsyncResource({
    deps: [topic],
    load: async () => {
      const entity = await getEntity(encodeURIComponent(topic));
      const reading = await getInferenceForEntity(entity.id);
      if (reading.entity_id !== entity.id) throw new Error('Entity mismatch');
      return { entity, reading };
    },
  });
  return (
    <Stack gap={2} sx={{ mx: 'auto', maxWidth: 1050, overflowWrap: 'anywhere' }}>
      {params.get('fromReview') && (
        <Button
          component={RouterLink}
          startIcon={<Back />}
          sx={{ alignSelf: 'start' }}
          to={'/?' + new URLSearchParams({ review: params.get('fromReview')!, topic, work: '1' })}
        >
          {t('reviewGraph.back')}
        </Button>
      )}
      {!work && !(request.data && researchDetail) && (
        <Stack direction="row" justifyContent="space-between" flexWrap="wrap">
          <Button
            component={RouterLink}
            to={
              '/?' +
              new URLSearchParams({
                ...(q ? { q } : {}),
                ...physicianSelection(params),
                ...(params.get('mode') === 'physician' ? { mode: 'physician' } : {}),
              })
            }
            startIcon={<Back />}
          >
            {t(
              params.has('care') && params.get('mode') === 'physician'
                ? 'care.back'
                : 'research.topics',
            )}
          </Button>
          {request.data && params.get('mode') !== 'physician' && (
            <Button
              component={RouterLink}
              to={entityPath(request.data.entity)}
              state={{ researchTopic: topicQuery(request.data.entity.slug, params) }}
            >
              {t('research.details')}
            </Button>
          )}
        </Stack>
      )}
      <ReadingState request={request} />
      {request.data && (
        <WorkingSelection entity={request.data.reading.entity_id}>
          {!request.loading && (
            <Groups
              reading={request.data.reading}
              slug={request.data.entity.slug}
              onOpen={request.reload}
            />
          )}
        </WorkingSelection>
      )}
    </Stack>
  );
}

function Groups({
  reading,
  slug,
  onOpen,
}: {
  reading: InferenceRead;
  slug: string;
  onOpen: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language;
  const [params, update] = useSearchParams();
  const context = params.get('context') ?? '';
  const conflicts = params.get('opposed') === '1';
  const active = params.get('claim');
  const relation = params.get('relation');
  const mode = params.get('mode');
  const comparing = params.get('layer') === 'compare';
  const [limit, setLimit] = useState(12);
  const claims = reading.claim_inferences ?? [];
  const flagged = new Set(
    Object.values(reading.relations_by_kind)
      .flat()
      .filter((r) => r.passage?.assessment === 'conflict')
      .map((r) => r.id),
  );
  const topics = new Map<string, ClaimParticipant>();
  for (const claim of claims)
    for (const p of claim.participants) if (p.entity_slug) topics.set(p.entity_slug, p);
  const name = (key: string) => {
    const item = topics.get(key);
    return item ? participantName(item, lang) : key.replace(/[-_]/g, ' ');
  };
  const options = Array.from(topics.keys())
    .filter((k) => k !== slug)
    .sort((a, b) => name(a).localeCompare(name(b), lang));
  const matches = filterClaims(claims, context, conflicts);
  const outcome = params.get('outcome');
  const outcomes =
    active || params.get('mode') === 'physician' || params.get('work') === '1'
      ? []
      : outcomeIndex(reading, matches, slug, context);
  const selected = matches.find((c) => c.claim_id === active);
  const change = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    for (const k of ['claim', 'relation', 'layer', 'against', 'panel', 'via', 'branch'])
      next.delete(k);
    if (key === 'context' || key === 'opposed') next.delete('outcome');
    if (value) next.set(key, value);
    else next.delete(key);
    update(next);
  };
  const backToSummary = () => {
    const next = new URLSearchParams(params);
    for (const key of ['layer', 'against', 'panel']) next.delete(key);
    update(next);
  };
  useEffect(() => {
    document.scrollingElement?.scrollTo?.(0, 0);
  }, [active, comparing, outcome, relation, mode]);

  if (params.get('mode') === 'physician')
    return (
      <Physician
        slug={slug}
        title={name(slug) + (context ? ' × ' + name(context) : '')}
        reading={reading}
        claims={filterClaims(claims, context, false)}
      />
    );
  if (params.get('work') === '1')
    return <WorkSummary reading={reading} subject={name(slug)} onOpen={onOpen} />;

  return (
    <>
      <Typography
        variant="h4"
        component="h1"
        sx={{ fontSize: { xs: comparing ? 21 : 24, sm: 30 }, textWrap: 'balance' }}
      >
        {name(slug)}
        {context && ' × ' + name(context)}
      </Typography>
      <ReadingModes />
      <StudyPanel selection={studyReading(slug, reading, params)} />
      <OpenSelection library />
      {active ? (
        <>
          <Button
            sx={{ alignSelf: 'start' }}
            startIcon={<Back />}
            onClick={comparing && selected ? backToSummary : () => change('claim', null)}
          >
            {t(comparing && selected ? 'research.backSummary' : 'research.back')}
          </Button>
          {selected ? (
            <ResearchEvidence
              key={active}
              claim={selected}
              reading={reading}
              slug={slug}
              matches={matches}
            />
          ) : (
            <Alert severity="warning">{t('research.invalid')}</Alert>
          )}
        </>
      ) : (
        <>
          {(!outcome || outcome === 'all') && (
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'center' }}>
              <Autocomplete
                sx={{ flex: 1, bgcolor: 'background.paper', borderRadius: 3 }}
                options={options}
                value={context || null}
                getOptionLabel={name}
                onChange={(_, key) => change('context', key)}
                renderInput={(props) => (
                  <TextField
                    {...props}
                    label={t('research.related')}
                    placeholder={t('research.any')}
                  />
                )}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={conflicts}
                    onChange={(_, v) => change('opposed', v ? '1' : null)}
                  />
                }
                label={t('research.only')}
              />
            </Stack>
          )}
          {outcome !== 'all' && (outcomes.length > 0 || outcome) ? (
            <OutcomeSummary rows={outcomes} total={matches.length} change={change} />
          ) : (
            <>
              {!!outcomes.length && (
                <Button
                  sx={{ alignSelf: 'start' }}
                  startIcon={<Back />}
                  onClick={() => change('outcome', null)}
                >
                  {t('outcomes.back')}
                </Button>
              )}
              <SectionCard
                title={t('research.groups') + ' · ' + matches.length}
                subtitle={t('research.groupNote')}
              >
                <Stack divider={<Divider />}>
                  {!matches.length && <Typography>{t('research.none')}</Typography>}
                  {matches.slice(0, limit).map((c) => (
                    <ListItemButton
                      key={c.claim_id}
                      onClick={() => change('claim', c.claim_id)}
                      sx={{ px: 0, py: 2, gap: 1, justifyContent: 'space-between' }}
                    >
                      <ClaimSummary
                        claim={c}
                        flagged={c.relation_ids.some((id) => flagged.has(id))}
                      />
                      <Next color="primary" />
                    </ListItemButton>
                  ))}
                  {matches.length > limit && (
                    <Button onClick={() => setLimit((n) => n + 12)}>{t('research.more')}</Button>
                  )}
                </Stack>
              </SectionCard>
            </>
          )}
        </>
      )}
    </>
  );
}
