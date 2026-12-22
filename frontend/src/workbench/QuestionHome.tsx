import { useContext, useLayoutEffect, useRef, useState } from 'react';
import Tune from '@mui/icons-material/TuneRounded';
import { SubscriptionSettings } from './SubscriptionSettings';
import { WeeklySummary } from './WeeklySummary';
import { useDelivery, type SubscriptionControl } from './useDelivery';
import { createPortal } from 'react-dom';
import {
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Clear from '@mui/icons-material/CloseRounded';
import Search from '@mui/icons-material/SearchRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import More from '@mui/icons-material/ExpandMoreRounded';
import Less from '@mui/icons-material/ExpandLessRounded';
import Edit from '@mui/icons-material/EditNoteRounded';
import Check from '@mui/icons-material/FactCheckOutlined';
import Directory from '@mui/icons-material/FolderOutlined';
import { checklistProgress, type Lane, type QueueCounts, type ReviewFile } from './editorialFiles';
import { PageSlots } from '../components/layout/PageSlots';
import { SectionCard } from '../components/ui';
import { siteDisplayName } from '../config/site';
import { CardStatus, QuestionActions, type CardState, type HomeAction } from './QuestionActions';
import type { Corpus, Question, Source } from './model';
import {
  comparisonAnswers,
  dossierSearch,
  matchesIncoming,
  questionSearch,
} from './questionSearch';
import { ComparisonAnswer } from './ComparisonAnswer';
import { CoverageContext } from './coverageSession';
import { projectCoverage } from './coeliacEvidence';
import { TopicDossier } from './TopicDossier';
import Compare from '@mui/icons-material/CompareArrowsRounded';
import { ConceptSearchDialog } from './ConceptSearchDialog';
import { TopicComparisonDialog } from './TopicComparisonDialog';
import { TopicRelationsDialog } from './TopicRelationsDialog';
import Columns from '@mui/icons-material/ViewColumnOutlined';
import { conceptQuery } from './conceptSearch';
import { Task } from './Task';
import { useCopy } from './useCopy';
import { pendingTranscriptions, type Transcriptions } from './transcription';
import { readingFile } from './publication';
import { currentEdition, currentNotice } from './editorialCard';
import type { GraphFile } from './graphSubmission';
import { FollowedCards } from './FollowedCards';
import type { Bulletin, FollowedCard } from './cardFollowing';
import type { InboxControl } from './NotificationInbox';

const PREVIEW_SIZE = 3;

export function QuestionHome({
  lookup,
  openLookup,
  closeLookup,
  revisedKey,
  readExercise,
  exerciseUpdates,
  followed: cards,
  subscriptions,
  inbox,
  toggleSimulation,
  transcriptions,
  bulletins,
  mark,
  graphs,
  corpus,
  query,
  setQuery,
  enter,
  counts,
  openQueue,
  checklists,
  resumeChecklist,
  incoming,
  submission,
}: {
  lookup?: string;
  openLookup: (id: string, replace?: boolean) => void;
  closeLookup: () => void;
  revisedKey?: string;
  readExercise?: () => void;
  exerciseUpdates: number;
  followed: FollowedCard[];
  subscriptions?: SubscriptionControl;
  inbox: InboxControl;
  toggleSimulation?: () => void;
  transcriptions: Transcriptions;
  bulletins?: Bulletin[];
  mark: (item: FollowedCard) => void;
  graphs: GraphFile[];
  corpus: Corpus;
  query: string;
  setQuery: (query: string) => void;
  enter: (question: Question, destination: HomeAction, focus?: string) => void;
  incoming?: { source: Source; description: string; open: () => void };
  submission?: { ready: boolean; track: () => void };
  counts: QueueCounts;
  checklists: ReviewFile[];
  resumeChecklist: (file: ReviewFile) => void;
  openQueue: (lane: Lane) => void;
}) {
  const { t, lang } = useCopy();
  const [settings, showSettings] = useState(false);
  const [allQuestions, setAllQuestions] = useState(false);
  const plan = useDelivery(cards, subscriptions);
  const followed = plan.inbox;
  const time = subscriptions?.time;
  const read = (item: FollowedCard) => enter(item.question, 'practitioner');
  const stateFor = (question: Question): CardState => {
    const file = readingFile(graphs, question.key, lang);
    if (file)
      return { edition: currentEdition(file)!.number, notice: currentNotice(file), revised: false };
    const bulletin = bulletins?.find((b) => b.key === question.key);
    return {
      notice: bulletin?.kind === 'suspended' ? bulletin : undefined,
      revised: revisedKey === question.key,
    };
  };
  const slots = useContext(PageSlots);
  const input = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const directory = useRef<HTMLDivElement>(null);
  const pickedQuestion = useRef(false);
  useLayoutEffect(() => {
    // A selected example replaces the button. Typing in search must keep focus.
    if (!pickedQuestion.current) return;
    pickedQuestion.current = false;
    result.current?.focus({ preventScroll: true });
    document.scrollingElement?.scrollTo?.(0, 0);
  }, [query]);
  const { term, matches, exactId, focus } = questionSearch(corpus, query, t);
  const match = matches.length === 1 ? matches[0] : undefined;
  const pending = corpus.questions
    .filter((q) => q.series && (!term || q === match))
    .flatMap((q) =>
      pendingTranscriptions(q, transcriptions)
        .filter((task) => !exactId || task.id === term.toUpperCase())
        .map(({ id, lane }) => (
          <Button
            key={q.key + id}
            variant="outlined"
            sx={{ minHeight: 46, textAlign: 'left' }}
            onClick={() => enter(q, lane, id)}
          >
            {t(q.scope)} · {id} · {t(lane === 'review' ? 'pairReviewNow' : 'pairResume')}
          </Button>
        )),
    );
  const file = useContext(CoverageContext)?.file;
  const dossiers = [...new Set(corpus.questions.flatMap((q) => (q.dossier ? [q.dossier] : [])))];
  const results =
    exactId || time !== undefined
      ? []
      : dossiers.flatMap((original) => {
          const dossier = file ? projectCoverage(original, file) : original;
          return dossierSearch(dossier, term, t).map((item) => ({
            original,
            item,
            id: original.title + '/' + item.title,
          }));
        });
  // Keep the originating directory mounted below the map.
  const [base, reading] = lookup?.split('/relations/') ?? [];
  const active = base ? results.find((item) => item.id === base) : undefined;
  const collection =
    time === undefined && !exactId ? dossiers.find((item) => item.conceptIndex) : undefined;
  const index = collection?.conceptIndex;
  const seed = index && conceptQuery(index, term, t);
  const answers = collection?.comparison ? comparisonAnswers(collection.comparison, term, t) : [];
  const canCompare = seed && (!term || seed.terms.length > 0);
  const path = base?.split('/') ?? [];
  const comparing = path[0] === 'compare';
  const comparePath = comparing ? 'compare/contrast' : 'contrast';
  const contrast = path[comparing ? 1 : 0] === 'contrast' ? collection?.comparison : undefined;
  const topic = contrast && path[comparing ? 2 : 1];
  const map = (active?.original ?? collection)?.comparison?.relations;
  const openMap = map && base ? () => openLookup(base + '/relations/') : undefined;
  const destination = topic && collection?.access?.find((item) => item.title === topic);
  if (topic && !destination) throw new Error('Unresolved comparison article');
  const openComparison = () => openLookup('compare');
  const paper =
    !matches.length && incoming && matchesIncoming(term, incoming.source, t) ? incoming : undefined;
  const showResult =
    !!(match || answers.length || (paper && !submission) || (term && results.length)) &&
    time === undefined;
  const first = followed.find((card) => card.unread || card.update?.kind === 'suspended');
  const preview =
    (time !== undefined ||
      !term ||
      (followed.length > 1 && first?.update?.kind === 'suspended') ||
      (revisedKey && match?.key === revisedKey && first?.question.key === revisedKey)) &&
    (first?.unread || first?.update?.kind === 'suspended')
      ? first
      : undefined;
  const questions = term
    ? matches
    : matches
        .filter((item) => item.key !== preview?.question.key)
        .sort((a, b) => Number(!!b.suggestedSearch) - Number(!!a.suggestedSearch));
  const canExpand = !term && questions.length > PREVIEW_SIZE;
  const visibleQuestions =
    canExpand && !allQuestions ? questions.slice(0, PREVIEW_SIZE) : questions;
  const groups = new Map<string, Question[]>();
  for (const question of visibleQuestions) {
    const group =
      canExpand && allQuestions ? (question.catalogueGroup ?? 'homeOtherQuestions') : '';
    const entries = groups.get(group) ?? [];
    entries.push(question);
    groups.set(group, entries);
  }
  const browse = !term && results.length > 0 && (
    <Button
      variant="outlined"
      startIcon={<Directory />}
      endIcon={<More />}
      aria-controls="dossier-results"
      sx={{ minHeight: 44, alignSelf: 'start' }}
      onClick={() => {
        directory.current?.focus({ preventScroll: true });
        directory.current?.scrollIntoView?.({ block: 'start' });
      }}
    >
      {t(collection?.directoryLabel ?? 'lookupExamples')}
    </Button>
  );
  const compareControls = !answers.length && canCompare && (
    <Stack
      direction="row"
      gap={1}
      alignItems="stretch"
      sx={{
        mt: 0.65,
        mb: term ? -1.5 : 0,
        '& .MuiButton-root': {
          minHeight: 44,
          px: 0.5,
          lineHeight: 1.35,
          textAlign: 'left',
          fontSize: { xs: 14, sm: 15 },
        },
      }}
    >
      <Button aria-haspopup="dialog" startIcon={<Compare />} onClick={openComparison}>
        {t(seed.ready ? 'cxCompareCount' : 'cxOpen', { n: seed.terms.length })}
      </Button>
      {collection?.comparison &&
        !seed.unmatched.length &&
        (!term ||
          index?.terms.some((entry) => entry.destination && seed.terms.includes(entry.label))) && (
          <Button
            aria-haspopup="dialog"
            startIcon={<Columns />}
            onClick={() => openLookup('contrast')}
          >
            {t(collection.comparison.title)}
          </Button>
        )}
    </Stack>
  );
  const questionList = questions.length > 0 && (
    <Stack
      gap={1}
      component="section"
      aria-labelledby="question-results"
      sx={{ mt: term && results.length ? 1 : 0 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        flexWrap="wrap"
      >
        <Typography component="h2" id="question-results" fontSize={18} fontWeight={700}>
          {t(term ? 'homeResults' : 'homeQuestions')}
        </Typography>
        {canExpand && (
          <Button
            aria-expanded={allQuestions}
            aria-controls="question-catalogue"
            onClick={() => setAllQuestions(!allQuestions)}
            endIcon={allQuestions ? <Less /> : <More />}
            sx={{ minHeight: 44 }}
          >
            {t(allQuestions ? 'homeFewer' : 'homeAll', { count: questions.length })}
          </Button>
        )}
      </Stack>
      <Stack id="question-catalogue" gap={1.5}>
        {Array.from(groups, ([group, entries]) => (
          <Stack key={group} gap={0.75}>
            {group && (
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={0.75}
              >
                <Typography component="h3" color="text.secondary" fontWeight={700}>
                  {t(group)}
                </Typography>
                {results
                  .filter(
                    ({ original, item }) =>
                      item.target.kind === 'directory' &&
                      entries.some((q) => q.dossier === original),
                  )
                  .map(({ original, id }) => (
                    <Button
                      key={id}
                      startIcon={<Directory />}
                      aria-haspopup="dialog"
                      onClick={() => openLookup(id)}
                      sx={{ minHeight: 44 }}
                    >
                      {t(original.shortcut)}
                    </Button>
                  ))}
              </Stack>
            )}
            <SectionCard>
              <Stack divider={<Divider />} sx={{ my: -1 }}>
                {entries.map((q) => {
                  const state = stateFor(q);
                  return (
                    <ListItemButton
                      key={q.key}
                      sx={{ gap: 1.25, px: 0, py: 1.7 }}
                      onClick={() => {
                        pickedQuestion.current = true;
                        setQuery(t(q.suggestedSearch ?? q.title));
                      }}
                    >
                      <Stack flex={1} gap={0.45}>
                        <Typography color="primary" variant="body2" fontWeight={700}>
                          {t(q.scope)}
                        </Typography>
                        <Typography fontWeight={700} lineHeight={1.35} sx={{ textWrap: 'balance' }}>
                          {t(q.title)}
                        </Typography>
                        <CardStatus question={q} state={state} />
                      </Stack>
                      <Next fontSize="small" color="primary" />
                    </ListItemButton>
                  );
                })}
              </Stack>
            </SectionCard>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
  const brand = (
    <Typography
      fontWeight={800}
      color="primary"
      sx={{ fontSize: { xs: 16, sm: 20 }, '@media(max-width:349px)': { fontSize: 13 } }}
    >
      <Box component="span" sx={{ display: { lg: 'none' } }}>
        {siteDisplayName}
      </Box>
      <Box component="span" sx={{ display: { xs: 'none', lg: 'inline' } }}>
        {t('navTitle')}
      </Box>
    </Typography>
  );
  return (
    <>
      {slots.search && createPortal(brand, slots.search)}
      {active && (
        <TopicDossier
          key={active.id}
          dossier={active.original}
          lookup={active.item}
          openMap={openMap}
          close={closeLookup}
        />
      )}
      {comparing && collection && index && seed && (
        <ConceptSearchDialog
          dossier={collection}
          index={index}
          seed={seed}
          article={contrast ? undefined : path[1]}
          compareTopics={collection.comparison ? () => openLookup('compare/contrast') : undefined}
          openArticle={(id) => openLookup('compare/' + id)}
          openMap={openMap}
          close={closeLookup}
        />
      )}
      {contrast && index && seed && collection && (
        <>
          <TopicComparisonDialog
            pack={contrast}
            index={index}
            search={comparing ? [] : answers.length === 1 ? answers[0].topics : seed.terms}
            fromGraph={comparing}
            close={closeLookup}
            openArticle={(id) => openLookup(comparePath + '/' + id)}
          />
          {destination && (
            <TopicDossier
              dossier={collection}
              lookup={{ ...destination, returnLabel: 'tcBack' }}
              openMap={openMap}
              close={closeLookup}
            />
          )}
        </>
      )}
      {reading !== undefined && map && (
        <TopicRelationsDialog
          map={map}
          current={reading || undefined}
          back={closeLookup}
          open={(key) => openLookup(base + '/relations/' + key, !!reading)}
        />
      )}
      {lookup && !active && !comparing && !contrast && (
        <Typography role="alert">
          {t('lookupUnavailable')} <Button onClick={closeLookup}>{t('lookupBack')}</Button>
        </Typography>
      )}
      {settings && subscriptions && (
        <SubscriptionSettings
          questions={corpus.questions}
          follows={subscriptions.direct}
          preferences={subscriptions.preferences}
          close={() => showSettings(false)}
          save={(value) => {
            subscriptions.save(value);
            showSettings(false);
          }}
        />
      )}
      <Stack
        gap={showResult ? 1.75 : 3}
        sx={{
          maxWidth: 700,
          mx: 'auto',
          pt: { xs: showResult ? 0 : 1.5, md: 5 },
          overflowWrap: 'anywhere',
        }}
      >
        <Stack gap={0.75}>
          <Stack
            direction="row"
            gap={1}
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
          >
            <Typography color="warning.main" variant="body2" fontWeight={700}>
              {t(match?.series ? 'demoMeasurement' : 'sim')}
            </Typography>
            {!match?.series && subscriptions && time === undefined && (
              <Button
                aria-haspopup="dialog"
                aria-label={t('subEntry')}
                title={t('subEntry')}
                startIcon={<Tune />}
                size="small"
                sx={{
                  px: 0.5,
                  minHeight: 44,
                  '@media(max-width:359px)': {
                    minWidth: 44,
                    '& .MuiButton-startIcon': { m: 0 },
                    '& .subscription-label': { display: 'none' },
                  },
                }}
                onClick={() => showSettings(true)}
              >
                <span className="subscription-label">{t('subEntry')}</span>
              </Button>
            )}
          </Stack>
          {!showResult && (
            <Typography
              variant="h4"
              component="h1"
              sx={{ fontSize: { xs: 25, sm: 32 }, lineHeight: 1.25 }}
            >
              {time !== undefined ? t('subTitle') : t('homeTitle')}
            </Typography>
          )}
        </Stack>
        {time !== undefined ? (
          <Typography sx={{ mt: -2 }} color="text.secondary">
            {t('subSim')} ·{' '}
            {new Intl.DateTimeFormat(lang, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }).format(time)}
          </Typography>
        ) : (
          <Box
            component="form"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              input.current?.blur();
              if (!answers.length && seed?.combined) openComparison();
            }}
          >
            <TextField
              inputRef={input}
              label={t('navQuery')}
              placeholder={t('lookupHint')}
              value={query}
              fullWidth
              onChange={(event) => setQuery(event.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' },
                '& input::placeholder': { color: 'text.secondary', opacity: 1 },
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search color="primary" />
                    </InputAdornment>
                  ),
                  endAdornment: query && (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label={t('homeClear')}
                        edge="end"
                        sx={{ width: 44, height: 44 }}
                        onClick={() => {
                          setQuery('');
                          input.current?.focus();
                        }}
                      >
                        <Clear fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                },
                htmlInput: { enterKeyHint: 'search' },
              }}
            />
            {!answers.length && seed?.combined && (
              <Stack gap={0.6} mt={1.5} aria-live="polite">
                <Typography fontWeight={700} variant="body2">
                  {t('cxRecognized')}
                </Typography>
                <Typography lineHeight={1.5}>
                  {seed.terms.map((key) => t(key)).join(' · ')}
                </Typography>
                {!!seed.unmatched.length && (
                  <Typography variant="body2" color="text.secondary">
                    {t('cxIgnored', { terms: seed.unmatched.join(' · ') })}
                  </Typography>
                )}
              </Stack>
            )}
            {term && compareControls}
          </Box>
        )}
        {!!answers.length && (
          <Stack aria-live="polite">
            {answers.map((pair) => (
              <ComparisonAnswer key={pair.summary.text} pair={pair} placement="search" />
            ))}
            {answers.length === 1 && (
              <Button
                aria-haspopup="dialog"
                startIcon={<Columns />}
                endIcon={<Next />}
                onClick={() => openLookup('contrast')}
                sx={{ minHeight: 46, alignSelf: 'start', textAlign: 'left', px: 1 }}
              >
                {t('tcComparePair')}
              </Button>
            )}
          </Stack>
        )}
        {time === undefined &&
          readExercise &&
          (!term || matches.some((q) => q.key === 'acupuncture')) && (
            <SectionCard>
              <Task
                title={exerciseUpdates ? t('rcHome', { count: exerciseUpdates }) : t('rtHome')}
                description={exerciseUpdates ? t('rcHomeHint') : t('rtResume')}
                icon={<Check />}
                open={readExercise}
              />
            </SectionCard>
          )}
        <FollowedCards
          preview={preview}
          inbox={inbox}
          simulation={!!bulletins}
          cards={followed}
          mark={mark}
          read={read}
        />
        {subscriptions && <WeeklySummary control={subscriptions} plan={plan} read={read} />}
        {bulletins && (
          <Button onClick={toggleSimulation} sx={{ minHeight: 44 }}>
            {t(time !== undefined ? 'subStop' : 'nfExit')}
          </Button>
        )}
        {time === undefined && submission && (
          <SectionCard>
            <Stack gap={0.85}>
              <Typography variant="body2" color="primary" fontWeight={700}>
                {t('homeSent')}
              </Typography>
              <Typography component="h2" fontWeight={700} fontSize={18}>
                {t('rpEntry')}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t(submission.ready ? 'homeChecked' : 'homeWaiting')}
              </Typography>
              <Button variant="outlined" sx={{ minHeight: 44, mt: 0.6 }} onClick={submission.track}>
                {t('homeTrack')}
              </Button>
            </Stack>
          </SectionCard>
        )}
        {time === undefined && (counts.contribute > 0 || counts.review > 0) && (
          <Stack gap={1} component="section" aria-labelledby="queue-home">
            <Typography id="queue-home" component="h2" fontSize={18} fontWeight={700}>
              {t(submission ? 'homeTasks' : 'queueHome')}
            </Typography>
            <Stack direction="row" gap={1} useFlexGap flexWrap="wrap">
              {(['contribute', 'review'] as const).map(
                (lane) =>
                  counts[lane] > 0 && (
                    <Button
                      key={lane}
                      onClick={() => openQueue(lane)}
                      startIcon={lane === 'contribute' ? <Edit /> : <Check />}
                      sx={{ minHeight: 48, flex: '1 0 auto', bgcolor: 'background.paper', px: 1.6 }}
                    >
                      {t('queueHome_' + lane)} · {counts[lane]}
                    </Button>
                  ),
              )}
            </Stack>
          </Stack>
        )}
        {time === undefined &&
          checklists.map((item) => {
            const progress = checklistProgress(item);
            if (!progress) return null;
            return (
              <ListItemButton
                key={item.key}
                onClick={() => resumeChecklist(item)}
                sx={{ bgcolor: 'background.paper', borderRadius: 2, py: 1.5, gap: 1 }}
              >
                <Stack gap={0.25} flex={1}>
                  <Typography color="primary" fontWeight={700} variant="body2">
                    {t(progress.next ? 'queueResumeChecks' : 'queueReadChecks')} · {progress.count}/
                    {progress.total}
                  </Typography>
                  <Typography fontWeight={700} lineHeight={1.35} sx={{ textWrap: 'balance' }}>
                    {t(item.question.title)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t(item.scope)}
                  </Typography>
                </Stack>
                <Next color="primary" fontSize="small" />
              </ListItemButton>
            );
          })}
        {time === undefined && (
          <Stack ref={result} tabIndex={-1} gap={1.75} aria-live="polite">
            {pending.length > 1 ? (
              <Box
                component="details"
                sx={{ '& summary': { cursor: 'pointer', py: 1.6, fontWeight: 700 } }}
              >
                <summary>
                  {t('pairPending')} · {pending.length}
                </summary>
                <Stack gap={1}>{pending}</Stack>
              </Box>
            ) : (
              pending
            )}
            {browse}
            {!term && !match && !paper && questionList}
            {!term && compareControls}
            {!!results.length && (
              <Stack
                ref={directory}
                tabIndex={-1}
                component="section"
                aria-labelledby="dossier-results"
                gap={1}
                sx={{ scrollMarginTop: 88 }}
              >
                <Typography
                  component={term && !match ? 'h1' : 'h2'}
                  id="dossier-results"
                  fontSize={18}
                  fontWeight={700}
                >
                  {t(term ? 'lookupMatches' : (collection?.directoryLabel ?? 'lookupExamples'))}
                </Typography>
                <SectionCard>
                  <Stack divider={<Divider />} sx={{ my: -1 }}>
                    {results.map(({ item, id }) => (
                      <ListItemButton
                        key={id}
                        onClick={() => openLookup(id)}
                        aria-haspopup="dialog"
                        aria-label={t(item.category) + ' · ' + t(item.title)}
                        sx={{ minHeight: 70, px: 0, py: 1.55, gap: 1.5, borderRadius: 1 }}
                      >
                        <Stack minWidth={0} gap={0.25} flex={1}>
                          <Typography variant="body2" color="primary" fontWeight={700}>
                            {t(item.category)}
                          </Typography>
                          <Typography fontWeight={700} lineHeight={1.35}>
                            {t(item.title)}
                          </Typography>
                        </Stack>
                        <Next color="primary" fontSize="small" />
                      </ListItemButton>
                    ))}
                  </Stack>
                </SectionCard>
              </Stack>
            )}
            {match ? (
              <QuestionActions
                question={match}
                state={stateFor(match)}
                reference={exactId ? term.toUpperCase() : undefined}
                finding={focus}
                open={(action) =>
                  enter(
                    match,
                    action,
                    exactId ? term.toUpperCase() : action === 'researcher' ? focus : undefined,
                  )
                }
              />
            ) : paper ? (
              !submission && (
                <SectionCard>
                  <Typography component="h1" variant="h6">
                    {t('rpIncoming')}
                  </Typography>
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    {t('homeIncoming')}
                  </Typography>
                  <Task
                    title={t('rpEntry')}
                    description={t(paper.description)}
                    icon={<Edit />}
                    open={paper.open}
                  />
                </SectionCard>
              )
            ) : term && questions.length ? (
              questionList
            ) : answers.length ? null : term && !results.length && canCompare ? (
              !seed.combined && <Typography color="text.secondary">{t('cxReady')}</Typography>
            ) : term && !results.length ? (
              <Stack gap={1} alignItems="start">
                <Typography fontWeight={700}>{t('noMatch')}</Typography>
                <Typography color="text.secondary">{t('homeTryAgain')}</Typography>
                <Button variant="outlined" sx={{ minHeight: 44 }} onClick={() => setQuery('')}>
                  {t('homeExamples')}
                </Button>
              </Stack>
            ) : null}
          </Stack>
        )}
        {toggleSimulation && !bulletins && !term && (
          <Button variant="outlined" sx={{ minHeight: 46, mb: 2 }} onClick={toggleSimulation}>
            {t('nfDemo')}
          </Button>
        )}
      </Stack>
    </>
  );
}
