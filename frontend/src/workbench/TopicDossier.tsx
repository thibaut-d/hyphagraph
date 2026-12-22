import { useContext, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CoverageContext, CoverageOrigin } from './coverageSession';
import { CoverageAudit } from './CoverageReview';
import { projectCoverage } from './coeliacEvidence';
import {
  Button,
  Dialog,
  DialogContent,
  Divider,
  IconButton,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import Route from '@mui/icons-material/RouteRounded';
import MapIcon from '@mui/icons-material/AccountTreeOutlined';
import { Exploration } from './Exploration';
import {
  pathKeys,
  resolvePath,
  samePath,
  startsWith,
  useReadingPaths,
  type ReadingPath,
} from './readingPaths';
import Back from '@mui/icons-material/ArrowBackRounded';
import Close from '@mui/icons-material/CloseRounded';
import External from '@mui/icons-material/OpenInNewRounded';
import { StatusBadge } from '../components/ui';
import type {
  DossierAccess,
  DossierArticle,
  DossierOption,
  TopicDossier as Dossier,
} from './model';
import { GoalChooser, OptionPicker, OptionComparison } from './OptionComparison';
import { PriorityBar, PriorityOptions } from './PriorityOptions';
import { CombinationList } from './CombinationList';
import type { DossierGoal, DossierLink } from './model';
import { GuideConnections } from './GuideConnections';
import { GuideIndex } from './GuideIndex';
import { Task } from './Task';
import { Citation } from './ComparisonCitation';
import { useCopy } from './useCopy';

type Entry = Dossier['entries'][number];
type Explore = NonNullable<DossierOption['explore']>;
type Reading = DossierArticle['readings'][number];

function formatRate(lang: string, rate: number) {
  return new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 }).format(rate);
}

