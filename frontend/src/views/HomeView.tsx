import { useDebounce } from '../hooks/useDebounce';
import { ConsultationMatches } from '../components/research/ConsultationGuide';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Link as RouterLink,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  LinearProgress,
  ListItemButton,
  styled,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Search from '@mui/icons-material/SearchRounded';
import Clear from '@mui/icons-material/CloseRounded';
import Filter from '@mui/icons-material/FilterListRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { getSuggestions, suggestionQueryState } from '../api/search';
import { listEntityTerms } from '../api/entityTerms';
import { listEntities } from '../api/entities';
import { listSources } from '../api/sources';
import { listRelations } from '../api/relations';
import { useAuthContext } from '../auth/AuthContext';
import { siteDisplayName } from '../config/site';
import { SectionCard } from '../components/ui';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { ResearchTopic } from '../components/research/ResearchTopic';
import { Reviews } from '../components/research/Reviews';
import { ReadingModes, EditorialLinks } from '../components/research/Journeys';
import { ReadingState } from '../components/research/ReadingState';
import { PhysicianPathways } from '../components/research/PhysicianPathways';
import { physicianSelection } from '../components/research/physicianLinks';
import { DiscoveryGuide } from '../components/research/DiscoveryGuide';
import {
  clinicalListOrigin,
  discoverySelection,
  listSelection,
  searchRouteKey,
} from '../components/research/discoveryLinks';
import {
  areas,
  discoveryPath,
  needsHomeReading,
  readingDestination,
  tagged,
} from '../components/research/discovery';
import { readHomeReading } from '../components/research/homeReading';
import { clinicalPathFromOverview } from '../components/research/practiceNav';
import { physicianExplanation } from '../components/research/physicianReading';
import { studyTopics } from '../components/research/studyReading';
import { matchingStudies } from '../components/research/physicianDiscovery';
import { studySubject } from '../components/research/studySubject';
import { PhysicianNeeds } from '../components/research/PhysicianNeeds';
import { RankedList } from '../components/research/RankedList';
import { studyPriority, keys } from '../components/research/questionOrder';

const PracticeMatches = lazy(async () => ({
  default: (await import('../components/research/PracticeGuide')).PracticeMatches,
}));

// A single rule set for the whole catalogue keeps hundreds of real,
// keyboard-accessible links inexpensive to render when the filter changes.
const QuestionLinks = styled('div')(({ theme }) => ({
  '& > a': {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    paddingBlock: theme.spacing(1),
    minHeight: 48,
    textDecoration: 'none',
    color: theme.palette.primary.main,
    ...theme.typography.body2,
    '& + a': { borderTop: '1px solid ' + theme.palette.divider },
    '&:hover': { backgroundColor: theme.palette.action.hover },
    '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: 2 },
    '& > span': { flex: 1, minWidth: 0 },
    '& strong': {
      display: 'block',
      ...theme.typography.body1,
      color: theme.palette.text.primary,
      fontWeight: 700,
      '&::first-letter': { textTransform: 'uppercase' },
    },
  },
}));

export function HomeView() {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const topic = params.get('topic');
  if (params.has('review') || params.has('prepare'))
    return <Reviews id={params.get('review') ?? ''} />;
  if (needsHomeReading(params)) return <DefaultHome />;
  // Bookmarks created by switching modes on an earlier graph overview.
  if (
    !hash &&
    params.get('mode') === 'physician' &&
    (params.get('goal') === 'graph' || params.has('area'))
  ) {
    const clinicalPath = clinicalPathFromOverview(params);
    if (clinicalPath) return <Navigate replace to={clinicalPath} />;
  }
  return topic ? <ResearchTopic key={topic} topic={topic} /> : <ResearchHome />;
}

