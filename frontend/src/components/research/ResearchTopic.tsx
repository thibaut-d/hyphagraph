import { Favorite } from '../notebook/Favorite';
import { startTransition, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DocumentMemory, type Snapshot } from './documentMemory';
import { QuestionGraph } from './QuestionGraph';
import { Link as RouterLink, useLocation, useSearchParams } from 'react-router-dom';
import { physicianSelection } from './physicianLinks';
import {
  clinicalListOrigin,
  discoveryOrigin,
  hasPracticeOrigin,
  publicReadingParams,
} from './discoveryLinks';
import { readingDestination } from './discovery';
import { focusQuestionPart, topicQuery } from './topicNavigation';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Divider,
  LinearProgress,
  FormControlLabel,
  ListItemButton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  TextField,
  Typography,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import Hub from '@mui/icons-material/HubRounded';
import Filters from '@mui/icons-material/TuneRounded';
import List from '@mui/icons-material/FormatListBulletedRounded';
import { TopicGraph } from './TopicGraph';
import { clearNode, graphView } from './topicIndex';
import { loadTopic } from './loadTopic';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { participantName } from '../../utils/claimPresentation';
import { ClaimSummary } from './ClaimSummary';
import { entityPath } from '../../utils/entityPath';
import type { ClaimParticipant, TopicRead } from '../../types/inference';
import { SectionCard } from '../ui';
import { ResearchEvidence } from './ResearchEvidence';
import { MergedFinding } from './MergedFinding';

import { ReadingState } from './ReadingState';
import { filterClaims, opposed } from './researchSelection';
import { outcomeIndex } from './outcomeIndex';
import { OutcomeSummary } from './OutcomeSummary';
import { WorkingSelection, OpenSelection } from './WorkingSelection';
import { WorkSummary } from './WorkSummary';
import { Physician, ReadingModes } from './Journeys';
import { StudyPanel } from './StudyPanel';
import { loadStudy, studyFlags, studyTopics, type StudyDetail } from './studyReading';
import { useStudyReading } from './useStudyReading';

export function ResearchTopic({ topic }: { topic: string }) {
  const [params] = useSearchParams();
  const work = params.get('work') === '1' && params.get('mode') !== 'physician';
  return <TopicReader key={topic + ':' + work} topic={topic} work={work} />;
}