function RateTable({ rates }: { rates: NonNullable<Reading['rates']> }) {
  const { t, lang } = useCopy();
  return (
    <Table
      size="small"
      sx={{
        '& caption': { captionSide: 'top', px: 0, py: 1, fontWeight: 700, color: 'text.primary' },
        '& th, & td': { px: 0.5, py: 1, fontSize: 14, fontVariantNumeric: 'tabular-nums' },
      }}
    >
      <caption>{t(rates.caption)}</caption>
      <TableHead>
        <TableRow>
          {rates.columns.map((key, i) => (
            <TableCell scope="col" key={key} align={i ? 'right' : 'left'}>
              {t(key)}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rates.rows.map(([key, first, second]) => (
          <TableRow key={key}>
            <TableCell component="th" scope="row">
              {t(key)}
            </TableCell>
            <TableCell align="right">{formatRate(lang, first)}</TableCell>
            <TableCell align="right">{formatRate(lang, second)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function distinctReadings(items: Reading[]) {
  return [...new Map(items.map((item) => [item.text, item])).values()];
}

export function ReadingSection({
  reading,
  inline = false,
}: {
  reading: Reading;
  inline?: boolean;
}) {
  const { t } = useCopy();
  const citation = (
    <Link
      variant="body2"
      aria-label={inline ? [t(reading.heading), reading.citation].join(' · ') : undefined}
      href={reading.url}
      hrefLang={reading.language}
      target="_blank"
      rel="noopener noreferrer"
      underline="hover"
      sx={{
        display: 'inline-flex',
        alignSelf: 'start',
        alignItems: 'center',
        gap: 0.6,
        minHeight: 44,
        fontWeight: 700,
      }}
    >
      {reading.citation} <External sx={{ fontSize: 16 }} />
    </Link>
  );
  return (
    <Stack component="section" gap={1}>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        columnGap={1}
        sx={inline ? { my: -0.75 } : undefined}
      >
        <Typography variant={inline ? 'body1' : 'h6'} fontWeight={700} component="h3">
          {t(reading.heading)}
        </Typography>
        {inline && citation}
      </Stack>
      <Typography lineHeight={1.5}>{t(reading.text)}</Typography>
      {reading.rates && <RateTable rates={reading.rates} />}
      {reading.note && (
        <Typography variant="body2" lineHeight={1.5} color="text.secondary">
          {t(reading.note)}
        </Typography>
      )}
      {!inline && citation}
    </Stack>
  );
}

export function TopicDossier({
  dossier: original,
  close,
  initialPath,
  lookup,
  openMap,
}: {
  dossier: Dossier;
  close: () => void;
  initialPath?: string[];
  lookup?: DossierAccess;
  openMap?: () => void;
}) {
  const file = useContext(CoverageContext)?.file;
  const dossier = useMemo(
    () => (file ? projectCoverage(original, file) : original),
    [original, file],
  );
  const keys = lookup?.target.kind === 'article' ? lookup.target.path : initialPath;
  const initial = keys && resolvePath(dossier, keys);
  if (keys && !initial) throw new Error('Dossier path cannot be opened');
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [linked, setLinked] = useState<Explore>();
  const rootTitle = useId();
  const linkedTitle = useId();
  const title = linked ? linkedTitle : rootTitle;
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      aria-labelledby={title}
      onClose={close}
      slotProps={{ paper: small ? { sx: { borderRadius: 0 } } : undefined }}
    >
      <DossierPane
        title={rootTitle}
        initial={initial}
        lookup={lookup}
        dossier={dossier}
        close={close}
        hidden={!!linked}
        follow={setLinked}
        openMap={openMap}
      />
      {linked && (
        <DossierPane
          title={linkedTitle}
          dossier={dossier}
          close={close}
          start={linked}
          returnToReading={() => setLinked(undefined)}
        />
      )}
    </Dialog>
  );
}

// Keep the originating pane mounted to retain the comparison, focus and scroll position.
function DossierPane({
  dossier,
  title,
  close,
  initial,
  lookup,
  hidden = false,
  follow,
  openMap,
  start,
  returnToReading,
}: {
  dossier: Dossier;
  title: string;
  close: () => void;
  hidden?: boolean;
  initial?: ReadingPath;
  lookup?: DossierAccess;
  follow?: (next: Explore) => void;
  openMap?: () => void;
  start?: Explore;
  returnToReading?: () => void;
}) {
  const { t, lang } = useCopy();
  const target = lookup?.target;
  const symptom = target?.kind === 'symptom' ? target : undefined;
  const [entry, setEntry] = useState<Entry | Explore['group'] | undefined>(
    () =>
      initial?.guide ??
      start?.group ??
      (symptom &&
        dossier.entries.find((item) => 'sections' in item && item.question === symptom.guide)),
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [selected, select] = useState<DossierOption[]>([]);
  const [comparing, compare] = useState(false);
  const [showCombinations, setShowCombinations] = useState(false);
  const [detail, showDetail] = useState<
    (DossierArticle & { explore?: Explore; subject?: string }) | undefined
  >(initial?.first);
  const group = entry && 'options' in entry ? entry : undefined;
  const options = group?.options;
  const presentation = group?.presentation;
  const [priorities, setPriorities] = useState<DossierGoal[]>([]);
  const goals = presentation?.goals;
  const active = priorities.length ? priorities : (goals?.slice(0, 1) ?? []);
  const goal = active[0];
  const multiple = active.length > 1;
  const goalKey = active.map((g) => g.label).join('|');
  const assessment = multiple
    ? presentation?.priorityAssessment
    : (goal?.assessment ?? presentation?.assessment);
  const checks = multiple
    ? active.flatMap((g) => (g.assessment ?? presentation?.assessment)?.readings ?? [])
    : [];
  const followUps = presentation
    ? active.length
      ? active.map((g) => g.followUp ?? presentation.followUp)
      : [presentation.followUp]
    : [];
  const comparison =
    presentation && goal
      ? {
          ...presentation,
          criteria: [
            ...active.map((g) => g.criterion),
            ...presentation.criteria.filter((row) => !active.some((g) => g.criterion === row)),
          ],
        }
      : presentation;
  const guide = entry && 'sections' in entry ? entry : undefined;
  const explore = detail?.explore;
  const combinations = presentation?.combinations;
  const canExplore = combinations?.scope.every((row) =>
    active.some((item) => item.criterion === row),
  );
  const picking = options && !detail && !comparing && !showCombinations;
  const [trail, setTrail] = useState<DossierLink[]>(initial?.links ?? []);
  const path = detail ? [detail, ...trail.map((link) => link.article)] : [];
  const article = path[path.length - 1] ?? (entry && 'readings' in entry ? entry : undefined);
  const network = guide?.map?.network;
  const memory = useReadingPaths(dossier);
  const [exploring, setExploring] = useState<Position>();
  const [revision, resetConnections] = useState(0);
  const current = guide && network && detail ? { guide, first: detail, links: trail } : undefined;
  const canResume =
    !start &&
    (current ||
      ((!entry || network) &&
        (memory.paths.length > 0 || memory.recent.length > 0 || memory.warning)));

  // The directory, picker and pair remain mounted while a child page is open.
  type Position = { button: HTMLElement; top: number };
  const history = useRef<(Position | undefined)[]>([]);
  const returning = useRef<Position | undefined>(undefined);

  function remember(button: HTMLElement) {
    history.current.push({ button, top: content.current!.scrollTop });
  }
  function inspect(option: DossierOption, button: HTMLElement, result?: DossierArticle) {
    remember(button);
    showDetail(result ? { ...result, subject: option.name } : option);
  }
  function returnToStep(target: number) {
    memory.leave(current);
    returning.current = history.current.splice(target - trail.length)[0];
    setTrail(trail.slice(0, target));
  }
  function returnToPage() {
    returning.current = exploring;
    setExploring(undefined);
  }
  function resume(route: ReadingPath) {
    if (current && samePath(current, route)) return returnToPage();
    setExploring(undefined);
    if (current && startsWith(current, route)) return returnToStep(route.links.length);
    memory.leave(current);
    // Keep real directory and guide controls when available. Replayed steps
    // have no prior DOM position and focus their heading on Back.
    const directory = entry ? history.current[0] : exploring;
    const index =
      guide === route.guide && current?.first.question === route.first.question
        ? history.current[1]
        : undefined;
    history.current = [directory, index, ...route.links.map(() => undefined)];
    setEntry(route.guide);
    showDetail(route.first);
    setTrail(route.links);
    resetConnections((value) => value + 1);
  }
  function followLink(button: HTMLElement, link: DossierLink) {
    const target = path.findIndex((item) => item.question === link.article.question);
    if (target >= 0) {
      // Reusing an ancestor also restores its original control and reading position.
      returnToStep(target);
    } else {
      remember(button);
      setTrail([...trail, link]);
    }
  }

  const atSearchEntry =
    !!lookup &&
    (!entry ||
      (symptom && guide?.question === symptom.guide && !detail) ||
      // Opening the population from a treatment also starts at search.
      // Its guide is context for the link and was never visited.
      (current && initial && startsWith(initial, current)));
  function back() {
    if (exploring) return returnToPage();
    memory.leave(current);
    if (atSearchEntry || !entry) return close();
    returning.current = history.current.pop();
    if (trail.length) setTrail(trail.slice(0, -1));
    else if (detail) showDetail(undefined);
    else if (showCombinations) setShowCombinations(false);
    else if (comparing) compare(false);
    else if (returnToReading) returnToReading();
    else {
      select([]);
      setPriorities([]);
      setEntry(undefined);
    }
  }

  useLayoutEffect(() => {
    if (!content.current || hidden || exploring) return;
    if (returning.current) {
      content.current.scrollTop = returning.current.top;
      const target = returning.current.button;
      (target.isConnected ? target : heading.current)?.focus({ preventScroll: true });
      returning.current = undefined;
    } else if (entry) {
      content.current.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
    }
  }, [entry, detail, comparing, showCombinations, hidden, trail, exploring]);

  const backLabel =
    guide && detail
      ? (path[path.length - 2]?.question ?? (symptom ? lookup?.title : undefined) ?? guide.back)
      : showCombinations && detail
        ? 'assocList'
        : (detail || showCombinations) && comparing
          ? 'optBackPair'
          : detail || comparing || showCombinations
            ? (presentation?.back ?? 'optBack')
            : start
              ? start.back
              : entry
                ? dossier.shortcut
                : 'topicBack';
  const choosingGoal = !!(picking && goal);
  const pageTitle =
    article?.question ??
    (symptom && guide ? lookup?.title : undefined) ??
    (showCombinations ? 'assocList' : undefined) ??
    (comparing ? (presentation?.comparison ?? 'optTitle') : entry?.question) ??
    dossier.title;
  const subtitle =
    article?.subtitle ?? trail[trail.length - 1]?.relation ?? (symptom ? undefined : guide?.issuer);
  const intro =
    article?.summary ??
    (guide && symptom?.summary) ??
    guide?.summary ??
    (showCombinations ? combinations?.intro : undefined) ??
    (comparing ? (presentation?.caution ?? 'optCaution') : (presentation?.intro ?? 'optPick'));

  const readings = article?.readings.map((reading) => (
    <Stack gap={guide ? 1.25 : 2} key={reading.text}>
      <Divider />
      <ReadingSection reading={reading} inline={guide !== undefined && !guide.source} />
    </Stack>
  ));

  const exploreButton = explore && follow && (
    <Button
      variant="contained"
      sx={{ minHeight: 46, alignSelf: { sm: 'start' } }}
      endIcon={<Next />}
      onClick={(e) => {
        returning.current = { button: e.currentTarget, top: content.current!.scrollTop };
        follow(explore);
      }}
    >
      {t(explore.label)}
    </Button>
  );
  return (
    <Stack sx={{ display: hidden ? 'none' : 'flex', minHeight: 0, flex: 1 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" px={2} py={1}>
        <Button startIcon={<Back />} sx={{ minHeight: 44, textAlign: 'left' }} onClick={back}>
          {t(
            exploring
              ? 'journeyBack'
              : atSearchEntry
                ? (lookup.returnLabel ?? 'lookupBack')
                : backLabel,
          )}
        </Button>
        {(entry || exploring) && (!atSearchEntry || exploring) && (
          <IconButton aria-label={t('topicClose')} onClick={close} sx={{ width: 44, height: 44 }}>
            <Close />
          </IconButton>
        )}
      </Stack>
      <Divider />
      {exploring && <Exploration title={title} current={current} memory={memory} resume={resume} />}
      <DialogContent
        ref={content}
        sx={{
          display: exploring ? 'none' : 'block',
          px: { xs: 2.5, sm: 4 },
          pt: 0,
          pb: 4,
          overflowWrap: 'anywhere',
        }}
      >
        <Stack gap={choosingGoal ? 0 : guide ? 1.5 : 2.25} pt={choosingGoal || guide ? 1.5 : 2.5}>
          <Stack gap={1}>
            <Stack
              gap={1}
              direction={guide ? 'row' : choosingGoal ? 'row-reverse' : 'column'}
              flexWrap="wrap"
              sx={
                guide
                  ? { rowGap: 0 }
                  : {
                      '@media (max-width: 359px)': { flexDirection: 'column', alignItems: 'start' },
                    }
              }
              alignItems={choosingGoal || guide ? 'center' : 'start'}
              justifyContent="space-between"
            >
              {canResume ? (
                <Stack
                  direction="row"
                  flexWrap="wrap"
                  alignItems="center"
                  width="100%"
                  justifyContent="space-between"
                >
                  <StatusBadge tone="warning" label={t(guide?.status ?? 'topicDraft')} />
                  <Button
                    startIcon={<Route />}
                    sx={{ minHeight: 44, px: 0.5 }}
                    onClick={(event) =>
                      setExploring({ button: event.currentTarget, top: content.current!.scrollTop })
                    }
                  >
                    {t('journeyOpen')}
                  </Button>
                </Stack>
              ) : (
                <StatusBadge tone="warning" label={t(guide?.status ?? 'topicDraft')} />
              )}
              {guide?.source && (
                <Link
                  variant="body2"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.75,
                    fontWeight: 700,
                    minHeight: 44,
                  }}
                  href={guide.source.url}
                  hrefLang={guide.source.language}
                  target="_blank"
                  rel="noopener noreferrer"
                  underline="hover"
                >
                  {t(guide.source.label)}
                  <External sx={{ fontSize: 16 }} />
                </Link>
              )}
              <Typography
                ref={heading}
                id={exploring ? undefined : title}
                variant="h4"
                component="h2"
                tabIndex={-1}
                sx={{
                  fontSize: { xs: 24, sm: 28 },
                  lineHeight: 1.25,
                  outline: 'none',
                  width: guide ? '100%' : undefined,
                }}
              >
                {detail?.subject
                  ? t('optOutcomeTitle', { name: t(detail.subject), goal: t(pageTitle) })
                  : t(choosingGoal ? (multiple ? 'optGoals' : 'optGoalLabel') : pageTitle)}
              </Typography>
            </Stack>
            {guide && subtitle && (
              <Typography variant="body2" color="text.secondary">
                {t(subtitle)}
              </Typography>
            )}
            {goals && goal && picking && (
              <PriorityBar goals={goals} active={active} change={setPriorities}>
                <GoalChooser
                  goals={goals}
                  index={goals.indexOf(goal)}
                  choose={(index) => setPriorities([goals[index]])}
                />
              </PriorityBar>
            )}
            {entry && (
              <Typography
                variant={article ? 'body1' : 'body2'}
                lineHeight={1.5}
                fontWeight={article ? 600 : 400}
              >
                {multiple && picking
                  ? active.map((g) => t(g.check)).join(' ')
                  : t(picking && goal ? goal.prompt : intro)}
              </Typography>
            )}
            {article?.summarySources && (
              <Stack direction="row" flexWrap="wrap" columnGap={1.5}>
                {article.summarySources.map((source) => (
                  <Citation key={source.url} source={source} />
                ))}
              </Stack>
            )}
            {assessment && (
              <Stack
                key={goalKey}
                component="details"
                sx={{ display: picking ? 'block' : 'none', '&[open]': { pb: 1 } }}
              >
                <Typography
                  component="summary"
                  variant="body2"
                  fontWeight={700}
                  color="primary.main"
                  sx={{ cursor: 'pointer', minHeight: 44, py: 1.5 }}
                >
                  {t(assessment.label)}
                </Typography>
                <Stack gap={2} divider={<Divider />}>
                  {distinctReadings([...checks, ...assessment.readings]).map((reading) => (
                    <ReadingSection key={reading.text} reading={reading} />
                  ))}
                </Stack>
              </Stack>
            )}
            {/* Keep the trigger mounted so the return history can restore keyboard focus. */}
            {canExplore && (
              <Button
                variant="outlined"
                endIcon={<Next />}
                sx={{
                  display: detail || showCombinations ? 'none' : 'inline-flex',
                  minHeight: 44,
                  mb: picking ? 1 : 0,
                }}
                onClick={(e) => {
                  remember(e.currentTarget);
                  setShowCombinations(true);
                }}
              >
                {t(selected.length === 2 ? 'assocCheck' : 'assocOpen')}
              </Button>
            )}
            {presentation?.scope && (!assessment || comparing) && !detail && !showCombinations && (
              <Link
                variant="body2"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1,
                  fontWeight: 700,
                  alignSelf: 'start',
                  minHeight: 44,
                  my: -0.75,
                }}
                href={presentation.scope.url}
                hrefLang={presentation.scope.language}
                target="_blank"
                rel="noopener noreferrer"
                underline="hover"
              >
                {t(presentation.scope.label)}
                <External sx={{ fontSize: 16 }} />
              </Link>
            )}
          </Stack>
          {!guide && exploreButton}
          {guide && (
            <div hidden={!!detail}>
              <GuideIndex
                key={guide.question}
                guide={guide}
                topic={symptom?.topic}
                open={(button, section) => {
                  remember(button);
                  showDetail(section);
                }}
              />
            </div>
          )}
          <div hidden={!!entry}>
            <Typography variant="body2" fontWeight={700} color="text.secondary" mb={1}>
              {t('topicList')}
            </Typography>
            <Stack divider={<Divider />}>
              {dossier.entries.map((item) => (
                <Task
                  key={item.situation}
                  title={t(item.situation)}
                  description={t(item.teaser)}
                  open={(button) => {
                    remember(button);
                    setEntry(item);
                  }}
                />
              ))}
            </Stack>
            <Divider />
            {openMap && dossier.comparison?.relations && (
              <Button
                aria-haspopup="dialog"
                startIcon={<MapIcon />}
                onClick={openMap}
                sx={{ mt: 1, minHeight: 44, px: 0.25, textAlign: 'left' }}
              >
                {t(dossier.comparison.relations.action)}
              </Button>
            )}
            <Typography variant="body2" mt={2.5} color="text.secondary">
              {t('topicScope')}
            </Typography>
          </div>
          {options && (
            <div hidden={!picking}>
              {presentation && !goal && (
                <Typography fontWeight={700} variant="body2" mb={0.75}>
                  {t(presentation.choose)}
                </Typography>
              )}
              {multiple ? (
                <PriorityOptions
                  key={goalKey}
                  active={active}
                  options={options}
                  selected={selected}
                  select={select}
                  inspect={inspect}
                />
              ) : (
                <OptionPicker
                  key={goal?.label}
                  goal={goal}
                  nameFirst={!!presentation}
                  options={options}
                  selected={selected}
                  select={select}
                  inspect={inspect}
                />
              )}
            </div>
          )}
          {showCombinations && combinations && (
            <div hidden={!!detail}>
              <CombinationList
                data={combinations}
                selected={selected}
                open={(study, button) => {
                  remember(button);
                  showDetail(study);
                }}
              />
            </div>
          )}
          {comparing && (
            <div hidden={!!detail || showCombinations}>
              <OptionComparison
                presentation={comparison}
                priorities={active}
                pair={selected}
                inspect={inspect}
                format={(rate) => formatRate(lang, rate)}
              />
              {presentation && (
                <Stack mt={2} gap={2} divider={<Divider />}>
                  {distinctReadings(followUps).map((reading) => (
                    <ReadingSection key={reading.text} reading={reading} />
                  ))}
                </Stack>
              )}
            </div>
          )}
          {network && path.length > 0
            ? path.map((item, index) => (
                <div key={item.question} hidden={index !== trail.length}>
                  <CoverageOrigin.Provider value={current && pathKeys(current)}>
                    <GuideConnections
                      key={revision}
                      initialGroup={
                        trail[index]?.group?.label ??
                        (target?.kind === 'article' &&
                        item.question === target.path[target.path.length - 1]
                          ? target.group
                          : undefined)
                      }
                      network={network}
                      comparisons={dossier.comparison?.pairs}
                      article={item}
                      open={followLink}
                    >
                      {index === trail.length && (
                        <>
                          {readings}
                          <CoverageAudit article={item.question} />
                        </>
                      )}
                    </GuideConnections>
                  </CoverageOrigin.Provider>
                </div>
              ))
            : readings}
          {guide && exploreButton}
        </Stack>
      </DialogContent>
      {options && (
        <div hidden={!picking}>
          <Divider />
          {goal && selected.length > 0 && (
            <Typography role="status" align="center" variant="body2" fontWeight={700} pt={1} px={2}>
              {selected.map((item) => t(item.shortName)).join('  ·  ')}
            </Typography>
          )}
          <Stack direction="row" alignItems="center" gap={1} px={2} py={1.5}>
            <Button sx={{ minHeight: 44 }} onClick={() => select([])} disabled={!selected.length}>
              {t('optClear')}
            </Button>
            <Button
              variant="contained"
              sx={{ flex: 1, minHeight: 44 }}
              disabled={selected.length !== 2}
              onClick={(e) => {
                remember(e.currentTarget);
                compare(true);
              }}
            >
              <span aria-live="polite">
                {selected.length === 2
                  ? t(presentation?.action ?? 'optPair')
                  : t('optCount', { n: selected.length })}
              </span>
            </Button>
          </Stack>
        </div>
      )}
    </Stack>
  );
}
