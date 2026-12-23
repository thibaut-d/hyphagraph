import { MeasurementView } from '../workbench/MeasurementView';
import { ManualWorkspace } from '../workbench/ManualWorkspace';
import { VersionDialog } from '../workbench/VersionDialog';
import { beginReassessment, reassessmentState } from '../workbench/reassessment';
import { ReassessmentPlan } from '../workbench/ReassessmentPlan';
import { jin2026, startVersions, versionState, type VersionBook } from '../workbench/cardVersions';
import { reviewFile, type Lane, type ReviewFile } from '../workbench/editorialFiles';
import { WorkbenchNavigation, type Destination } from '../workbench/WorkbenchNavigation';
import { EditorialWorkspace } from '../workbench/EditorialWorkspace';
import { MeasurementTask } from '../workbench/MeasurementTask';
import type { Transcriptions } from '../workbench/transcription';
import { CoverageContext, type CoverageSession } from '../workbench/coverageSession';
import { coverageLane, updateCoverage } from '../workbench/coverageFile';
import { coeliacPath, direct, emptyFile } from '../workbench/coeliacEvidence';
import { CoverageReview } from '../workbench/CoverageReview';
import { TopicDossier } from '../workbench/TopicDossier';
import { fibromyalgiaDossier } from '../workbench/fibromyalgiaDossier';
import { ReviewContribution } from '../workbench/ReviewContribution';
import { ScopeRevisionDialog } from '../workbench/ScopeRevisionDialog';
import { RecommendationReview } from '../workbench/RecommendationReview';
import { startReappraisal, reappraisalStatus, type Reappraisal } from '../workbench/reappraisal';
import { scopeStatus, startScope, type ScopeFile } from '../workbench/scopeRevision';
import {
  contributionStatus,
  startContribution,
  type ContributionFile,
} from '../workbench/contributionReview';
import { RetractionDialog } from '../workbench/RetractionDialog';
import { unreadRevisions, type RetractionCase } from '../workbench/dependencies';
import { GraphHandoff } from '../workbench/GraphHandoff';
import { EditorialCardDialog } from '../workbench/EditorialCardDialog';
import { PublicationDialog, PublishedReading } from '../workbench/PublicationDialog';
import { readingFile } from '../workbench/publication';
import {
  followedCards,
  followState,
  setFollowing,
  markRead,
  type Follow,
  type InboxFilter,
} from '../workbench/cardFollowing';
import {
  notificationExample,
  subscriptionWeek,
  type NotificationExample,
} from '../workbench/notificationExample';
import {
  immediate,
  applyPreferences,
  deliveryPlan,
  type Preferences,
} from '../workbench/subscriptions';
import { SampleBulletin } from '../workbench/SampleBulletin';
import { FollowControl } from '../workbench/FollowedCards';
import { NoticeDecision } from '../workbench/ReaderNotice';
import { noticeExample } from '../workbench/acupunctureNotice';
import { canReceiveJin, receiveJin } from '../workbench/acupunctureUpdate';
import { startCard } from '../workbench/editorialCard';
import {
  graphLocked,
  requestedChange,
  resumeGraph,
  type GraphFile,
} from '../workbench/graphSubmission';
import { acupunctureExample, hasAcupunctureExample } from '../workbench/acupunctureCase';
import { startDraft, type ManualDraft } from '../workbench/manual';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { QuestionHome } from '../workbench/QuestionHome';
import type { HomeAction } from '../workbench/QuestionActions';
import { OutcomePicker } from '../workbench/OutcomePicker';
import { questionSearch } from '../workbench/questionSearch';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  Alert,
  ListItemButton,
  ListItemText,
  IconButton,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Tune from '@mui/icons-material/TuneRounded';
import Bookmark from '@mui/icons-material/BookmarkBorderRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import Route from '@mui/icons-material/RouteOutlined';
import Hub from '@mui/icons-material/HubOutlined';
import Tree from '@mui/icons-material/AccountTreeOutlined';
import { PageHeader, SectionCard, EmptyState, LoadingState, ErrorState } from '../components/ui';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { mockWorkbench } from '../workbench/fixtures';
import { readViews, type SavedView as Saved } from '../workbench/savedViews';
import {
  readingState,
  switchReading,
  type Question,
  type ReadingMode,
  changeMembership,
  initialSelection,
  readings,
  type EvidenceScope,
  type Selection,
  type Revision,
  type Corpus,
  type WorkbenchProvider,
} from '../workbench/model';
import { useCopy } from '../workbench/useCopy';
import { Reading } from '../workbench/Reading';
import { PublishedResults } from '../workbench/PublishedResults';
import { ClinicalBrief } from '../workbench/ClinicalBrief';
import { SourceBanner } from '../workbench/Provenance';
import { publications, sourceLabel } from '../workbench/evidence';
import { Graphs } from '../workbench/Graphs';
import { normalizeReportFocus, selectFinding } from '../workbench/reportSets';
import { Policies, Audit, PolicyList } from '../workbench/Audit';
import { Review } from '../workbench/Review';
import { QuestionReview } from '../workbench/QuestionReview';
import { ReviewContext } from '../workbench/DraftComparison';
import { ExportDialog } from '../workbench/Export';

const icons = { card: <Article />, path: <Route />, hyper: <Hub />, consensus: <Tree /> };
interface HomeNavigation {
  lookup?: string;
  openLookup: (id: string, replace?: boolean) => void;
  visible: boolean;
  enter: () => void;
  back: () => void;
}

// Keep the workspace mounted across browser Back. A fresh session always starts at home.
export function WorkbenchHomeView() {
  const { state, key } = useLocation();
  const navigate = useNavigate();
  // A reload starts at Home even if the current history entry was a workspace.
  // Only entries opened from this Home belong to the mounted session.
  const [homeKey] = useState(key);
  const visible = state?.fromKnowledgeHome !== homeKey;
  // Home and the workspace share the same URL. Restore the page header even
  // after resuming a task scrolled down to its next unchecked item.
  useLayoutEffect(() => {
    document.scrollingElement?.scrollTo?.(0, 0);
  }, [visible]);
  return (
    <WorkbenchView
      home={{
        visible,
        lookup: state?.lookupHome === homeKey ? state.lookup : undefined,
        openLookup: (lookup, replace = false) =>
          navigate('/', { replace, state: { lookupHome: homeKey, lookup } }),
        // A handoff leaves the lookup dialog. Back from the workshop should
        // land on the underlying results, without reopening the old article.
        enter: () =>
          navigate('/', {
            replace: state?.lookupHome === homeKey,
            state: { fromKnowledgeHome: homeKey },
          }),
        back: () => navigate(-1),
      }}
    />
  );
}

