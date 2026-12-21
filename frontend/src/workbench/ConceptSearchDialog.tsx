import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import Check from '@mui/icons-material/CheckCircleRounded';
import Partial from '@mui/icons-material/ContrastRounded';
import { ObservationGraph, type GraphFocus } from './ObservationGraph';
import { StudyEvidence } from './StudyEvidence';
import { compareStudies, type conceptQuery, scope, sideTerms } from './conceptSearch';
import type { ConceptIndex, ConceptStudy, StudyConnection, TopicDossier as Dossier } from './model';
import { TopicDossier } from './TopicDossier';
import { useCopy } from './useCopy';

type Comparison = ReturnType<typeof compareStudies>;
type State = ReturnType<typeof scope>;

function Mark({ state }: { state: State }) {
  if (state === 'reported') return <Check color="primary" fontSize="small" />;
  if (state === 'broader') return <Partial color="warning" fontSize="small" />;
  return (
    <Box component="span" color="text.secondary" fontWeight={700} aria-hidden>
      –
    </Box>
  );
}

function StudyMatrix({
  result,
  active,
  select,
}: {
  result: Comparison;
  active: ConceptStudy;
  select: (s: ConceptStudy) => void;
}) {
  const { t } = useCopy();
  const { terms, columns } = result;
  const rowStyle = {
    display: 'flex',
    alignItems: 'center',
    borderBottom: 1,
    borderColor: 'divider',
    minHeight: 39,
    py: 0.65,
  };
  return (
    <Stack gap={1.35}>
      <Stack gap={0.5}>
        <Typography fontWeight={700} lineHeight={1.4}>
          {t(
            !result.complete.length
              ? 'cxNoCommon'
              : result.complete.length === 1
                ? terms.length === 2
                  ? 'cxBoth'
                  : 'cxOneCommon'
                : 'cxSomeCommon',
            { n: terms.length, k: result.complete.length },
          )}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('cxBounded', { count: columns.length })}
        </Typography>
      </Stack>
      <Box sx={{ overflowX: 'auto' }}>
        <Box
          role="group"
          aria-label={t('cxStudyPicker')}
          sx={{
            display: 'grid',
            gridTemplateColumns:
              'minmax(100px,1fr) repeat(' + columns.length + ',minmax(46px,14%))',
            gridTemplateRows: 'auto repeat(' + terms.length + ',auto)',
          }}
        >
          <Typography variant="body2" sx={rowStyle} fontWeight={700}>
            {t('cxTerms')}
          </Typography>
          {terms.map((key, i) => (
            <Typography
              key={key}
              variant="body2"
              lineHeight={1.3}
              sx={{ ...rowStyle, gridColumn: 1, gridRow: i + 2, pr: 0.65 }}
            >
              {t(key)}
            </Typography>
          ))}
          {columns.map(({ study, cells }, i) => {
            const on = active === study;
            const name = study.author + ' · ' + study.year;
            const desc = cells.map((cell, j) => t(terms[j]) + ' · ' + t('cx_' + cell)).join('. ');
            return (
              <Box
                component="button"
                type="button"
                key={name}
                aria-label={name}
                aria-description={desc}
                aria-pressed={on}
                onClick={() => select(study)}
                sx={{
                  gridColumn: i + 2,
                  gridRow: '1 / span ' + (terms.length + 1),
                  display: 'grid',
                  gridTemplateRows: 'subgrid',
                  background: 'none',
                  bgcolor: on ? 'action.selected' : 'transparent',
                  cursor: 'pointer',
                  p: 0,
                  border: 0,
                  borderRadius: '10px 10px 0 0',
                  '&:focus-visible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: -2,
                  },
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Typography
                  component="span"
                  fontWeight={700}
                  fontSize={13}
                  color={on ? 'primary.main' : 'text.primary'}
                  sx={{
                    ...rowStyle,
                    justifyContent: 'center',
                    minHeight: 44,
                    ...(on ? { borderBottom: 2, borderColor: 'primary.main' } : {}),
                  }}
                >
                  {study.author}
                </Typography>
                {cells.map((state, j) => (
                  <Box
                    key={terms[j]}
                    component="span"
                    sx={{ ...rowStyle, justifyContent: 'center' }}
                  >
                    <Mark state={state} />
                  </Box>
                ))}
              </Box>
            );
          })}
        </Box>
      </Box>
      <Stack direction="row" flexWrap="wrap" columnGap={1.5} rowGap={0.5} alignItems="center">
        {(['reported', 'broader', 'outside'] as const).map((state) => (
          <Stack key={state} direction="row" gap={0.5} alignItems="center">
            <Mark state={state} />
            <Typography color="text.secondary" variant="body2">
              {t('cx_' + state)}
            </Typography>
          </Stack>
        ))}
      </Stack>
      <Divider />
      <StudyEvidence active={active} />
    </Stack>
  );
}