function TopicReader({ topic, work }: { topic: string; work: boolean }) {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const q = params.get('q');
  const discovery = discoveryOrigin(params);
  // A study can be read in either space. Its practice card only exists in physician mode.
  const practiceOrigin = hasPracticeOrigin(params);
  const returnPath = readingDestination(
    new URLSearchParams({
      ...(discovery ?? { ...(q ? { q } : {}), ...physicianSelection(params) }),
      ...(practiceOrigin || params.get('mode') === 'physician' ? { mode: 'physician' } : {}),
    }),
  );
  const clinicalOrigin = clinicalListOrigin(returnPath, useLocation().state);
  const researchDetail =
    params.get('mode') !== 'physician' && (params.get('claim') || params.get('outcome'));
  // Start the one matching bundle alongside the API. UUID search results and
  // named links share the same index. The graph remains usable on chunk failure.
  const entry =
    !work &&
    (studyTopics().find((s) => s.slug === topic) ?? studyTopics().find((s) => s.entity === topic));
  const detail = useAsyncResource({
    enabled: !!entry,
    deps: [entry],
    load: () => (entry ? loadStudy(entry) : Promise.resolve(null)),
  });
  useEffect(() => {
    document.scrollingElement?.scrollTo?.(0, 0);
  }, []);
  // A full reading already contains the graph. Keep it when returning from
  // a document, physician view or list instead of fetching the graph twice.
  const [picked, setPicked] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const compact = !expanded && !work && graphView(params) && params.get('mode') !== 'physician';
  useEffect(() => {
    if (!compact) setExpanded(true);
  }, [compact]);
  const request = useAsyncResource({
    deps: [topic, entry, compact],
    load: () => loadTopic(topic, entry || undefined, compact),
  });
  const hasOverview = request.data && 'snapshot' in request.data.reading;
  const changingView = compact !== hasOverview;
  const awaitQuestion =
    detail.loading && (params.get('mode') === 'physician' || params.get('view') === 'question');
  return (
    <Stack gap={2} sx={{ mx: 'auto', maxWidth: 1050, overflowWrap: 'anywhere' }}>
      {params.get('fromReview') && (work || !discovery) && (
        <Button
          component={RouterLink}
          startIcon={<Back />}
          sx={{ alignSelf: 'start' }}
          to={'/?' + new URLSearchParams({ review: params.get('fromReview')!, topic, work: '1' })}
        >
          {t('reviewGraph.back')}
        </Button>
      )}
      {!work && (discovery || !(request.data && researchDetail)) && (
        <Stack direction="row" justifyContent="space-between" flexWrap="wrap">
          <Button
            component={RouterLink}
            state={clinicalOrigin}
            to={'/?' + returnPath}
            startIcon={<Back />}
          >
            {discovery
              ? i18n.language.startsWith('fr')
                ? 'Retour à mon parcours'
                : 'Back to my selection'
              : t(
                  params.has('care') && params.get('mode') === 'physician'
                    ? 'care.back'
                    : 'research.topics',
                )}
          </Button>
          {request.data && !researchDetail && params.get('mode') !== 'physician' && (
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
      {detail.loading && !request.loading && <LinearProgress aria-label={t('common.loading')} />}
      {detail.error && (
        <Alert
          severity="error"
          action={<Button onClick={() => window.location.reload()}>{t('study.reload')}</Button>}
        >
          {t('study.loadError')}
        </Alert>
      )}
      {request.data && (
        <WorkingSelection entity={request.data.reading.entity_id}>
          <TopicDocuments context={params.get('context') ?? ''}>
            {!request.loading && !awaitQuestion && !changingView && (
              <Groups
                picked={picked}
                setPicked={setPicked}
                detail={detail.data?.entity === request.data.entity.id ? detail.data : null}
                reading={request.data.reading}
                slug={request.data.entity.slug}
                onOpen={request.reload}
              />
            )}
          </TopicDocuments>
        </WorkingSelection>
      )}
    </Stack>
  );
}

// Keep the typed filter local to this topic, without rebuilding the graph on each keystroke.
function TopicDocuments({ context, children }: { context: string; children: ReactNode }) {
  const [snapshot, save] = useState<Snapshot>();
  const saved = snapshot?.context === context ? snapshot : undefined;
  return (
    <DocumentMemory.Provider value={{ context, saved, save }}>{children}</DocumentMemory.Provider>
  );
}

// Keep the anchor reachable while React prepares the below-graph study.
// Direct links, question graphs and keyboard focus need the panel immediately.
function GraphStudy({ immediate, children }: { immediate: boolean; children: ReactNode }) {
  const [ready, setReady] = useState(immediate);
  useEffect(() => {
    if (!ready) startTransition(() => setReady(true));
  }, [ready]);
  return (
    <Box
      id="topic-study"
      tabIndex={-1}
      sx={{ scrollMarginTop: 96 }}
      onFocus={() => setReady(true)}
      aria-busy={!ready && !immediate}
    >
      {ready || immediate ? children : <LinearProgress />}
    </Box>
  );
}

function showStudy() {
  focusQuestionPart('topic-study');
}

function Groups({
  detail,
  reading,
  slug,
  onOpen,
  picked,
  setPicked,
}: {
  picked?: string;
  setPicked: (id: string) => void;
  detail: StudyDetail | null;
  reading: TopicRead;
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
  const { hash } = useLocation();
  const [limit, setLimit] = useState(12);
  const [filters, setFilters] = useState(false);

  const claims = useMemo(() => reading.claim_inferences ?? [], [reading]);
  const flagged = useMemo(
    () =>
      new Set(
        Object.values(reading.relations_by_kind)
          .flat()
          .filter((r) => r.passage?.assessment === 'conflict')
          .map((r) => r.id),
      ),
    [reading],
  );
  const topics = useMemo(() => {
    const names = new Map<string, ClaimParticipant>();
    for (const claim of claims)
      for (const p of claim.participants) if (p.entity_slug) names.set(p.entity_slug, p);
    return names;
  }, [claims]);
  const name = (key: string) => {
    const item = topics.get(key);
    return item ? participantName(item, lang) : key.replace(/[-_]/g, ' ');
  };
  const matches = useMemo(
    () => filterClaims(claims, context, conflicts),
    [claims, context, conflicts],
  );
  const outcome = params.get('outcome');
  const graph = graphView(params);
  const questionView = params.get('view') === 'question';
  const showFilters = (!graph || filters) && (!outcome || outcome === 'all');
  const sortOptions = showFilters && !active && mode !== 'physician';
  const options = useMemo(() => {
    if (!sortOptions) return [];
    return Array.from(topics.entries())
      .filter(([key]) => key !== slug)
      .map(([key, item]) => ({ key, label: participantName(item, lang) }))
      .sort((a, b) => a.label.localeCompare(b.label, lang))
      .map(({ key }) => key);
  }, [sortOptions, topics, slug, lang]);
  const outcomes =
    graph ||
    active ||
    params.get('mode') === 'physician' ||
    params.get('work') === '1' ||
    'snapshot' in reading
      ? []
      : outcomeIndex(reading, matches, slug, context);
  const selected = matches.find((c) => c.claim_id === active);
  const change = (key: string, value: string | null) => {
    const next = publicReadingParams(params);
    for (const k of ['claim', 'relation', 'layer', 'against', 'panel', 'via', 'branch'])
      next.delete(k);
    if (key === 'context' || key === 'opposed') {
      next.delete('outcome');
      clearNode(next);
    }
    if (key === 'view') next.delete('outcome');
    if (key === 'outcome' && !value) next.set('view', 'list');
    if (value) next.set(key, value);
    else next.delete(key);
    update(next);
  };
  const backToSummary = () => {
    const next = publicReadingParams(params);
    for (const key of ['layer', 'against', 'panel']) next.delete(key);
    update(next);
  };
  const studyData = useMemo(
    () =>
      'snapshot' in reading
        ? {
            entity_id: reading.entity_id,
            claim_inferences: reading.claim_inferences,
            relations_by_kind: { anchored: reading.study_rows },
          }
        : reading,
    [reading],
  );
  const study = useStudyReading(detail, studyData, params);
  // The target only mounts after the candidate excerpts have been checked.
  const studyAnchor = hash === '#topic-study' && !!study && !study.stale;
  useEffect(() => {
    if (studyAnchor && document.getElementById('topic-study')) return showStudy();
    document.scrollingElement?.scrollTo?.(0, 0);
  }, [active, comparing, outcome, relation, mode, graph, hash, questionView, studyAnchor]);

  if (params.get('mode') === 'physician' && !('snapshot' in reading))
    return (
      <Physician
        selection={study}
        slug={slug}
        title={name(slug) + (context ? ' × ' + name(context) : '')}
        reading={reading}
        claims={filterClaims(claims, context, false)}
      />
    );
  if (params.get('work') === '1' && !('snapshot' in reading))
    return <WorkSummary reading={reading} subject={name(slug)} onOpen={onOpen} />;

  const title = name(slug) + (context ? ' × ' + name(context) : '');
  const mapOpen = !active && graph;
  const flags = study && !study.stale ? studyFlags(study.study) : undefined;
  const divergent = matches.filter(opposed).length;
  const question = mapOpen && questionView && study && !study.stale ? study : null;
  return (
    <>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        gap={1}
        alignItems={{ md: 'center' }}
        justifyContent="space-between"
      >
        <Stack direction="row" alignItems="center" gap={1}>
          <Typography
            variant="h4"
            component="h1"
            sx={{ fontSize: { xs: comparing ? 21 : 24, sm: 30 }, textWrap: 'balance' }}
          >
            {title}
          </Typography>
          {study && !study.stale && !active && !context ? (
            <Favorite
              compact
              kind="study"
              id={study.study.slug}
              title={study.study.question[lang?.startsWith('fr') ? 'fr' : 'en']}
              version={study.study.compilation.outputSha256}
            />
          ) : (
            !active && (
              <Favorite compact kind="topic" id={slug + ':' + (context ?? '')} title={title} />
            )
          )}
        </Stack>
        <Box sx={{ width: { md: 330 }, flexShrink: 0 }}>
          <ReadingModes />
        </Box>
      </Stack>
      {question && (
        <>
          <QuestionGraph
            selection={question}
            picked={picked}
            onPick={setPicked}
            onSummary={showStudy}
          />
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Button startIcon={<Hub />} onClick={() => change('view', 'graph')}>
              {t('study.fullGraph')}
            </Button>
            <OpenSelection library />
          </Stack>
        </>
      )}
      {!active && !question && (
        <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={graph ? 'graph' : 'list'}
            aria-label={t('topicGraph.display')}
            onChange={(_, view) => {
              if (view) change('view', view === 'list' ? 'list' : null);
            }}
          >
            <ToggleButton value="graph" sx={{ gap: 0.75, minHeight: 42, px: 1.5 }}>
              <Hub fontSize="small" />
              {t('topicGraph.title')}
            </ToggleButton>
            <ToggleButton value="list" sx={{ gap: 0.75, minHeight: 42, px: 1.5 }}>
              <List fontSize="small" />
              {t('topicGraph.list')}
            </ToggleButton>
          </ToggleButtonGroup>
          {graph && (
            <Button
              startIcon={<Filters />}
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
              sx={{ minHeight: 42 }}
            >
              {t('topicGraph.filters')}
              {context || conflicts ? ' · ' + (Number(!!context) + Number(conflicts)) : ''}
            </Button>
          )}
          <OpenSelection library />
          {mapOpen && study && !study.stale && !questionView && (
            <Button onClick={() => change('view', 'question')} sx={{ minHeight: 42 }}>
              {t('study.graph')}
            </Button>
          )}
          {mapOpen && study && !study.stale && (
            <Button
              sx={{ ml: { sm: 'auto' }, minHeight: 42 }}
              color={flags?.retracted ? 'error' : flags?.flagged ? 'warning' : 'primary'}
              onClick={showStudy}
            >
              {t('topicGraph.study')}
              {flags?.retracted
                ? ' · ' + t('topicGraph.retraction')
                : flags?.flagged
                  ? ' · ' + t('topicGraph.notes')
                  : ''}
            </Button>
          )}
        </Stack>
      )}
      {(!mapOpen || study?.stale) && <StudyPanel selection={study} />}
      {active ? (
        <>
          <OpenSelection library />
          <Button
            sx={{ alignSelf: 'start' }}
            startIcon={<Back />}
            onClick={comparing && selected ? backToSummary : () => change('claim', null)}
          >
            {t(
              comparing && selected
                ? 'research.backSummary'
                : graph
                  ? 'topicGraph.back'
                  : 'research.back',
            )}
          </Button>
          {selected ? (
            <ResearchEvidence
              key={active}
              claim={selected}
              reading={reading}
              slug={slug}
              matches={matches}
            />
          ) : relation && /^[a-f0-9]{16}$/.test(active) &&
            !claims.some((c) => c.claim_id === active) &&
            matches.some((c) => c.relation_ids.includes(relation)) ? (
            <MergedFinding
              key={JSON.stringify([reading.entity_id, active, relation])}
              entity={reading.entity_id}
              previous={active}
              relation={relation}
              matches={matches}
            />
          ) : (
            <Alert severity="warning">{t('research.invalid')}</Alert>
          )}
        </>
      ) : (
        <>
          {!question && showFilters && (
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'center' }}>
              <Autocomplete
                size="small"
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
          {graph ? (
            <>
              {!question && (
                <TopicGraph
                  reading={reading}
                  matches={matches}
                  title={title}
                  context={context}
                  flagged={flagged}
                  showAll={() => change('outcome', 'all')}
                  divergent={divergent}
                  setContext={(key) => change('context', key)}
                  toggleDivergent={() => change('opposed', conflicts ? null : '1')}
                />
              )}
              {study && !study.stale && (
                <GraphStudy immediate={!!question || studyAnchor}>
                  <StudyPanel
                    selection={study}
                    questionGraph={!!question}
                    picked={question ? picked : undefined}
                  />
                </GraphStudy>
              )}
            </>
          ) : outcome !== 'all' && (outcomes.length > 0 || outcome) ? (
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