export function WorkbenchView({
  provider = mockWorkbench,
  home,
}: {
  provider?: WorkbenchProvider;
  home?: HomeNavigation;
}) {
  const { t } = useCopy();
  const { data, loading, error, reload } = useAsyncResource({
    load: provider.load,
    deps: [provider],
    onError: () => t('loadError'),
  });
  if (loading) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? t('loadError')} onRetry={reload} />;
  if (!data.questions.length) return <EmptyState title={t('emptyCorpus')} />;
  return <Workspace corpus={data} home={home} />;
}

function Workspace({ corpus, home }: { corpus: Corpus; home?: HomeNavigation }) {
  const copy = useCopy();
  const [query, setQuery] = useState('');
  const { t, lang } = copy;
  const [demo, setDemo] = useState<NotificationExample>();
  const sample = demo?.language === lang ? demo : undefined;
  const subscriptions = useState<Follow[]>([]);
  const simulated = useState<Follow[]>([]);
  const [follows, setFollows] = sample ? simulated : subscriptions;
  const [inboxFilter, showInbox] = useState<InboxFilter>();
  const [schedules, setSchedules] = useState<Partial<Record<typeof lang, Preferences>>>({});
  const preferences = schedules[lang] ?? immediate;
  const [digest, setDigest] = useState<{ language: typeof lang; at: number }>();
  const issue = digest?.language === lang ? digest.at : undefined;
  const [retractions, setRetractions] = useState<Partial<Record<typeof lang, RetractionCase>>>({});
  const [exercise, setExercise] = useState<'review' | 'reading'>();
  const [books, setBooks] = useState<Partial<Record<typeof lang, VersionBook>>>({});
  const [versionsOpen, openVersions] = useState(false);
  const [contributions, setContributions] = useState<
    Partial<Record<typeof lang, ContributionFile>>
  >({});
  const [contributionOpen, showContribution] = useState(false);
  const contribution = contributions[lang];
  const saveContribution = (value: ContributionFile) =>
    setContributions((previous) => ({ ...previous, [value.lang]: value }));
  const progress = contribution && contributionStatus(contribution);
  const activeContribution = !!progress && progress.step !== 'approved';
  const [scopeFiles, setScopeFiles] = useState<Partial<Record<typeof lang, ScopeFile>>>({});
  const [openExercise, showExercise] = useState<
    'scope' | 'reappraisal' | 'coordination' | 'coverage'
  >();
  const [gapFile, setGapFile] = useState(emptyFile);
  const gapLane = coverageLane(gapFile.stage);
  const [reappraisals, setReappraisals] = useState<Partial<Record<typeof lang, Reappraisal>>>({});
  const reassessment = reappraisals[lang];
  const decision = reassessment && reappraisalStatus(reassessment);
  const saveReappraisal = (value: Reappraisal) =>
    setReappraisals((previous) => ({ ...previous, [value.lang]: value }));
  const closeExercise = () => showExercise(undefined);
  const switchQueue = (next: Lane) => {
    closeExercise();
    setLane(next);
  };
  const scopeFile = scopeFiles[lang];
  const scopeProgress = scopeFile && scopeStatus(scopeFile);
  const saveScope = (value: ScopeFile) =>
    setScopeFiles((previous) => ({ ...previous, [value.lang]: value }));
  const book = books[lang];
  const saveBook = (value: VersionBook) => setBooks((prev) => ({ ...prev, [value.lang]: value }));
  const versions = hasAcupunctureExample(corpus)
    ? () => {
        if (!book) saveBook(startVersions(corpus, copy));
        openVersions(true);
      }
    : undefined;
  const versionDialog = versionsOpen && book && (
    <VersionDialog book={book} update={saveBook} close={() => openVersions(false)} />
  );
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [analysisScope, setAnalysisScope] = useState<EvidenceScope>('allEvidence');
  const [selection, set] = useState(() => initialSelection(corpus.questions[0]));
  const [history, push] = useState<Selection[]>([]);
  const [lane, setLane] = useState<Lane>('contribute');
  const [transcriptions, setTranscriptions] = useState<Transcriptions>({});
  const [files, setFiles] = useState<ReviewFile[]>([]);
  const [checklistKey, setChecklistKey] = useState<string>();
  const checklists = files.filter((file) => file.checked.length);
  const comparisons = files.filter((file) => file.started);
  const [resumeId, setResumeId] = useState<string>();
  const views = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const [studio, setStudio] = useState(false);
  const [review, toggleReview] = useState(false);
  const [inspectId, inspect] = useState('');
  // A local exercise can start on a blank page without rendering a prepared answer.
  const [blankStart] = useState(
    () => !home && new URLSearchParams(window.location.search).get('compose') === 'manual',
  );
  const [panel, show] = useState<
    | 'search'
    | 'saved'
    | 'filters'
    | 'export'
    | 'manual'
    | 'submit'
    | 'submitted'
    | 'editorial'
    | 'publication'
    | 'notice'
    | null
  >(blankStart ? 'manual' : null);
  const [graphs, setGraphs] = useState<GraphFile[]>(() =>
    blankStart ? [{ id: 1, draft: startDraft(), rounds: [] }] : [],
  );
  const nextId = useRef(blankStart ? 2 : 1);
  const [activeId, setActiveId] = useState(1);
  const activeGraph = graphs.find((file) => file.id === activeId);
  const submitted = graphs.filter((file) => file.rounds.length > 0);
  function saveGraph(file: GraphFile) {
    setGraphs((previous) => previous.map((item) => (item.id === file.id ? file : item)));
  }
  const q = corpus.questions.find((item) => item.key === selection.key)!;
  const reading = readingFile(graphs, q.key, lang);
  const practitioner = selection.reading === 'card';
  const bulletin = !reading ? sample?.bulletins.find((b) => b.key === q.key) : undefined;
  const release = reassessment?.release ?? sample?.release;
  const publishedReplay = release && !readingFile(graphs, release.key, lang) ? release : undefined;
  const revised = publishedReplay?.key === q.key ? publishedReplay : undefined;
  // Graph publications open automatically after a reviewer decision. Only
  // acknowledge those on explicit reader navigation, never on this preview.
  const readingCard = practitioner && !studio && !review && !home?.visible;
  const readingReplay = readingCard && !!(revised || bulletin);
  useEffect(() => {
    if (!readingReplay) return;
    setFollows((previous) => {
      const item = followedCards(
        previous,
        corpus.questions,
        graphs,
        lang,
        publishedReplay,
        sample?.bulletins,
      ).find((card) => card.question.key === q.key);
      return item?.unread ? markRead(previous, item) : previous;
    });
  }, [readingReplay, corpus.questions, graphs, lang, publishedReplay, sample, q.key, setFollows]);
  const active: Destination = studio ? 'studio' : practitioner ? 'practitioner' : 'researcher';
  const evidenceScope =
    (practitioner && !studio) || (studio && q.series) ? 'allEvidence' : analysisScope;
  const showFilters =
    review || active === 'researcher' || (studio && evidenceScope !== 'allEvidence');
  const state = readingState(q, evidenceScope);
  const partial = state === 'partial';
  const canRead = state === 'ready';
  const compact = !!q.series || !!q.background || q.comparison === 'byReview';
  const narrow = phone && compact && !review;
  const preview = practitioner && q.brief;
  const fresh = reviewFile(corpus, q, evidenceScope);
  const current = files.find((file) => file.key === fresh.key) ?? fresh;
  const { key: reviewKey, revealed, events } = current;
  const reviewingQuestion = review && !!q.draftReview;
  const exportEvents = panel === 'export' && revealed ? events : [];
  const coordinated = book?.reassessment ? reassessmentState(book) : undefined;
  const received = !!book?.revision && !coordinated && !versionState(book).active;
  const counts = {
    contribute:
      graphs.filter((file) => file.draft.question.trim()).length +
      Number(scopeProgress?.lane === 'contribute') +
      Number(decision?.lane === 'contribute') +
      Number(coordinated?.lane === 'contribute') +
      Number(gapLane === 'contribute'),
    review:
      submitted.length +
      comparisons.length +
      Number(received) +
      Number(coordinated?.lane === 'review') +
      Number(activeContribution) +
      Number(scopeProgress?.lane === 'review') +
      Number(decision?.lane === 'review') +
      Number(gapLane === 'review'),
  };
  function updateFile(file: ReviewFile, changes: Partial<ReviewFile>) {
    setFiles((previous) => {
      const updated = { ...(previous.find((f) => f.key === file.key) ?? file), ...changes };
      const rest = previous.filter((f) => f.key !== file.key);
      return updated.started || updated.checked.length ? [updated, ...rest] : rest;
    });
  }
  function scopeChecklist(file: ReviewFile) {
    if (file.question.key !== selection.key || file.scope !== analysisScope) {
      set(initialSelection(file.question));
      setAnalysisScope(file.scope);
      push([]);
    }
  }
  function openChecklist(file?: ReviewFile) {
    if (file) scopeChecklist(file);
    setChecklistKey(file?.key);
  }
  function openReview(file: ReviewFile, id?: string) {
    scopeChecklist(file);
    updateFile(file, { started: true, ...(id && { cursor: id }) });
    setResumeId(id);
    setLane('review');
    setReview(true);
  }
  const comparable =
    !!q.draftReview || corpus.pairs.some((pair) => q.assertions.some((a) => a.id === pair.id));
  function write(start: 'current' | 'blank' | number | ManualDraft) {
    if (typeof start === 'number') {
      const file = graphs.find((item) => item.id === start)!;
      saveGraph({ ...file, draft: resumeGraph(file) });
      setActiveId(file.id);
    } else {
      const draft =
        typeof start === 'object'
          ? start
          : { ...startDraft(), question: start === 'current' ? t(q.title) : '' };
      const id = nextId.current++;
      const target =
        start === 'current' ? { key: q.key, question: t(q.title), language: lang } : undefined;
      setGraphs((prev) => [...prev, { id, draft, rounds: [], target }]);
      setActiveId(id);
    }
    show('manual');
  }
  function navigate(destination: Destination) {
    setChecklistKey(undefined);
    toggleReview(false);
    setStudio(destination === 'studio');
    if (destination !== 'studio') changeMode(destination);
    focusQuestion();
  }
  function setReview(open: boolean) {
    setStudio(open);
    toggleReview(open);
    focusQuestion();
  }
  function focusQuestion() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: 'start' });
    });
  }
  const close = () => show(null);
  function go(next: Selection) {
    toggleReview(false);
    push((prev) => [...prev, selection].slice(-30));
    set(next);
    close();
  }
  const change = (updates: Partial<Selection>, remember = false) => {
    const updated = { ...selection, ...updates };
    const next = q.reviewMap ? normalizeReportFocus(q.reviewMap, updated) : updated;
    if (remember) go(next);
    else set(next);
    if (updates.reading && remember) {
      requestAnimationFrame(() => {
        const active = views.current?.querySelector<HTMLElement>('[aria-selected="true"]');
        active?.focus({ preventScroll: true });
        views.current?.scrollIntoView?.({ block: 'start' });
      });
    }
  };
  const choose = (scope: EvidenceScope) => {
    if (scope === analysisScope) return;
    setAnalysisScope(scope);
    if (review) {
      setResumeId(undefined);
      updateFile(reviewFile(corpus, q, scope), { started: true });
    }
    push([]);
    inspect('');
    if (!q.series) set({ ...initialSelection(q), reading: selection.reading });
  };
  function goBack() {
    set(history[history.length - 1]);
    push(history.slice(0, -1));
    focusQuestion();
  }
  const changeMode = (mode: ReadingMode) => set(switchReading(selection, mode));
  const props = { q, evidenceScope, selection, change, inspect };
  const reviewProps = {
    evidenceScope,
    events,
    inspect,
    revealed,
    append: (event: Revision) => updateFile(current, { events: [...events, event] }),
    reveal: () => updateFile(current, { revealed: true }),
  };
  const exerciseDialog = exercise && (
    <RetractionDialog
      key={lang}
      state={retractions[lang]}
      readingOnly={exercise === 'reading'}
      close={() => setExercise(undefined)}
      save={(state) => setRetractions((prev) => ({ ...prev, [lang]: state }))}
    />
  );
  const incomingQuestion =
    versions && (coordinated?.lane || !book?.revision)
      ? corpus.questions.find((item) => item.key === 'acupuncture')
      : undefined;
  const incoming = incomingQuestion
    ? {
        question: incomingQuestion,
        source: jin2026.source,
        description: !coordinated
          ? 'rpStart'
          : coordinated.ready
            ? 'rpFinished'
            : coordinated.stage === 'deferred'
              ? 'rpResume'
              : coordinated.next
                ? lane === 'review'
                  ? coordinated.next === 'methods'
                    ? 'rpReview'
                    : 'rpReviewStarted'
                  : 'rpFollow'
                : 'rpDraft',
        lane: coordinated?.lane,
        open: () => {
          if (!coordinated)
            saveBook(
              beginReassessment(
                book ?? startVersions(corpus, copy),
                copy,
                new Date().toISOString(),
              ),
            );
          showExercise('coordination');
        },
      }
    : undefined;
  const coverage: CoverageSession = {
    file: gapFile,
    send: (action) => setGapFile((previous) => updateCoverage(previous, action, direct)),
    open: () => showExercise('coverage'),
    queue: () => {
      if (gapLane) {
        switchQueue(gapLane);
        navigate('studio');
      }
    },
  };
  if (home?.visible) {
    const followed = followedCards(
      follows,
      corpus.questions,
      graphs,
      lang,
      publishedReplay,
      sample?.bulletins,
    );
    const enterFromHome = (question: Question, destination: HomeAction, focus?: string) => {
      setChecklistKey(undefined);
      if (destination === 'practitioner' && readingFile(graphs, question.key, lang)) {
        const item = followed.find((card) => card.question.key === question.key);
        if (item?.unread) setFollows((previous) => markRead(previous, item));
      }
      const base = question.key === q.key ? selection : initialSelection(question);
      let next = base;
      if (focus) {
        next = question.reviewMap
          ? normalizeReportFocus(question.reviewMap, {
              ...base,
              ...selectFinding(question, base, focus),
              resultOpen: true,
            })
          : { ...base, focus, node: question.series ? undefined : base.node };
      }
      const workspace = destination === 'contribute' || destination === 'review';
      if (workspace) setLane(destination);
      set(workspace ? next : switchReading(next, destination));
      setStudio(workspace);
      toggleReview(false);
      push([]);
      close();
      closeExercise();
      inspect('');
      openVersions(false);
      home.enter();
      focusQuestion();
    };
    const showExample = (next?: NotificationExample) => {
      setDemo(next);
      simulated[1](next?.follows ?? []);
      showInbox(next && next.time === undefined ? 'all' : undefined);
      setDigest(undefined);
      document.scrollingElement?.scrollTo?.(0, 0);
    };
    const toggleSimulation = () => {
      const next = sample ? undefined : notificationExample(corpus, copy, Date.now());
      showExample(next);
    };
    return (
      <CoverageContext.Provider
        value={{
          ...coverage,
          queue: () => {
            if (gapLane) enterFromHome(q, gapLane);
          },
        }}
      >
        {exerciseDialog}
        <QuestionHome
          transcriptions={transcriptions}
          lookup={home.lookup}
          openLookup={home.openLookup}
          closeLookup={home.back}
          revisedKey={publishedReplay?.key}
          readExercise={retractions[lang] ? () => setExercise('reading') : undefined}
          exerciseUpdates={unreadRevisions(retractions[lang]).length}
          followed={followed}
          subscriptions={
            sample && sample.time === undefined
              ? undefined
              : {
                  preferences,
                  direct: follows.filter((item) => item.language === lang && !item.topicOnly),
                  save: (value) => {
                    const delivered =
                      value.weekday !== preferences.weekday
                        ? deliveryPlan(
                            followed,
                            preferences.weekday,
                            Date.now(),
                            preferences.changedAt,
                          ).inbox
                        : [];
                    const changedAt =
                      value.weekday !== preferences.weekday ? Date.now() : preferences.changedAt;
                    setSchedules((previous) => ({ ...previous, [lang]: { ...value, changedAt } }));
                    setFollows((previous) =>
                      applyPreferences(
                        previous,
                        corpus.questions,
                        lang,
                        value,
                        graphs,
                        publishedReplay,
                        delivered,
                      ),
                    );
                    setDigest(undefined);
                  },
                  simulate:
                    versions &&
                    follows.some(
                      (item) =>
                        item.language === lang &&
                        ['exercise', 'screening', 'acupuncture'].includes(item.key),
                    )
                      ? () => showExample(subscriptionWeek(corpus, copy, follows, Date.now()))
                      : undefined,
                  time: sample?.time,
                  advance: (at) =>
                    setDemo((previous) => (previous ? { ...previous, time: at } : previous)),
                  issue,
                  select: (at) => setDigest(at === undefined ? undefined : { language: lang, at }),
                }
          }
          inbox={{ filter: inboxFilter, show: showInbox }}
          bulletins={sample?.bulletins}
          toggleSimulation={
            versions &&
            ['referral', 'screening'].every((key) =>
              corpus.questions.some((item) => item.key === key),
            )
              ? toggleSimulation
              : undefined
          }
          mark={(card) => setFollows((previous) => markRead(previous, card))}
          graphs={graphs}
          corpus={corpus}
          query={query}
          setQuery={setQuery}
          counts={counts}
          openQueue={(nextLane) => enterFromHome(q, nextLane)}
          checklists={checklists}
          resumeChecklist={(file) => {
            enterFromHome(file.question, 'review');
            openChecklist(file);
          }}
          enter={enterFromHome}
          incoming={
            incoming && {
              source: incoming.source,
              description: incoming.description,
              open: () => {
                enterFromHome(incoming.question, 'contribute');
                incoming.open();
              },
            }
          }
          submission={
            book && coordinated?.lane === 'review'
              ? {
                  ready: coordinated.ready,
                  track: () => {
                    enterFromHome(book.study.q, 'contribute');
                    showExercise('coordination');
                  },
                }
              : undefined
          }
        />
      </CoverageContext.Provider>
    );
  }
  function readPublication(file: GraphFile) {
    const destination = corpus.questions.find((item) => item.key === file.target?.key);
    if (!destination || file.target?.language !== lang)
      throw new Error('Missing publication destination');
    set(switchReading(initialSelection(destination), 'practitioner'));
    push([]);
    inspect('');
    toggleReview(false);
    setStudio(false);
    close();
    focusQuestion();
  }
  if (panel === 'notice') {
    if (!activeGraph || lane !== 'review') throw new Error('Missing notice review');
    return (
      <NoticeDecision
        file={activeGraph}
        files={graphs}
        close={close}
        save={(file) => {
          saveGraph(file);
          readPublication(file);
        }}
      />
    );
  }
  if (panel === 'publication') {
    if (!activeGraph) throw new Error('Missing publication dossier');
    return (
      <PublicationDialog
        file={activeGraph}
        files={graphs}
        reviewer={lane === 'review'}
        close={() => {
          close();
          focusQuestion();
        }}
        publish={(file) => {
          saveGraph(file);
          readPublication(file);
        }}
        submit={(file) => {
          saveGraph(file);
          close();
          focusQuestion();
        }}
      />
    );
  }
  if (panel === 'editorial') {
    if (!activeGraph) throw new Error('Missing editorial dossier');
    return (
      <EditorialCardDialog
        file={activeGraph}
        reviewer={lane === 'review'}
        update={saveGraph}
        close={() => {
          close();
          focusQuestion();
        }}
      />
    );
  }
  if (panel === 'submit' || panel === 'submitted') {
    if (!activeGraph) throw new Error('Missing graph dossier');
    const sending = panel === 'submit';
    return (
      <GraphHandoff
        file={activeGraph}
        sending={sending}
        reviewer={lane === 'review'}
        update={saveGraph}
        close={() => {
          show(sending ? 'manual' : null);
          focusQuestion();
        }}
        commit={(file) => {
          saveGraph(file);
          if (sending) setLane('contribute');
          navigate('studio');
          close();
        }}
      />
    );
  }
  if (panel === 'manual') {
    if (!activeGraph || graphLocked(activeGraph)) throw new Error('Graph unavailable for editing');
    return (
      <>
        <ManualWorkspace
          versions={versions}
          draft={activeGraph.draft}
          correction={requestedChange(activeGraph)}
          submit={() => show('submit')}
          corpus={corpus}
          sources={corpus.manualPassages ?? []}
          update={(draft) => saveGraph({ ...activeGraph, draft })}
          close={() => {
            if (!activeGraph.draft.question.trim())
              setGraphs((previous) => previous.filter((file) => file.id !== activeId));
            close();
            focusQuestion();
          }}
        />
        {versionDialog}
      </>
    );
  }
  const page = (
    <Box
      sx={{
        overflowWrap: 'anywhere',
        pb: { xs: 'calc(80px + env(safe-area-inset-bottom))', lg: 0 },
      }}
    >
      {exerciseDialog}
      <WorkbenchNavigation
        measurements={!!q.series}
        active={active}
        select={navigate}
        search={() => show('search')}
        home={home?.back}
        returnToInbox={!!inboxFilter && follows.some((item) => item.language === lang)}
        returnToSummary={issue !== undefined}
      />
      <Box ref={heading} tabIndex={-1} sx={{ scrollMarginTop: 96, outline: 'none' }}>
        <PageHeader
          longTitle
          overline={
            <Stack
              direction="row"
              gap={1.25}
              alignItems="center"
              useFlexGap
              flexWrap="wrap"
              sx={{
                '& .MuiTypography-root': { fontSize: { xs: 13, sm: 14 } },
                '@media(max-width:359px)': { '& .MuiTypography-root': { fontSize: 12 }, gap: 0.5 },
              }}
            >
              {!review && history.length > 0 && (
                <Tooltip title={t('back')}>
                  <IconButton
                    aria-label={t('back')}
                    onClick={goBack}
                    sx={{ width: 44, height: 44, ml: -1.25, color: 'text.primary' }}
                  >
                    <ArrowBack fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {review ? (
                <Button
                  size="small"
                  startIcon={<ArrowBack />}
                  onClick={() => navigate('studio')}
                  sx={{ minHeight: 44 }}
                >
                  {t('queueBack')}
                </Button>
              ) : (
                !studio && (
                  <Typography variant="body2" color="primary" fontWeight={700}>
                    {t(q.series ? 'pair_short_' + active : active)}
                  </Typography>
                )
              )}
              <Typography variant="body2" color="warning.main" fontWeight={700}>
                {t(q.series ? 'demoMeasurement' : 'sim')}
              </Typography>
              {home && !review && active === 'practitioner' && (
                <FollowControl
                  question={q}
                  subscription={followState(follows, q, lang)}
                  toggle={(enabled) => {
                    if (
                      !enabled &&
                      !followState(follows, q, lang)?.topics?.length &&
                      !follows.some((item) => item.language === lang && item.key !== q.key)
                    )
                      showInbox(undefined);
                    if (!enabled && !followState(follows, q, lang)?.topics?.length)
                      setDigest(undefined);
                    setFollows((previous) =>
                      setFollowing(previous, q, lang, reading, enabled, revised, bulletin),
                    );
                  }}
                />
              )}
            </Stack>
          }
          title={review ? t('reviewTab') : studio ? t('short_studio') : t(q.title)}
          subtitle={
            reviewingQuestion ? (
              <ReviewContext q={q} />
            ) : review ? (
              t('reviewScope')
            ) : !studio && !compact ? (
              t(q.scope)
            ) : undefined
          }
          actions={
            showFilters ? (
              <>
                {review && (
                  <Button size="small" startIcon={<ArrowBack />} onClick={() => setReview(false)}>
                    {t('explore')}
                  </Button>
                )}
                <Button
                  variant={evidenceScope === 'allEvidence' ? 'outlined' : 'contained'}
                  sx={{ minHeight: 44 }}
                  size="small"
                  startIcon={<Tune />}
                  aria-label={t('filters')}
                  onClick={() => show('filters')}
                >
                  {t('filters')}
                  {evidenceScope === 'approvedOnly' && ' · 1'}
                </Button>
                {!studio && (
                  <Button
                    size="small"
                    sx={{ minHeight: 44 }}
                    startIcon={<Bookmark />}
                    onClick={() => show('saved')}
                  >
                    {t('saved')}
                  </Button>
                )}
              </>
            ) : undefined
          }
        />
      </Box>
      {readingCard && bulletin?.kind === 'published' && (
        <SampleBulletin bulletin={bulletin} question={q} />
      )}
      {review && q.draftReview ? (
        <QuestionReview
          key={reviewKey}
          {...reviewProps}
          q={q}
          review={q.draftReview}
          resumeId={resumeId}
          bookmark={(cursor) => updateFile(current, { cursor })}
          isolated={!!selection.isolateOutcome}
          filters={() => show('filters')}
        />
      ) : review ? (
        <Review key={reviewKey} corpus={corpus} {...reviewProps} />
      ) : studio ? (
        <EditorialWorkspace
          inspectEvidence={inspect}
          measurementTask={
            q.series ? (
              <MeasurementTask
                {...props}
                lane={lane}
                files={transcriptions}
                setFiles={setTranscriptions}
              />
            ) : undefined
          }
          incoming={incoming?.lane || incoming?.question.key === q.key ? incoming : undefined}
          exercises={[
            ...(reassessment || (q.key === 'acupuncture' && versions)
              ? [
                  {
                    title: 'raEntry',
                    description: decision ? 'raStage_' + decision.stage : 'raIntro',
                    lane: decision?.lane,
                    open: () => {
                      if (!reassessment)
                        saveReappraisal(startReappraisal(corpus, copy, new Date().toISOString()));
                      showExercise('reappraisal');
                    },
                  },
                ]
              : []),
            ...(scopeFile || (q.key === 'acupuncture' && versions)
              ? [
                  {
                    title: 'srEntry',
                    description: scopeProgress ? 'srStage_' + scopeProgress.stage : 'srIntro',
                    lane: scopeProgress?.lane,
                    open: () => {
                      if (!scopeFile) saveScope(startScope(corpus, copy, new Date().toISOString()));
                      showExercise('scope');
                    },
                  },
                ]
              : []),
          ]}
          contribution={
            contribution ||
            (q.key === 'acupuncture' && q.reviewMap?.overlapRoster?.review && versions)
              ? {
                  step: progress?.step,
                  holdReason: progress?.holdReason,
                  open: () => {
                    if (!contribution)
                      saveContribution(startContribution(corpus, copy, new Date().toISOString()));
                    showContribution(true);
                  },
                }
              : undefined
          }
          retraction={q.key === 'acupuncture' ? () => setExercise('review') : undefined}
          lane={lane}
          setLane={setLane}
          counts={counts}
          graphs={graphs}
          submitted={submitted}
          readPublication={readPublication}
          manageNotice={(file) => {
            setActiveId(file.id);
            show('notice');
          }}
          noticeExample={
            q.key === 'acupuncture' && !reading
              ? () => {
                  const file = noticeExample(
                    graphs,
                    nextId.current++,
                    t(q.title),
                    copy,
                    new Date().toISOString(),
                  );
                  setGraphs((prev) => [...prev, file]);
                  setActiveId(file.id);
                  show('notice');
                }
              : undefined
          }
          publication={(file) => {
            if (lane === 'contribute' && canReceiveJin(file))
              saveGraph(receiveJin(file, new Date().toISOString()));
            setActiveId(file.id);
            show('publication');
          }}
          openCard={(file) => {
            if (lane === 'contribute') saveGraph(startCard(file, lang));
            setActiveId(file.id);
            show('editorial');
          }}
          inspectGraph={(id) => {
            setActiveId(id);
            show('submitted');
          }}
          write={write}
          current={current}
          comparisons={comparisons}
          checklists={checklists}
          resume={openReview}
          checklistKey={checklistKey}
          openChecklist={openChecklist}
          compare={comparable ? () => openReview(current) : undefined}
          check={(file, label) =>
            updateFile(file, { checked: changeMembership(file.checked, label) })
          }
          canCheck={!!q.brief && canRead}
          example={
            !q.series && versions ? () => write(acupunctureExample(corpus, lang)) : undefined
          }
          versions={q.series || coordinated?.lane ? undefined : versions}
          received={received}
        />
      ) : practitioner && reading ? (
        <PublishedReading file={reading} key={reading.id} />
      ) : practitioner && bulletin?.kind === 'suspended' ? (
        <SampleBulletin bulletin={bulletin} question={q} />
      ) : practitioner && q.calculation && canRead ? (
        <SectionCard title={t('conflictBrief')}>
          <Typography>{t('conflictBriefBody')}</Typography>
        </SectionCard>
      ) : preview && canRead ? (
        <ClinicalBrief
          q={q}
          brief={preview}
          release={revised}
          inspect={inspect}
          analyse={() => {
            changeMode('researcher');
            focusQuestion();
          }}
          navigate={(key) => {
            go(initialSelection(corpus.questions.find((item) => item.key === key)!));
            focusQuestion();
          }}
        />
      ) : (
        <>
          {canRead &&
            !q.background &&
            !(practitioner && q.interpretation) &&
            !q.series &&
            !(
              q.comparison === 'byReview' &&
              (selection.reading === 'path' || selection.reading === 'hyper' || !!q.reviewMap)
            ) && <SourceBanner key={q.key} q={q} />}
          {!practitioner && (
            <Tabs
              ref={views}
              aria-label={t('views')}
              value={selection.reading}
              onChange={(_, reading) => {
                change({ reading });
                if (
                  narrow &&
                  (reading === 'hyper' || ((q.reviewMap || q.series) && reading === 'consensus'))
                ) {
                  views.current?.scrollIntoView?.({ block: 'start' });
                }
              }}
              variant="standard"
              sx={{
                mb: narrow ? 1.5 : 2,
                scrollMarginTop: narrow && (q.reviewMap || q.series) ? 76 : 96,
                borderBottom: 1,
                borderColor: 'divider',
                '& .MuiTab-root': {
                  minHeight: 50,
                  minWidth: 0,
                  px: { xs: 0.6, sm: 2.5 },
                  fontSize: { xs: 'clamp(11px,3.55vw,14px)', sm: 15 },
                  flexGrow: { xs: 1, sm: 0 },
                },
              }}
            >
              {readings
                .filter((k) => k !== 'card')
                .map((k) => (
                  <Tab
                    key={k}
                    value={k}
                    label={t(
                      q.synthetic && k === 'path'
                        ? 'evidence'
                        : (q.comparison || q.series) && k === 'path'
                          ? 'compareData'
                          : (q.comparison || q.series) && k === 'consensus'
                            ? 'researchGraph'
                            : k,
                    )}
                    icon={phone ? undefined : icons[k]}
                    iconPosition="start"
                    id={'reading-' + k}
                    aria-controls="reading-panel"
                  />
                ))}
            </Tabs>
          )}
          <Box
            role={practitioner ? 'region' : 'tabpanel'}
            aria-label={practitioner ? t('card') : undefined}
            id="reading-panel"
            aria-labelledby={practitioner ? undefined : 'reading-' + selection.reading}
          >
            {canRead && !practitioner && q.reviewMap && <OutcomePicker {...props} />}
            {!canRead ? (
              <SectionCard>
                <EmptyState
                  title={t(partial ? 'partialResults' : 'empty')}
                  description={t(
                    q.series ? 'independentCheck' : partial ? 'partialDisplay' : 'emptyHint',
                  )}
                  action={
                    !practitioner && (
                      <Button variant="outlined" onClick={() => show('filters')}>
                        {t('showPolicy')}
                      </Button>
                    )
                  }
                />
                {!practitioner && <PolicyList q={q} evidenceScope={evidenceScope} />}
              </SectionCard>
            ) : selection.reading === 'hyper' || selection.reading === 'consensus' ? (
              <Graphs {...props} key={q.key} corpus={corpus} onExport={() => show('export')} />
            ) : q.series ? (
              <MeasurementView {...props} />
            ) : q.comparison ? (
              <PublishedResults {...props} />
            ) : (
              <Reading
                {...props}
                updated={corpus.updated}
                contextFirst={readingCard && bulletin?.kind === 'published'}
              />
            )}
          </Box>
        </>
      )}
      <Policies
        questions={
          review
            ? !revealed
              ? []
              : reviewingQuestion
                ? [q]
                : corpus.questions.filter((item) =>
                    corpus.pairs.some((pair) => item.assertions.some((a) => a.id === pair.id)),
                  )
            : [q]
        }
        open={panel === 'filters'}
        onClose={close}
        evidenceScope={evidenceScope}
        choose={choose}
      />
      {inspectId && (
        <Audit
          sourceOnly={review && !revealed}
          id={inspectId}
          corpus={corpus}
          evidenceScope={evidenceScope}
          events={panel === 'export' ? exportEvents : events}
          close={() => inspect('')}
          select={inspect}
        />
      )}
      {panel === 'export' && canRead && (
        <ExportDialog {...props} corpus={corpus} events={exportEvents} close={close} />
      )}
      {(panel === 'search' || panel === 'saved') && (
        <Picker
          saved={panel === 'saved'}
          scope={analysisScope}
          applyFilter={(scope) => {
            choose(scope);
            close();
            focusQuestion();
          }}
          corpus={corpus}
          selection={selection}
          go={(next) => {
            go(next);
            focusQuestion();
          }}
          close={close}
        />
      )}
      {openExercise === 'coordination' && book && coordinated && (
        <ReassessmentPlan
          book={book}
          save={saveBook}
          lane={lane}
          close={closeExercise}
          queue={switchQueue}
          versions={() => {
            closeExercise();
            openVersions(true);
          }}
        />
      )}
      {openExercise === 'scope' && scopeFile && (
        <ScopeRevisionDialog
          file={scopeFile}
          save={saveScope}
          close={closeExercise}
          queue={switchQueue}
        />
      )}
      {openExercise === 'reappraisal' && reassessment && (
        <RecommendationReview
          file={reassessment}
          graphs={graphs}
          home={
            home
              ? () => {
                  closeExercise();
                  setQuery('');
                  home.back();
                }
              : undefined
          }
          save={saveReappraisal}
          close={closeExercise}
          queue={switchQueue}
        />
      )}
      {contributionOpen && contribution && (
        <ReviewContribution
          editor={{ file: contribution, save: saveContribution }}
          close={() => showContribution(false)}
        />
      )}
      {openExercise === 'coverage' &&
        (gapFile.stage === 'applied' ? (
          <TopicDossier
            dossier={fibromyalgiaDossier}
            initialPath={coeliacPath(gapFile)}
            close={closeExercise}
          />
        ) : (
          <CoverageReview
            session={coverage}
            close={closeExercise}
            handoff={(next) => {
              switchQueue(next);
              focusQuestion();
            }}
            apply={() => {
              coverage.send({ type: 'apply', at: new Date().toISOString() });
              navigate('practitioner');
            }}
          />
        ))}
      {versionDialog}
    </Box>
  );
  return <CoverageContext.Provider value={coverage}>{page}</CoverageContext.Provider>;
}

function Picker({
  saved,
  scope,
  applyFilter,
  corpus,
  selection,
  go,
  close,
}: {
  saved: boolean;
  scope: EvidenceScope;
  applyFilter: (scope: EvidenceScope) => void;
  corpus: Corpus;
  selection: Selection;
  go: (s: Selection) => void;
  close: () => void;
}) {
  const { t } = useCopy();
  const [value, setValue] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const snapshot =
    corpus.questions.find((q) => q.key === selection.key)?.series?.snapshot ?? corpus.snapshot;
  const key = 'hyphagraph.simulated.' + snapshot;
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);
  const [{ items, unavailable }, setStored] = useState(() => {
    if (!saved) return { items: [], unavailable: 0 };
    try {
      return readViews(localStorage.getItem(key) ?? '[]', corpus, snapshot);
    } catch {
      setError(true);
      return { items: [], unavailable: 0 };
    }
  });
  function store(list: Saved[]) {
    if (unavailable) return false;
    try {
      localStorage.setItem(key, JSON.stringify(list));
      setStored({ items: list, unavailable: 0 });
      setValue('');
      searchInput.current?.focus();
      return true;
    } catch {
      setError(true);
      return false;
    }
  }
  const { term, exactId, matches } = questionSearch(corpus, value, t);
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'));
  return (
    <Dialog
      open
      fullWidth
      fullScreen={phone}
      onClose={close}
      aria-labelledby="picker-title"
      sx={phone ? { '& .MuiDialog-paper': { borderRadius: 0 } } : undefined}
    >
      <DialogTitle id="picker-title">{t(saved ? 'saved' : 'otherQuestions')}</DialogTitle>
      <DialogContent dividers>
        <Stack gap={2} pt={0.75}>
          <TextField
            autoFocus
            inputRef={searchInput}
            fullWidth
            disabled={unavailable > 0}
            label={t(saved ? 'graphName' : 'navQuery')}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setDone(false);
            }}
          />
          {saved ? (
            <>
              <Typography variant="body2">{t('localSave')}</Typography>
              <Typography variant="body2" fontWeight={700}>
                {t('filters')} · {t(scope)}
              </Typography>
              {error ? (
                <Alert severity="error">{t('storageError')}</Alert>
              ) : (
                <>
                  {unavailable > 0 && <Alert severity="warning">{t('savedReadOnly')}</Alert>}
                  <Button
                    variant="contained"
                    disabled={
                      unavailable > 0 || !value.trim() || items.some((i) => i.name === value.trim())
                    }
                    onClick={() => {
                      setDone(
                        store([
                          ...items,
                          { name: value.trim(), selection, scope, policy: corpus.policyVersion },
                        ]),
                      );
                    }}
                  >
                    {t('save')}
                  </Button>
                  {done && <Alert severity="success">{t('saveDone')}</Alert>}
                  {!items.length && !unavailable && <Typography>{t('noSaved')}</Typography>}
                  {items.map((i) => (
                    <Stack
                      key={i.name}
                      gap={0.5}
                      sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}
                    >
                      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                        {t(corpus.questions.find((q) => q.key === i.selection.key)!.title)} ·{' '}
                        {t(i.selection.reading)}
                      </Typography>
                      <Stack direction="row" alignItems="center" gap={1}>
                        <Button
                          disabled={i.policy !== undefined && i.policy !== corpus.policyVersion}
                          sx={{ flex: 1, justifyContent: 'start', overflowWrap: 'anywhere' }}
                          onClick={() => go(i.selection)}
                        >
                          {t('load')} · {i.name}
                        </Button>
                        <Button
                          disabled={unavailable > 0}
                          onClick={() => {
                            store(items.filter((v) => v !== i));
                            setDone(false);
                          }}
                        >
                          {t('remove')}
                        </Button>
                      </Stack>
                      {i.policy !== undefined && i.policy !== corpus.policyVersion ? (
                        <Alert severity="warning">{t('savedPolicyChanged')}</Alert>
                      ) : i.scope && i.scope !== scope ? (
                        <Button
                          sx={{ alignSelf: 'start', minHeight: 44 }}
                          onClick={() => applyFilter(i.scope!)}
                        >
                          {t('reuseFilter')} · {t(i.scope)}
                        </Button>
                      ) : (
                        i.scope && (
                          <Typography variant="caption" color="text.secondary">
                            {t(i.scope)}
                          </Typography>
                        )
                      )}
                    </Stack>
                  ))}
                </>
              )}
            </>
          ) : (
            <Stack divider={<Divider />}>
              {matches.map((q) => (
                <ListItemButton
                  key={q.key}
                  selected={q.key === selection.key}
                  onClick={() => {
                    if (q.key === selection.key && !exactId) {
                      close();
                      return;
                    }
                    const start = switchReading(
                      initialSelection(q),
                      selection.reading === 'card' ? 'practitioner' : 'researcher',
                    );
                    const item = q.assertions.find((a) => a.id === term.toUpperCase());
                    go(item ? { ...start, focus: item.id } : start);
                  }}
                >
                  <ListItemText
                    primary={t(q.title)}
                    slotProps={{
                      primary: { sx: { fontWeight: 700, lineHeight: 1.35, textWrap: 'balance' } },
                      secondary: { sx: { mt: 0.5, lineHeight: 1.45 } },
                    }}
                    secondary={
                      q.series
                        ? [
                            t(q.scope),
                            ...q.conditions.map((c) => t(c.name)),
                            ...(exactId ? [term.toUpperCase()] : []),
                          ].join(' · ')
                        : [
                            t(q.scope),
                            ...(q.brief?.guidance
                              ? [
                                  sourceLabel(q.brief.guidance.source, t),
                                  q.brief.guidance.reference,
                                ]
                              : publications(q).map((s) => sourceLabel(s, t))),
                            ...(exactId
                              ? [term.toUpperCase()]
                              : !q.brief
                                ? [q.assertions[0].id]
                                : []),
                          ].join(' · ')
                    }
                  />
                </ListItemButton>
              ))}
              {!matches.length && <Typography>{t('noMatch')}</Typography>}
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{t('close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
