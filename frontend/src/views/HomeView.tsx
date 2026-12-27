import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  Link,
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
import { getSuggestions } from '../api/search';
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
import { studyFor, studyTopics } from '../components/research/studyReading';
import { matchingStudies } from '../components/research/physicianDiscovery';
import { studySubject } from '../components/research/studySubject';
import { PhysicianNeeds } from '../components/research/PhysicianNeeds';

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
  const topic = params.get('topic');
  if (params.has('review') || params.has('prepare'))
    return <Reviews id={params.get('review') ?? ''} />;
  return topic ? <ResearchTopic key={topic} topic={topic} /> : <ResearchHome />;
}

function ResearchHome() {
  const { t, i18n } = useTranslation();
  const language = i18n?.language?.split('-')[0] ?? 'en';
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const physician = params.get('mode') === 'physician';
  const inPathway = params.has('care') || params.has('published');
  const [input, setInput] = useState(query);
  const [catalogueText, setCatalogueText] = useState(() => params.get('catalog') ?? '');
  const catalogueInput = useRef<HTMLInputElement>(null);
  useEffect(() => setInput(query), [query]);
  useEffect(() => {
    if (query === input.trim()) return;
    const token = setTimeout(
      () =>
        setParams(
          {
            ...physicianSelection(params),
            ...(input.trim() ? { q: input.trim() } : {}),
            ...(physician ? { mode: 'physician' } : {}),
          },
          { replace: true },
        ),
      300,
    );
    return () => clearTimeout(token);
  }, [input, query, setParams, physician, params]);
  const entities = useAsyncResource({
    deps: [query, language],
    load: async () => {
      if (query.length >= 3) {
        const { suggestions } = await getSuggestions(query, ['entity'], 12);
        const distinct = new Map<string, string>();
        for (const entry of suggestions)
          if (entry.type === 'entity' && !distinct.has(entry.id))
            distinct.set(entry.id, entry.label);
        return {
          query,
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
        limit: 6,
        offset: 0,
      });
      const names = await Promise.allSettled(items.map((item) => listEntityTerms(item.id)));
      return {
        query,
        items: items.map((item, index) => {
          const terms = names[index];
          const label =
            terms.status === 'fulfilled'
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
  const searchPath = '/search?q=' + encodeURIComponent(input.trim());
  const term = input.trim();
  const ready =
    !entities.loading && term === query && entities.data?.query === query ? entities.data : null;
  const suggestions = ready?.items ?? [];
  const questions =
    physician && !emptyGraph
      ? matchingStudies(
          term,
          suggestions.map((item) => item.id),
        )
      : [];
  const concepts = suggestions.filter(
    (item) => !questions.some((study) => study.entity === item.id),
  );
  const otherQuestions =
    !term && ready && concepts.length && !emptyGraph
      ? studyTopics().filter(
          (study) => !concepts.some((item) => item.id === study.entity || item.slug === study.slug),
        )
      : [];
  // Keep the catalogue query separate from q, which triggers a graph search.
  const catalogueOpen = params.has('catalog');
  const filter = catalogueOpen && otherQuestions.length ? catalogueText.trim() : '';
  const matched = filter && new Set(matchingStudies(filter, []).map((s) => s.entity));
  const visibleQuestions = matched
    ? otherQuestions.filter((s) => matched.has(s.entity))
    : otherQuestions;
  function setCatalogue(value: string | null) {
    // Router transitions can lag behind successive keystrokes.
    setCatalogueText(value ?? '');
    const next = new URLSearchParams(params);
    if (value === null) next.delete('catalog');
    else next.set('catalog', value);
    setParams(next, { replace: true, preventScrollReset: true });
  }
  function questionLink(study: (typeof otherQuestions)[number]) {
    const subject =
      studySubject(study.slug, language) ??
      suggestions.find((item) => item.id === study.entity)?.label;
    const params = new URLSearchParams({
      ...(physician ? { mode: 'physician' } : {}),
      topic: study.slug,
      ...(term ? { q: term } : {}),
      ...(filter ? { catalog: filter } : {}),
    });
    return (
      <RouterLink key={study.slug} to={'/?' + params}>
        <span>
          {subject && <strong>{subject}</strong>}
          <span>{study.question[language === 'fr' ? 'fr' : 'en']}</span>
        </span>
        <Next />
      </RouterLink>
    );
  }
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 1000, mx: 'auto', overflowWrap: 'anywhere' }}>
      <Stack spacing={1}>
        <Typography
          component="h1"
          variant="h4"
          sx={{ fontSize: { xs: 26, sm: 34 }, lineHeight: 1.2, textWrap: 'balance' }}
        >
          {t(physician ? 'journeys.physicianTitle' : 'research.explore')}
        </Typography>
        <ReadingModes />
        <Typography color="text.secondary">
          {t(physician ? 'physicianFind.intro' : 'research.hint')}
        </Typography>
      </Stack>
      {physician && inPathway && <PhysicianPathways />}
      <Box
        component="form"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (!term) return;
          if (physician) setParams({ mode: 'physician', q: term });
          else navigate(searchPath);
        }}
      >
        <TextField
          fullWidth
          type="search"
          label={t(physician ? 'physicianFind.label' : 'research.search')}
          placeholder={t(physician ? 'physicianFind.example' : 'research.example')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          sx={{ '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search color="primary" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Box>
      {otherQuestions.length > 0 && (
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
            {t('physicianFind.browseMore')}&nbsp;({otherQuestions.length})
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
              <Typography role="status" variant="body2" color="text.secondary">
                {visibleQuestions.length
                  ? t('physicianFind.filtered', {
                      count: visibleQuestions.length,
                      total: otherQuestions.length,
                    })
                  : t('physicianFind.noneFiltered')}
              </Typography>
              <QuestionLinks>{visibleQuestions.map(questionLink)}</QuestionLinks>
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
      {physician && !emptyGraph && <PhysicianNeeds query={term} />}
      {questions.length > 0 && (
        <SectionCard title={t('physicianFind.questions')} subtitle={t('physicianFind.hint')}>
          <QuestionLinks>{questions.map(questionLink)}</QuestionLinks>
        </SectionCard>
      )}
      {!query && !emptyGraph && !physician && (
        <Button
          component={RouterLink}
          to="?topic=acupuncture&context=fibromyalgia"
          endIcon={<Next />}
          sx={{ mt: '8px !important', alignSelf: 'start', minHeight: 44, textAlign: 'left' }}
        >
          {t('research.question')}
        </Button>
      )}
      <EditorialLinks />
      {user?.is_superuser && (
        <Button
          variant="contained"
          sx={{ alignSelf: 'start' }}
          onClick={() => navigate('/review-queue')}
        >
          {t('home.cta_review_evidence', 'Review new evidence')}
        </Button>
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
              {ready.namesMissing && <Alert severity="warning">{t('research.namesMissing')}</Alert>}
              {physician && query && !questions.length && (
                <Typography color="text.secondary" variant="body2">
                  {t('physicianFind.noQuestion')}
                </Typography>
              )}
              {concepts.map((item) => {
                const study = !query && studyFor(item.slug, item.id);
                return (
                  <ListItemButton
                    component={RouterLink}
                    to={
                      '?' +
                      new URLSearchParams({
                        topic: item.slug,
                        ...(!study ? physicianSelection(params) : {}),
                        ...(query ? { q: query } : {}),
                        ...(physician ? { mode: 'physician' } : {}),
                      })
                    }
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
                      {study && (
                        <Typography variant="body2" color="primary.main">
                          {study.question[language === 'fr' ? 'fr' : 'en']}
                        </Typography>
                      )}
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
            {t('research.all')}
          </Button>
        </SectionCard>
        <Stack gap={2}>
          {physician && !inPathway && (
            <SectionCard title={t('physicianFind.paths')} subtitle={t('physicianFind.pathInfo')}>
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
      <Stack direction="row" gap={1.5} alignItems="center" flexWrap="wrap">
        <Button onClick={() => navigate('/about')}>
          {t('home.cta_about', { defaultValue: 'Why {{brand}}?', brand: siteDisplayName })}
        </Button>
        <Button component={RouterLink} to="/inferences">
          {t('home.cta_explore_evidence', 'Explore evidence')}
        </Button>
        <Link component={RouterLink} to="/about/patients">
          {t('home.patients_link', 'Living with chronic pain? A simple introduction →')}
        </Link>
      </Stack>
    </Stack>
  );
}