function DefaultHome() {
  const { loading, token, user } = useAuthContext();
  const { t } = useTranslation();
  const { hash, state, search } = useLocation();
  if (loading || (token && !user)) return <LinearProgress aria-label={t('common.loading')} />;
  const target = new URLSearchParams(search);
  try {
    target.set('mode', readHomeReading(user?.id));
  } catch {
    return (
      <Alert severity="warning">
        {t('settings.home_reading_load_error')}
        <Stack direction="row">
          <Button component={RouterLink} replace to={discoveryPath(true)}>
            {t('journeys.physician')}
          </Button>
          <Button component={RouterLink} replace to={discoveryPath(false)}>
            {t('journeys.research')}
          </Button>
        </Stack>
      </Alert>
    );
  }
  return <Navigate replace state={state} to={{ search: target.toString(), hash }} />;
}

function ResearchHome() {
  const { t, i18n } = useTranslation();
  const language = i18n?.language?.split('-')[0] ?? 'en';
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const clinicalOrigin = clinicalListOrigin(params, location.state);
  const submitted = params.get('q') ?? '';
  const physician = params.get('mode') === 'physician';
  const inPathway = params.has('care') || params.has('published');
  const browsing = ['area', 'goal', 'facet'].some((key) => params.has(key));
  const isFrench = language === 'fr';
  const [input, setInput] = useState(submitted);
  const term = input.trim();
  // Only an explicit submission or a selected result makes the search shareable.
  // Local matches stay immediate, remote suggestions remain debounced.
  const delayed = useDebounce(term, 300);
  const query = term === submitted || !term ? term : delayed;
  function chooseLocalResult() {
    if (!term || term === submitted) return;
    setParams(
      { ...(physician ? { mode: 'physician' } : {}), q: term, ...listSelection(params) },
      { replace: true, preventScrollReset: true, state: { clinicalRestore: location.key } },
    );
  }
  function editSearch(value: string) {
    setInput(value);
    if (!value.trim() && submitted) {
      setParams({ mode: physician ? 'physician' : 'research' }, { replace: true });
    }
  }
  const [catalogueText, setCatalogueText] = useState(() => params.get('catalog') ?? '');
  const catalogueInput = useRef<HTMLInputElement>(null);
  // Reset on navigation, but never let a filter-only router transition
  // overwrite the next keystroke in the same search.
  const searchKey = searchRouteKey(params);
  useEffect(() => setInput(submitted), [submitted, searchKey]);
  const catalogParam = params.get('catalog');
  useEffect(() => setCatalogueText(catalogParam ?? ''), [catalogParam]);
  // Consultation cards have localized text and sources of their own. Keep the
  // corpus check, but skip the six display names used only by the concept list.
  // A theme page lists its own questions: it needs only to know the graph is not empty,
  // not the most documented concepts and their display names.
  const consultation =
    !query && !inPathway && (params.get('goal') === 'consultation' || browsing);
  const entities = useAsyncResource({
    deps: [query, language, consultation],
    load: async () => {
      const state = suggestionQueryState(query);
      if (state === 'long') return { query, consultation, items: [], namesMissing: false };
      if (state === 'eligible') {
        const { suggestions } = await getSuggestions(query, ['entity'], 12);
        const distinct = new Map<string, string>();
        for (const entry of suggestions)
          if (entry.type === 'entity' && !distinct.has(entry.id))
            distinct.set(entry.id, entry.label);
        return {
          query,
          consultation,
          items: Array.from(distinct, ([id, label]) => ({
            id,
            slug: id,
            label,
            relation_count: null,
          })),
          namesMissing: false,
        };
      }
      const { items } = await listEntities({
        sort: 'relations',
        search: query || undefined,
        limit: consultation ? 1 : 6,
        offset: 0,
      });
      const names = consultation
        ? []
        : await Promise.allSettled(items.map((item) => listEntityTerms(item.id)));
      return {
        query,
        consultation,
        items: items.map((item, index) => {
          const terms = names[index];
          const label =
            terms?.status === 'fulfilled'
              ? terms.value.find((term) => term.is_display_name && term.language === language)?.term
              : null;
          return { ...item, label: label || item.slug.replace(/[-_]/g, ' ') };
        }),
        namesMissing: names.some((result) => result.status === 'rejected'),
      };
    },
  });
  const totals = useAsyncResource({
    deps: [],
    load: async () =>
      Promise.allSettled([
        listEntities({ limit: 1, offset: 0 }),
        listSources({ limit: 1, offset: 0 }),
        listRelations(1, 0),
      ]),
  });
  const emptyGraph = totals.data
    ?.slice(0, 2)
    .every((result) => result.status === 'fulfilled' && result.value.total === 0);
  const searchPath = '/search?q=' + encodeURIComponent(term);
  const ready =
    !entities.loading &&
    term === query &&
    entities.data?.query === query &&
    entities.data.consultation === consultation
      ? entities.data
      : null;
  const suggestions = ready?.items ?? [];
  const questions =
    term && !emptyGraph
      ? matchingStudies(
          term,
          suggestions.map((item) => item.id),
          physician,
        )
      : [];
  const concepts = suggestions.filter(
    (item) => !physician || !questions.some((study) => study.entity === item.id),
  );
  const catalogue =
    !term && !inPathway && !browsing && !emptyGraph && ready && suggestions.length
      ? studyTopics()
      : [];
  const catalogueOpen = params.has('catalog') && catalogue.length > 0;
  useEffect(() => {
    if (catalogueOpen && catalogueInput.current) {
      catalogueInput.current.focus({ preventScroll: true });
      catalogueInput.current.scrollIntoView?.({ block: 'center' });
    }
  }, [catalogueOpen]);
  // Theme pages open at once while the concept list they hide is still loading, and
  // close if that request fails so the error stays visible.
  const guideOpen =
    !term &&
    !inPathway &&
    !catalogueOpen &&
    !emptyGraph &&
    (browsing ? !entities.error : Boolean(ready && suggestions.length));
  const secondaryConcepts =
    guideOpen ||
    (physician && !!term && !!ready && (!!concepts.length || !!questions.length) && !emptyGraph);
  const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const relatedAreas =
    term.length >= 3 && !emptyGraph
      ? Object.entries(areas).filter(([, a]) =>
          [a.fr, a.en, a.graphLabel?.fr, a.graphLabel?.en].some(
            (label) => label && normalize(label).includes(normalize(term)),
          ),
        )
      : [];
  // Keep the catalogue query separate from q, which triggers a graph search.
  const filter = catalogueOpen && catalogue.length ? catalogueText.trim() : '';
  const matched = filter && new Set(matchingStudies(filter, [], physician).map((s) => s.entity));
  const visibleQuestions = matched ? catalogue.filter((s) => matched.has(s.entity)) : catalogue;
  function setCatalogue(value: string | null) {
    // Router transitions can lag behind successive keystrokes.
    setCatalogueText(value ?? '');
    const next = new URLSearchParams(params);
    if (value === null) {
      next.delete('catalog');
      for (const key of Object.values(keys('study'))) next.delete(key);
    } else next.set('catalog', value);
    setParams(readingDestination(next), { replace: true, preventScrollReset: true });
  }
  function questionLink(study: (typeof catalogue)[number]) {
    const lang = isFrench ? 'fr' : 'en';
    const explanation = physician && !catalogueOpen ? physicianExplanation(study.slug) : null;
    const subject =
      studySubject(study.slug, language) ??
      suggestions.find((item) => item.id === study.entity)?.label;
    const link = new URLSearchParams({
      ...(physician ? { mode: 'physician' } : {}),
      topic: study.slug,
      ...(term ? { q: term } : {}),
      ...(!term ? discoverySelection(params) : physician ? listSelection(params) : {}),
      // The leading branch of a broad concept can concern another condition.
      // Only a link labelled with a study question requests its verified graph.
      ...(!physician ? { view: 'question' } : {}),
    });
    return (
      <RouterLink
        key={study.slug}
        to={'/?' + link}
        state={!term && !catalogueOpen ? clinicalOrigin : undefined}
        onClick={chooseLocalResult}
      >
        <span>
          {explanation ? (
            <>
              {term && <span>{areas[tagged(study).area][lang]}</span>}
              <strong>{explanation.question[lang]}</strong>
            </>
          ) : physician && !catalogueOpen ? (
            <strong>{subject ?? study.question[lang]}</strong>
          ) : (
            <>
              {subject && <strong>{subject}</strong>}
              <span>{study.question[lang]}</span>
            </>
          )}
        </span>
        <Next />
      </RouterLink>
    );
  }
  function studyList(entries: typeof questions) {
    const lang = isFrench ? 'fr' : 'en';
    const search = normalize(filter || term);
    const rows = entries.map((item) => {
      const { area, goal } = tagged(item);
      const title =
        (!catalogueOpen && physicianExplanation(item.slug)?.question[lang]) ||
        studySubject(item.slug, lang) ||
        item.question[lang];
      return {
        item,
        area,
        needs: [goal],
        title,
        ...studyPriority(item.slug),
        match:
          search && [item.slug, title, item.question[lang]].some((s) => normalize(s) === search)
            ? 0
            : 1,
      };
    });
    return (
      <RankedList kind="study" lang={lang} entries={rows} term={term}>
        {(items) => <QuestionLinks>{items.map(questionLink)}</QuestionLinks>}
      </RankedList>
    );
  }
  function questionList(entries: typeof questions) {
    if (!physician) return <QuestionLinks>{entries.map(questionLink)}</QuestionLinks>;
    return (
      <Box
        component="details"
        key={[params.get('area'), params.get('goal'), params.get('facet'), term].join('/')}
        data-study-details=""
        sx={{
          py: 0.5,
          '& > summary': {
            color: 'primary.main',
            cursor: 'pointer',
            fontWeight: 600,
            minHeight: 44,
            py: 1.25,
          },
        }}
      >
        <summary>
          {isFrench ? 'Détails des études' : 'Study details'} ({entries.length})
        </summary>
        <Typography variant="body2" color="text.secondary" sx={{ pb: 1 }}>
          {isFrench
            ? 'Ces résultats portent sur des mesures précises. Ouvrez une mesure pour voir ce qui a été comparé et retrouver la publication.'
            : 'These are individual study measures. Select one to see what was compared and open the original paper.'}
        </Typography>
        {studyList(entries)}
      </Box>
    );
  }
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 1000, mx: 'auto', overflowWrap: 'anywhere' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        spacing={1}
        justifyContent="space-between"
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="h1"
            variant="h4"
            sx={{ fontSize: { xs: 26, sm: 34 }, lineHeight: 1.2, textWrap: 'balance' }}
          >
            {t(physician ? 'journeys.physicianTitle' : 'research.explore')}
          </Typography>
          {/* First visit: state the promise and lead to the page that demonstrates it. */}
          {!term && !browsing && !inPathway && !catalogueOpen && (
            <Typography data-home-promise="" color="text.secondary" sx={{ mt: 1, fontSize: { xs: 15, sm: 16 } }}>
              {isFrench
                ? 'Chaque réponse garde sa population, son comparateur et sa source.'
                : 'Every answer keeps its population, comparator and source.'}{' '}
              <Link component={RouterLink} to="/about" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {isFrench ? `Pourquoi ${siteDisplayName} ?` : `Why ${siteDisplayName}?`} →
              </Link>
            </Typography>
          )}
        </Box>
        <Box sx={{ width: { xs: '100%', md: 300 }, flexShrink: 0 }}>
          <ReadingModes />
          <Link
            component={RouterLink}
            to="/about/patients"
            sx={{ display: 'block', textAlign: 'center', fontSize: 14, py: 0.75 }}
          >
            {t('home.patients_link', 'Patients and families · How to use this site →')}
          </Link>
        </Box>
      </Stack>
      {physician && inPathway && <PhysicianPathways />}
      {!catalogueOpen && !(physician && params.get('goal') === 'guidance' && !term && !inPathway) && (
        <Box
          component="form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (!term) return;
            if (physician) setParams({ mode: 'physician', q: term, ...listSelection(params) });
            else navigate(searchPath);
          }}
        >
          <TextField
            fullWidth
            type="search"
            label={t(physician ? 'physicianFind.label' : 'research.search')}
            placeholder={t(physician ? 'physicianFind.example' : 'research.example')}
            value={input}
            onChange={(e) => editSearch(e.target.value)}
            helperText={t('search.keywords')}
            sx={{
              '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' },
              '& input::-webkit-search-cancel-button': { display: 'none' },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <IconButton
                      type="submit"
                      edge="start"
                      color="primary"
                      disabled={!term}
                      aria-label={isFrench ? 'Lancer la recherche' : 'Run search'}
                    >
                      <Search />
                    </IconButton>
                  </InputAdornment>
                ),
                endAdornment: term ? (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={isFrench ? 'Effacer la recherche' : 'Clear search'}
                      edge="end"
                      onClick={() => editSearch('')}
                    >
                      <Clear />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
        </Box>
      )}
      {guideOpen && (
        <DiscoveryGuide
          physician={physician}
          lang={isFrench ? 'fr' : 'en'}
          renderQuestions={questionList}
          guidance={
            <Stack spacing={2}>
              <PhysicianNeeds />
              <SectionCard title={t('physicianFind.paths')} subtitle={t('physicianFind.pathInfo')}>
                <PhysicianPathways />
              </SectionCard>
            </Stack>
          }
          graphExample={
            <Button
              component={RouterLink}
              to="?topic=acupuncture&context=fibromyalgia&goal=graph&first=need"
              endIcon={<Next />}
              sx={{ mt: 1.5, minHeight: 44, textAlign: 'left' }}
            >
              {t('research.question')}
            </Button>
          }
        />
      )}
      {catalogue.length > 0 && (
        <Box
          component="details"
          open={catalogueOpen}
          sx={{ bgcolor: 'background.paper', borderRadius: 2, px: 2 }}
        >
          <Box
            component="summary"
            onClick={(event) => {
              event.preventDefault();
              setCatalogue(catalogueOpen ? null : '');
            }}
            sx={{
              cursor: 'pointer',
              color: 'primary.main',
              fontWeight: 700,
              py: 1.5,
              textWrap: 'balance',
            }}
          >
            {physician
              ? isFrench
                ? 'Catalogue détaillé des études'
                : 'Detailed study catalogue'
              : t('physicianFind.browseMore')}
            &nbsp;({catalogue.length})
          </Box>
          {catalogueOpen && (
            <Stack sx={{ pt: 1, pb: 1.5 }} gap={1}>
              <TextField
                size="small"
                label={t('physicianFind.filter')}
                placeholder={t('physicianFind.filterExample')}
                inputRef={catalogueInput}
                value={catalogueText}
                onChange={(event) => setCatalogue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && catalogueText) setCatalogue('');
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Filter />
                      </InputAdornment>
                    ),
                    endAdornment: catalogueText ? (
                      <InputAdornment position="end">
                        <IconButton
                          edge="end"
                          aria-label={t('physicianFind.clearFilter')}
                          onClick={() => {
                            setCatalogue('');
                            catalogueInput.current?.focus();
                          }}
                        >
                          <Clear />
                        </IconButton>
                      </InputAdornment>
                    ) : null,
                  },
                }}
              />
              {physician && visibleQuestions.length > 0 ? (
                studyList(visibleQuestions)
              ) : (
                <>
                  <Typography role="status" variant="body2" color="text.secondary">
                    {visibleQuestions.length
                      ? t('physicianFind.filtered', {
                          count: visibleQuestions.length,
                          total: catalogue.length,
                        })
                      : t('physicianFind.noneFiltered')}
                  </Typography>
                  <QuestionLinks>{visibleQuestions.map(questionLink)}</QuestionLinks>
                </>
              )}
            </Stack>
          )}
        </Box>
      )}
      {physician && (term || inPathway) && (
        <Link
          component={RouterLink}
          to="/?mode=physician"
          onClick={() => setInput('')}
          sx={{ alignSelf: 'start' }}
        >
          {t('physicianFind.reset')}
        </Link>
      )}
      {/* VR and MS are local clinical acronyms. Remote suggestions still require three characters. */}
      {physician && (term.length >= 3 || /^(?:vr|ms)$/i.test(term)) && !emptyGraph && (
        <Suspense fallback={null}>
          <PracticeMatches term={term} lang={isFrench ? 'fr' : 'en'} onChoose={chooseLocalResult} />
        </Suspense>
      )}
      {relatedAreas.map(([id, a]) => (
        <Button
          key={id}
          component={RouterLink}
          to={discoveryPath(physician, { area: id })}
          onClick={chooseLocalResult}
          endIcon={<Next />}
          variant="outlined"
          sx={{ alignSelf: 'flex-start', minHeight: 46, textAlign: 'left' }}
        >
          {isFrench ? 'Explorer le thème' : 'Explore topic'} · {a[isFrench ? 'fr' : 'en']}
        </Button>
      ))}
      {term && !emptyGraph && !physician && (
        <ConsultationMatches
          onChoose={chooseLocalResult}
          term={term}
          lang={isFrench ? 'fr' : 'en'}
          physician={physician}
        />
      )}
      {physician && !!term && !emptyGraph && <PhysicianNeeds query={term} />}
      {questions.length > 0 && physician && (
        <Box sx={{ bgcolor: 'background.paper', px: 2, borderRadius: 2 }}>
          {questionList(questions)}
        </Box>
      )}
      {questions.length > 0 && !physician && (
        <SectionCard title={t('physicianFind.questions')} subtitle={t('physicianFind.hint')}>
          <QuestionLinks>{questions.slice(0, 8).map(questionLink)}</QuestionLinks>
          {questions.length > 8 && (
            <Box component="details">
              <Box
                component="summary"
                sx={{
                  minHeight: 44,
                  py: 1.25,
                  color: 'primary.main',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isFrench ? 'Afficher les autres questions' : 'Show more questions'} (
                {questions.length - 8})
              </Box>
              <QuestionLinks>{questions.slice(8).map(questionLink)}</QuestionLinks>
            </Box>
          )}
        </SectionCard>
      )}

      {user?.is_superuser && (
        <Button
          variant="contained"
          sx={{ alignSelf: 'start' }}
          onClick={() => navigate('/review-queue')}
        >
          {t('home.cta_review_evidence', 'Review new evidence')}
        </Button>
      )}
      {entities.loading && !term && !(guideOpen && browsing) && <ReadingState request={entities} />}
      {(!entities.loading || !!term) && (!guideOpen || !browsing) && !catalogueOpen && (
        <Box
          component={secondaryConcepts ? 'details' : 'div'}
          sx={{
            '& summary': {
              cursor: 'pointer',
              color: 'text.secondary',
              fontWeight: 600,
              py: 1.25,
              minHeight: 44,
            },
          }}
        >
          {secondaryConcepts && (
            <summary>
              {isFrench ? 'Concepts et chiffres du corpus' : 'Concepts and corpus statistics'}
            </summary>
          )}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(0,1.65fr) minmax(0,1fr)' },
              gap: 2.5,
              alignItems: 'start',
            }}
          >
            <SectionCard
              title={t(
                questions.length
                  ? 'physicianFind.other'
                  : query
                    ? 'research.matches'
                    : 'research.start',
              )}
            >
              <ReadingState request={entities} />
              {ready && (
                <Stack divider={<Divider />}>
                  {ready.namesMissing && (
                    <Alert severity="warning">{t('research.namesMissing')}</Alert>
                  )}
                  {concepts.map((item) => {
                    return (
                      <ListItemButton
                        component={RouterLink}
                        to={
                          '?' +
                          new URLSearchParams({
                            topic: item.slug,
                            ...physicianSelection(params),
                            ...(query ? { q: query } : {}),
                            ...(physician ? { mode: 'physician' } : {}),
                          })
                        }
                        onClick={chooseLocalResult}
                        key={item.id}
                        sx={{ gap: 1, px: 0, py: 1.3 }}
                      >
                        <Stack flex={1} gap={0.5}>
                          <Stack
                            direction="row"
                            flexWrap="wrap"
                            justifyContent="space-between"
                            columnGap={1}
                          >
                            <Typography
                              fontWeight={700}
                              sx={{ '&::first-letter': { textTransform: 'uppercase' } }}
                            >
                              {item.label}
                            </Typography>
                            {item.relation_count != null && (
                              <Typography variant="body2" color="text.secondary">
                                {t('research.counts', { count: item.relation_count })}
                              </Typography>
                            )}
                          </Stack>
                        </Stack>
                        <Next color="primary" />
                      </ListItemButton>
                    );
                  })}
                  {!concepts.length && (
                    <Typography>
                      {questions.length
                        ? t('physicianFind.noOther')
                        : emptyGraph
                          ? t(
                              'home.empty_graph',
                              'No data yet. Create entities and relationships to start building the graph.',
                            )
                          : t('research.empty')}
                    </Typography>
                  )}
                </Stack>
              )}
              <Button component={RouterLink} to={searchPath} sx={{ mt: 1, minHeight: 44 }}>
                {physician && term ? t('search.tryCorpus') : t('research.all')}
              </Button>
            </SectionCard>
            <Stack gap={2}>
              {physician && !!term && !inPathway && (
                <SectionCard
                  title={t('physicianFind.paths')}
                  subtitle={t('physicianFind.pathInfo')}
                >
                  <PhysicianPathways query={term} />
                </SectionCard>
              )}
              <SectionCard title={t('research.corpus')}>
                <Stack divider={<Divider />}>
                  {['entities', 'sources', 'relations'].map((key, i) => {
                    const total = totals.data?.[i];
                    return (
                      <ListItemButton
                        key={key}
                        component={RouterLink}
                        to={'/' + key}
                        sx={{ px: 0, minHeight: 46, gap: 1 }}
                      >
                        <Typography flex={1}>
                          {t(key === 'relations' ? 'nav.relations' : 'menu.' + key)}
                        </Typography>
                        <Typography fontWeight={700}>
                          {!total
                            ? '…'
                            : total.status === 'fulfilled'
                              ? total.value.total.toLocaleString()
                              : t('home.relations_unavailable', 'Count unavailable')}
                        </Typography>
                        <Next color="primary" />
                      </ListItemButton>
                    );
                  })}
                </Stack>
              </SectionCard>
            </Stack>
          </Box>
        </Box>
      )}
      {!(guideOpen && browsing) && <EditorialLinks />}
      <Stack direction="row" gap={1.5} alignItems="center" flexWrap="wrap">
        <Button onClick={() => navigate('/about')}>
          {t('home.cta_about', { defaultValue: 'Why {{brand}}?', brand: siteDisplayName })}
        </Button>
        <Button component={RouterLink} to="/inferences">
          {t('home.cta_explore_evidence', 'Explore evidence')}
        </Button>
      </Stack>
    </Stack>
  );
}