function Connection({
  route,
  terms,
  open,
  inspect,
}: {
  route: StudyConnection;
  terms: string[];
  open: () => void;
  inspect: (study: ConceptStudy) => void;
}) {
  const { t } = useCopy();
  return (
    <Stack gap={0.75} component="section">
      <Typography component="h3" fontWeight={700} fontSize={18}>
        {t(route.via)}
      </Typography>
      <Stack borderLeft={2} borderColor="divider" pl={1.5} gap={0.75}>
        {route.sides.map((study) => {
          const labels = sideTerms(route, study, terms).map((term) =>
            t(study.broader?.[term] ?? term),
          );
          return (
            <Button
              key={study.author}
              onClick={() => inspect(study)}
              endIcon={<Next />}
              sx={{
                textAlign: 'left',
                justifyContent: 'space-between',
                py: 0.5,
                px: 0.25,
                minHeight: 52,
              }}
            >
              <Stack component="span" gap={0.35}>
                <Typography component="span" variant="body2" color="primary" fontWeight={700}>
                  {study.author} · {study.year}
                </Typography>
                <Typography component="span" color="text.primary" lineHeight={1.35}>
                  {labels.join(' · ')}
                </Typography>
                <Typography
                  component="span"
                  variant="body2"
                  lineHeight={1.4}
                  color="text.secondary"
                >
                  {t(study.population)}
                </Typography>
              </Stack>
            </Button>
          );
        })}
      </Stack>
      <Button variant="outlined" sx={{ minHeight: 44, alignSelf: 'start' }} onClick={open}>
        {t('cxRead', { name: t(route.via) })}
      </Button>
    </Stack>
  );
}

