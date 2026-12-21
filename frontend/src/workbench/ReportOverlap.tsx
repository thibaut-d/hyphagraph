import { useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import Check from '@mui/icons-material/CheckCircleRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import Next from '@mui/icons-material/ArrowForwardRounded';
import Compare from '@mui/icons-material/CompareArrowsRounded';
import { StatusBadge } from '../components/ui';
import { useCopy } from './useCopy';
import type { ReportRoster, ReviewMap } from './model';
import { paperKey, reportCoverage, reportLabel, reportUrl, type CoverageItem } from './reportSets';
import type { ReadingProps } from './Reading';

type Props = Pick<ReadingProps, 'q'> & Partial<Pick<ReadingProps, 'selection' | 'change'>>;
type CheckMap = ReviewMap & { overlapRoster: ReportRoster };
type Collection = ReturnType<typeof reportCoverage>;
type Filter = 'shared' | 'different' | 'articles';

export function RosterLink({ roster }: { roster: ReportRoster }) {
  const { t } = useCopy();
  return (
    <Link
      href={roster.url}
      target="_blank"
      rel="noopener noreferrer"
      hrefLang="en"
      variant="body2"
      sx={{
        display: 'inline-flex',
        gap: 0.5,
        minHeight: 44,
        alignItems: 'center',
        fontWeight: 700,
      }}
    >
      {roster.author} ({roster.year}) · {t(roster.locator)} <Open sx={{ fontSize: 16 }} />
    </Link>
  );
}

function Calculation({
  coverage,
  rosters,
  map,
}: {
  coverage: Collection;
  rosters: ReportRoster[];
  map: CheckMap;
}) {
  const { t } = useCopy();
  return (
    <Stack gap={2}>
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t('ovMethod')}
      </Typography>
      <Typography>{t('ovOneLine')}</Typography>
      <Stack divider={<Divider />}>
        {rosters.map((r) => (
          <Stack key={r.url} direction="row" justifyContent="space-between" alignItems="center">
            <RosterLink roster={r} />
            <Typography fontWeight={700}>{r.rows.length}</Typography>
          </Stack>
        ))}
      </Stack>
      <Stack gap={0.85} sx={{ p: 2, bgcolor: 'background.default', borderRadius: 2 }}>
        <Typography fontSize={20} fontWeight={700}>
          {coverage.uses} − {coverage.repeats} = {coverage.articles.length}
        </Typography>
        <Typography>
          {t('ovFormula', {
            uses: coverage.uses,
            repeats: coverage.repeats,
            papers: coverage.articles.length,
          })}
        </Typography>
      </Stack>
      <Typography>{t('ovIdentity')}</Typography>
      <Typography>{t('ovBoundaries')}</Typography>
      {rosters.includes(map.overlapRoster) && <Typography>{t('ovThird')}</Typography>}
      <Typography color="text.secondary" variant="body2">
        {t('ovOverview')}
      </Typography>
    </Stack>
  );
}