export function ConceptSearchDialog({
  index,
  dossier,
  seed,
  article,
  compareTopics,
  openMap,
  openArticle,
  close,
}: {
  index: ConceptIndex;
  dossier: Dossier;
  seed: ReturnType<typeof conceptQuery>;
  article?: string;
  compareTopics?: () => void;
  openMap?: () => void;
  openArticle: (id: string) => void;
  close: () => void;
}) {
  const { t } = useCopy();
  const [chosen, setChosen] = useState(seed.terms);
  const [result, setResult] = useState<Comparison | undefined>(() =>
    seed.ready ? compareStudies(index, seed.terms) : undefined,
  );
  const [selected, select] = useState<ConceptStudy>();
  const [view, setView] = useState('cxPapers');
  const [focus, changeFocus] = useState<GraphFocus>({ folded: [] });
  const title = useId();
  const tabs = useId();
  const content = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const lookup = article && dossier.access?.find((item) => item.title === article);
  if (article && !lookup) throw new Error('Unresolved connection destination');
  useLayoutEffect(() => {
    if (content.current) content.current.scrollTop = 0;
    if (document.activeElement?.getAttribute('role') !== 'tab')
      heading.current?.focus({ preventScroll: true });
  }, [result, view]);
  const run = () => {
    const comparison = compareStudies(index, chosen);
    select(comparison.first);
    setResult(comparison);
    changeFocus({ folded: [] });
    setView('cxPapers');
  };
  return (
    <>
      <Dialog
        open
        fullWidth
        maxWidth="sm"
        fullScreen={small}
        aria-labelledby={title}
        onClose={close}
        slotProps={{ paper: small ? { sx: { borderRadius: 0 } } : undefined }}
      >
        <Stack
          direction="row"
          alignItems="center"
          gap={1}
          sx={{ minHeight: 62, px: 1.5, py: 0.75 }}
        >
          <IconButton
            aria-label={t('lookupBack')}
            onClick={close}
            sx={{ minHeight: 44, minWidth: 44 }}
          >
            <Back />
          </IconButton>
          <Typography
            id={title}
            component="h2"
            ref={heading}
            tabIndex={-1}
            fontSize={19}
            fontWeight={700}
            lineHeight={1.25}
            flex={1}
            sx={{ outline: 'none' }}
          >
            {t(result ? 'cxTitle' : 'cxOpen')}
          </Typography>
          {result && (
            <Button sx={{ minHeight: 44 }} onClick={() => setResult(undefined)}>
              {t('cxEdit')}
            </Button>
          )}
        </Stack>
        <Divider />
        <DialogContent
          ref={content}
          sx={{ px: { xs: 2, sm: 3 }, pt: result ? 0 : 1.75, pb: 3, overflowWrap: 'anywhere' }}
        >
          {!result ? (
            <Stack gap={1}>
              <Typography variant="body2" fontWeight={700} color="warning.main">
                {t('sim')}
              </Typography>
              <Typography lineHeight={1.5}>{t('cxIntro')}</Typography>
              {!!seed.unmatched.length && (
                <Typography variant="body2" role="status">
                  {t('cxIgnored', { terms: seed.unmatched.join(' · ') })}
                </Typography>
              )}
              <Stack role="group" aria-label={t('cxTerms')} divider={<Divider />}>
                {index.terms.map(({ label }) => (
                  <FormControlLabel
                    key={label}
                    sx={{
                      m: 0,
                      py: 0.75,
                      minHeight: 56,
                      '& .MuiFormControlLabel-label': { fontWeight: 600 },
                    }}
                    control={
                      <Checkbox
                        checked={chosen.includes(label)}
                        onChange={(_, checked) =>
                          setChosen(
                            checked ? [...chosen, label] : chosen.filter((id) => id !== label),
                          )
                        }
                        sx={{ ml: -1 }}
                      />
                    }
                    label={t(label)}
                  />
                ))}
              </Stack>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                flexWrap="wrap"
              >
                <Button sx={{ minHeight: 44 }} onClick={() => setChosen(index.example)}>
                  {t('cxExample', { n: index.example.length })}
                </Button>
                <Button
                  sx={{ minHeight: 44 }}
                  disabled={!chosen.length}
                  onClick={() => setChosen([])}
                >
                  {t('cxClear')}
                </Button>
              </Stack>
            </Stack>
          ) : (
            <>
              <Tabs
                value={view}
                onChange={(_, next) => setView(next)}
                variant="fullWidth"
                aria-label={t('cxTitle')}
                sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}
              >
                {['cxPapers', 'cxLinks', 'cgTab'].map((key) => (
                  <Tab
                    key={key}
                    label={t(key)}
                    value={key}
                    id={tabs + key}
                    aria-controls={tabs + '-panel'}
                    sx={{ px: 0.25, minWidth: 0, fontSize: { xs: 13, sm: 14 }, lineHeight: 1.2 }}
                  />
                ))}
              </Tabs>
              <Box role="tabpanel" id={tabs + '-panel'} aria-labelledby={tabs + view}>
                {view === 'cgTab' ? (
                  <ObservationGraph
                    topics={result.topics}
                    compareTopics={compareTopics}
                    active={selected ?? result.first}
                    select={select}
                    focus={focus}
                    changeFocus={changeFocus}
                    openArticle={openArticle}
                    openMatrix={() => setView('cxPapers')}
                  />
                ) : view === 'cxLinks' ? (
                  <Stack gap={2}>
                    <Typography fontWeight={700} lineHeight={1.4}>
                      {t(result.connections.length ? 'cxLinkIntro' : 'cxNoLinks')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t('cxLinkLimit')}
                    </Typography>
                    <Stack gap={2} divider={<Divider />}>
                      {result.connections.map((route) => (
                        <Connection
                          key={route.via}
                          route={route}
                          terms={result.terms}
                          open={() => openArticle(route.destination)}
                          inspect={(study) => {
                            select(study);
                            changeFocus({ topic: route.via, folded: [] });
                            setView('cxPapers');
                          }}
                        />
                      ))}
                    </Stack>
                  </Stack>
                ) : (
                  <StudyMatrix
                    result={result}
                    active={selected ?? result.first}
                    select={(study) => {
                      select(study);
                      changeFocus({
                        ...focus,
                        folded: focus.folded.filter((group) => !study.groups.includes(group)),
                      });
                    }}
                  />
                )}
              </Box>
            </>
          )}
        </DialogContent>
        {!result && (
          <DialogActions sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: 'divider' }}>
            <Button
              fullWidth
              variant="contained"
              sx={{ minHeight: 48 }}
              disabled={chosen.length < 2}
              onClick={run}
            >
              {t(chosen.length < 2 ? 'cxNeed' : 'cxCompareCount', { n: chosen.length })}
            </Button>
          </DialogActions>
        )}
      </Dialog>
      {lookup && <TopicDossier dossier={dossier} lookup={lookup} close={close} openMap={openMap} />}
    </>
  );
}