export function PaperDetail({
  item,
  rosters,
  map,
}: {
  item: CoverageItem;
  rosters: ReportRoster[];
  map: ReviewMap;
}) {
  const { t } = useCopy();
  const { report, occurrences, varies } = item;
  const containsZhang = occurrences.some((o) => o.roster === map.analyses[1]);
  return (
    <Stack gap={1.6}>
      <Stack gap={0.7}>
        <StatusBadge
          tone={varies ? 'warning' : 'info'}
          label={t(varies ? 'ovVary' : occurrences.length > 1 ? 'ovSame' : 'ovSingle')}
        />
        <Typography component="h3" variant="h5" fontWeight={700}>
          {reportLabel(report)}
        </Typography>
        <Typography>{t('ovUsed', { n: occurrences.length, total: rosters.length })}</Typography>
      </Stack>
      <Box
        component="table"
        sx={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
          '& td,& th': { py: 1.35, px: 0.5, borderBottom: 1, borderColor: 'divider' },
          '& th:first-of-type': { textAlign: 'left' },
          '& thead': { fontSize: 13, color: 'text.secondary' },
          '& tbody td': { fontWeight: 700 },
          '& tbody th': { fontSize: 14 },
        }}
      >
        <caption style={{ textAlign: 'left', fontWeight: 700 }}>{t('analyzedByArm')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('analysisLabel')}</th>
            <th scope="col">{t('intervention')}</th>
            <th scope="col">{t('controlGroup')}</th>
          </tr>
        </thead>
        <tbody>
          {rosters.map((roster) => {
            const row = occurrences.find((o) => o.roster === roster)?.row;
            return (
              <tr key={roster.url}>
                <th scope="row">
                  {roster.author} {roster.year}
                </th>
                {row ? (
                  <>
                    <td>{row.intervention}</td>
                    <td>{row.control}</td>
                  </>
                ) : (
                  <td colSpan={2}>{t('ovAbsent')}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </Box>
      {'pmid' in report && report.comparisonNote && containsZhang && (
        <Typography>{t(report.comparisonNote)}</Typography>
      )}
      <Typography color="text.secondary" variant="body2">
        {t(varies ? 'ovCheck' : occurrences.length > 1 ? 'ovNoProof' : 'ovSingleHint')}
      </Typography>
      <Divider />
      <Stack alignItems="flex-start">
        <Link
          href={'pmid' in report ? reportUrl(report) : 'https://doi.org/' + report.doi}
          hrefLang="en"
          target="_blank"
          rel="noopener noreferrer"
          fontWeight={700}
          sx={{ display: 'inline-flex', gap: 0.5, alignItems: 'center', minHeight: 44 }}
        >
          {t('primaryReport')} · {paperKey(report).replace(':', ' ')} <Open fontSize="small" />
        </Link>
        {occurrences.map((o) => (
          <RosterLink key={o.roster.url} roster={o.roster} />
        ))}
      </Stack>
    </Stack>
  );
}

function Matrix({
  coverage,
  rosters,
  filter,
  choose,
  inspect,
  active,
}: {
  coverage: Collection;
  rosters: ReportRoster[];
  filter: Filter;
  choose: (filter: Filter) => void;
  inspect: (id: string) => void;
  active?: string;
}) {
  const { t } = useCopy();
  const layout = {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.8fr) repeat(' + rosters.length + ', minmax(0,1fr))',
    alignItems: 'center',
    textAlign: 'center',
  };
  const rows = [...coverage[filter]].sort(
    (a, b) => b.occurrences.length - a.occurrences.length || a.report.year - b.report.year,
  );
  return (
    <Stack gap={1.25}>
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={filter}
        onChange={(_, key) => {
          if (key) choose(key);
        }}
        aria-label={t('ovFilter')}
        size="small"
        sx={{
          '& button': { px: 0.25, minHeight: 44, fontSize: 13, lineHeight: 1.25 },
          '& .Mui-selected': { color: 'primary.main' },
        }}
      >
        {(['shared', 'different', 'articles'] as const).map((f) => (
          <ToggleButton key={f} value={f}>
            {t('ovFilter_' + f, { n: coverage[f].length })}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography variant="body2" color="text.secondary">
        {t(filter === 'different' ? 'ovDiffHint' : 'ovHint')}
      </Typography>
      <Stack divider={<Divider />}>
        <Box
          sx={{
            ...layout,
            position: 'sticky',
            top: 0,
            zIndex: 1,
            bgcolor: 'background.paper',
            py: 0.75,
            color: 'text.secondary',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          <Box sx={{ textAlign: 'left' }}>{t('ovPaper')}</Box>
          {rosters.map((r) => (
            <Box key={r.url}>{r.author}</Box>
          ))}
        </Box>
        {rows.map((item) => (
          <ButtonBase
            key={item.key}
            autoFocus={active === item.key}
            aria-label={[
              reportLabel(item.report),
              ...item.occurrences.map((o) => o.roster.author),
              ...(item.varies ? [t('ovVary')] : []),
            ].join(' · ')}
            aria-current={active === item.key ? 'true' : undefined}
            onClick={() => inspect(item.key)}
            sx={{
              ...layout,
              minHeight: 49,
              scrollMarginTop: 44,
              py: 0.9,
              width: '100%',
              borderRadius: 1,
              '&:hover,&[aria-current="true"]': { bgcolor: 'background.default' },
              '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
            }}
          >
            <Typography
              component="span"
              fontSize={14}
              textAlign="left"
              fontWeight={700}
              lineHeight={1.35}
            >
              {item.report.author} {item.report.year}
            </Typography>
            {rosters.map((roster) => (
              <Box
                key={roster.url}
                component="span"
                sx={{ display: 'flex', justifyContent: 'center', color: 'text.secondary' }}
              >
                {item.occurrences.some((o) => o.roster === roster) ? (
                  <Check fontSize="small" color="primary" />
                ) : (
                  '—'
                )}
              </Box>
            ))}
          </ButtonBase>
        ))}
        {!rows.length && (
          <Typography py={2} variant="body2" role="status">
            {t('ovNone')}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}

function OverlapDialog({
  q,
  map,
  selection,
  change,
  close,
}: { map: CheckMap; close: () => void } & Props) {
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const all: ReportRoster[] = [...map.analyses, map.overlapRoster];
  const [excluded, setExcluded] = useState<string>();
  const rosters = all.filter((r) => r.url !== excluded);
  const coverage = reportCoverage(rosters);
  const omitted = all.find((r) => r.url === excluded);
  const subset = omitted && rosters.find((r) => r.rows.length === coverage.shared.length);
  const other = subset && rosters.find((r) => r !== subset);
  const initial = selection?.reportId ? 'PMID:' + selection.reportId : undefined;
  const [filter, setFilter] = useState<Filter>(
    initial && !coverage.shared.some((a) => a.key === initial) ? 'articles' : 'shared',
  );
  const [highlight, setHighlight] = useState(initial);
  const [detail, setDetail] = useState(initial);
  const [method, setMethod] = useState(false);
  const item = coverage.articles.find((a) => a.key === detail);
  const target = item && map.analyses.filter((a) => item.occurrences.some((o) => o.roster === a));
  const analysis = target?.find((a) => a.assertion === selection?.focus) ?? target?.[0];
  function back() {
    setDetail(undefined);
    setMethod(false);
  }
  function navigate() {
    if (!change || !analysis || !item || !('pmid' in item.report))
      throw new Error('Unmapped publication');
    const focus = analysis.assertion;
    close();
    change(
      {
        reading: 'hyper',
        reviewLayer: 'reports',
        compareReports: true,
        focus,
        reportId: item.report.pmid,
        participant: undefined,
        node: q.branches.find((b) => b.id === focus)!.term.name,
      },
      true,
    );
  }
  const canOpen = !!change && !!analysis;
  const returnToList = method || (!!item && !canOpen);
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby="overlap-heading"
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 44 },
        '& .MuiIconButton-root': { width: 44, height: 44 },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2.25, py: 1.25 }}>
        <Stack direction="row" alignItems="center" gap={1}>
          {(method || item) && (
            <IconButton aria-label={t('back')} edge="start" onClick={back}>
              <Back />
            </IconButton>
          )}
          <Stack flex={1} gap={0.25}>
            <Typography variant="body2" fontWeight={700} color="primary">
              {t('ovContext')}
            </Typography>
            <Typography
              id="overlap-heading"
              component="h2"
              fontSize={19}
              fontWeight={700}
              lineHeight={1.3}
            >
              {t('ovTitle')}
            </Typography>
          </Stack>
          <IconButton aria-label={t('close')} edge="end" onClick={close}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent
        key={method ? 'calc' : (detail ?? 'map')}
        dividers
        sx={{ p: { xs: 2.1, sm: 3 } }}
      >
        {method ? (
          <Calculation coverage={coverage} rosters={rosters} map={map} />
        ) : item ? (
          <PaperDetail item={item} rosters={rosters} map={map} />
        ) : (
          <Stack gap={1.65}>
            <Stack gap={0.75} aria-live="polite">
              <Typography component="h3" fontSize={21} fontWeight={700} lineHeight={1.3}>
                {t('ovCount', { n: coverage.articles.length, uses: coverage.uses })}
              </Typography>
              <Typography>
                {subset && other
                  ? t('ovNested', {
                      shared: coverage.shared.length,
                      source: subset.author,
                      other: other.author,
                    })
                  : t(omitted ? 'ovPair' : 'ovThree', {
                      shared: coverage.shared.length,
                      common: coverage.common.length,
                    })}
              </Typography>
              <Typography variant="body2">{t('ovScope')}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t('ovOverview')}
              </Typography>
            </Stack>
            <Stack gap={0.75}>
              <Typography variant="body2" color="text.secondary">
                {omitted ? t('ovRestore', { name: omitted.author }) : t('ovPick')}
              </Typography>
              <Stack direction="row" gap={0.8} role="group" aria-label={t('ovChoose')}>
                {all.map((r) => {
                  const active = excluded !== r.url;
                  return (
                    <Button
                      key={r.url}
                      aria-label={r.author + ' ' + r.year}
                      aria-pressed={active}
                      variant={active ? 'contained' : 'outlined'}
                      onClick={() => {
                        setExcluded(active ? r.url : undefined);
                        setFilter('shared');
                      }}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        px: 0.25,
                        py: 0.7,
                        flexDirection: 'column',
                        lineHeight: 1.25,
                      }}
                    >
                      {r.author}
                      <Typography component="span" fontSize={12}>
                        {r.year}
                      </Typography>
                    </Button>
                  );
                })}
              </Stack>
            </Stack>
            <Matrix
              coverage={coverage}
              rosters={rosters}
              filter={filter}
              choose={setFilter}
              inspect={(id) => {
                setHighlight(id);
                setDetail(id);
              }}
              active={highlight}
            />
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 2.1, pt: 1.5, pb: 'calc(12px + env(safe-area-inset-bottom))' }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={returnToList && <Back />}
          endIcon={!returnToList && <Next />}
          onClick={returnToList ? back : item ? navigate : () => setMethod(true)}
        >
          {t(returnToList ? 'ovBack' : item ? 'ovGoGraph' : 'ovMethodButton')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ReportOverlap({
  practitioner = false,
  ...props
}: Props & { practitioner?: boolean }) {
  const { t } = useCopy();
  const [open, setOpen] = useState(false);
  const map = props.q.reviewMap;
  if (!map?.overlapRoster) return null;
  return (
    <Stack gap={0.3}>
      {practitioner && (
        <Typography color="text.secondary" variant="body2">
          {t('ovPractitioner')}
        </Typography>
      )}
      <Button
        variant={practitioner ? 'text' : 'outlined'}
        aria-haspopup="dialog"
        startIcon={<Compare />}
        sx={{ alignSelf: 'start', minHeight: 44, px: practitioner ? 0.75 : 1.6, textAlign: 'left' }}
        onClick={() => setOpen(true)}
      >
        {t(practitioner ? 'ovWhy' : 'ovCompare')}
      </Button>
      {open && (
        <OverlapDialog
          {...props}
          map={{ ...map, overlapRoster: map.overlapRoster }}
          close={() => setOpen(false)}
        />
      )}
    </Stack>
  );
}
