import {
  alpha,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Link,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import OpenInNew from '@mui/icons-material/OpenInNewRounded';
import { evidenceFor, type Report, type ReviewMap } from './model';
import { Citation } from './Provenance';
import {
  findingsForReport,
  differentArms,
  groupFor,
  includedRow,
  reportLabel,
  reportSets,
  reportUrl,
} from './reportSets';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';

type Props = ReadingProps & { map: ReviewMap; list: boolean; openReport: (report: Report) => void };
type DetailProps = Pick<Props, 'map' | 'q'> & {
  focus: string;
  report: Report;
  close: () => void;
  trace: () => void;
};

export function ReportDetail({ q, map, focus, report, close, trace }: DetailProps) {
  const { t } = useCopy();
  const ids = findingsForReport(map, focus, report);
  const matches = map.analyses.flatMap((analysis) => {
    if (!ids.includes(analysis.assertion)) return [];
    const row = includedRow(analysis, report);
    return row ? [{ analysis, row }] : [];
  });
  const varies = differentArms(matches.map((m) => m.row));
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="xs"
      aria-labelledby="report-title"
      sx={{
        '& .MuiDialog-container': { alignItems: { xs: 'flex-end', sm: 'center' } },
        '& .MuiDialog-paper': {
          m: { xs: 0, sm: 4 },
          width: { xs: '100%', sm: 'calc(100% - 64px)' },
          maxHeight: '92dvh',
          borderRadius: { xs: '22px 22px 0 0', sm: 2 },
        },
      }}
    >
      <DialogTitle id="report-title">
        {reportLabel(report)}
        <Typography component="span" display="block" variant="body2" color="text.secondary">
          {t(q.conditions[0].name)} · {t(q.scope)}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack gap={1.5}>
          {!matches.length ? (
            <>
              <Typography fontWeight={700}>{t(groupFor(map, focus).label)}</Typography>
              <Typography>{t('bibliographyOnly')}</Typography>
              {ids.map((id) => {
                const { source } = evidenceFor(q, id);
                return (
                  <Link
                    key={id}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minHeight: 44 }}
                  >
                    {id} · {t(q.branches.find((b) => b.id === id)!.term.name)} ·{' '}
                    {t(source.locator!)}
                    <OpenInNew fontSize="small" />
                  </Link>
                );
              })}
            </>
          ) : (
            <>
              <Typography lineHeight={1.5}>
                {t(matches.length === 1 ? 'singleReport' : varies ? 'differentArms' : 'equalArms')}
              </Typography>
              <Box
                component="table"
                sx={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: 14,
                  '& th, & td': { py: 1, px: 0.5, borderBottom: 1, borderColor: 'divider' },
                  '& th:first-of-type': { textAlign: 'left', textWrap: 'balance' },
                  '& tr[aria-current="true"]': {
                    bgcolor: 'background.default',
                    color: 'primary.main',
                  },
                  '& thead': { color: 'text.secondary' },
                  '& tbody td': { fontSize: 17, fontWeight: 700 },
                }}
              >
                <caption style={{ textAlign: 'left', fontWeight: 700 }}>
                  {t('analyzedByArm')}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t('analysisLabel')}</th>
                    <th scope="col">{t('intervention')}</th>
                    <th scope="col">{t('controlGroup')}</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map(({ analysis, row }) => (
                    <tr key={analysis.assertion} aria-current={analysis.assertion === focus}>
                      <th scope="row">
                        {analysis.assertion} ·{' '}
                        {t(q.branches.find((b) => b.id === analysis.assertion)!.term.name)}
                      </th>
                      <td>{row.intervention}</td>
                      <td>{row.control}</td>
                    </tr>
                  ))}
                </tbody>
              </Box>
              {report.comparisonNote && (
                <Typography lineHeight={1.5}>{t(report.comparisonNote)}</Typography>
              )}
              {matches.length > 1 && <Typography variant="body2">{t('armCaution')}</Typography>}
              {report.result && !report.comparisonNote && (
                <Typography lineHeight={1.5}>{t(report.result)}</Typography>
              )}
            </>
          )}
          <Stack>
            <Link
              href={reportUrl(report)}
              target="_blank"
              rel="noopener noreferrer"
              sx={{ display: 'flex', gap: 1, alignItems: 'center', minHeight: 44, fontWeight: 700 }}
            >
              {t('primaryReport')} · PubMed <OpenInNew fontSize="small" />
            </Link>
            {matches.map(({ analysis }) => (
              <Link
                key={analysis.assertion}
                href={analysis.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  minHeight: 44,
                  fontSize: 14,
                }}
              >
                {t(q.branches.find((b) => b.id === analysis.assertion)!.term.name)} ·{' '}
                {t(analysis.locator)} <OpenInNew sx={{ fontSize: 16 }} />
              </Link>
            ))}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between', px: 2, flexWrap: 'wrap' }}>
        <Button onClick={trace} sx={{ minHeight: 44 }}>
          {t(ids.length === 1 ? 'traceOne' : 'traceMany', { count: ids.length })} →
        </Button>
        <Button onClick={close} sx={{ minHeight: 44 }}>
          {t('close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// The two backgrounds span adjacent pairs of grid rows. Row two is their shared area.
// In the scoped view the second membership is a subset. Inset its entire outline.
function Outline({
  first,
  color,
  sharedOnly,
}: {
  first: boolean;
  color: string;
  sharedOnly: boolean;
}) {
  return (
    <Box
      sx={{
        gridColumn: 1,
        gridRow: sharedOnly ? '2 / 3' : first ? '1 / 3' : '2 / 4',
        position: 'relative',
        pointerEvents: 'none',
        ml: sharedOnly ? '14px' : first ? '2px' : '9px',
        mr: sharedOnly ? '14px' : first ? '9px' : '2px',
        mt: sharedOnly && first ? '10px' : 0,
        mb: sharedOnly && !first ? '10px' : 0,
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 300"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <path
          data-outline={first ? 'first' : 'second'}
          data-subset={sharedOnly}
          d="M25 5 C90 0 208 8 285 4 Q316 2 317 32 C319 101 313 168 317 258 Q319 295 291 296 C192 300 117 292 30 296 Q2 298 4 269 C7 183 0 99 4 30 Q5 7 25 5Z"
          fill={alpha(color, 0.07)}
          stroke={color}
          strokeWidth={2}
          strokeDasharray={first ? undefined : '6 4'}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </Box>
  );
}

export function ReportDiagram({ q, map, selection: s, change, inspect, list, openReport }: Props) {
  const { t } = useCopy();
  const { palette } = useTheme();
  const focused = map.analyses.find((a) => a.assertion === s.focus);
  const compare = !!s.compareReports;
  const groups = reportSets(map);
  const name = (id: string) => t(q.branches.find((b) => b.id === id)!.term.name);
  const overview = map.overview;
  const colors = [
    palette.primary.main,
    palette.mode === 'dark' ? palette.success.light : palette.success.dark,
  ];

  function tile(report: Report, reviews: string[], wide: boolean) {
    const active = s.reportId === report.pmid;
    return (
      <ButtonBase
        key={report.pmid}
        data-report={report.pmid}
        aria-label={[reportLabel(report), ...reviews].join(' · ')}
        aria-current={active ? 'true' : undefined}
        aria-haspopup="dialog"
        onClick={() => openReport(report)}
        sx={{
          gridColumn: wide ? '1 / -1' : undefined,
          minHeight: 44,
          px: 0.5,
          py: 0.5,
          minWidth: 0,
          borderRadius: 1.25,
          bgcolor: 'background.paper',
          color: active ? 'primary.main' : 'text.primary',
          boxShadow: active
            ? 'inset 0 0 0 2px ' + palette.primary.main
            : '0 2px 6px ' + alpha(palette.text.primary, 0.08),
          fontWeight: 700,
          lineHeight: 1.3,
          fontSize: 'inherit',
          overflowWrap: 'anywhere',
          '&:hover,&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        {reportLabel(report)}
      </ButtonBase>
    );
  }

  if (!focused && overview.assertion !== s.focus) {
    const source = evidenceFor(q, s.focus).source;
    const bibliography = map.bibliography[s.focus];
    return (
      <Stack gap={1.5}>
        {bibliography && (
          <Stack divider={<Divider />}>
            {bibliography.map((r) => {
              const ids = findingsForReport(map, s.focus, r);
              return (
                <ButtonBase
                  key={r.pmid}
                  data-report={r.pmid}
                  aria-haspopup="dialog"
                  onClick={() => openReport(r)}
                  aria-current={r.pmid === s.reportId ? 'true' : undefined}
                  sx={{
                    justifyContent: 'space-between',
                    py: 1,
                    px: 1,
                    gap: 1,
                    minHeight: 52,
                    borderRadius: 1,
                    textAlign: 'left',
                    '&[aria-current="true"]': {
                      bgcolor: 'background.default',
                      color: 'primary.main',
                    },
                    '&:hover,&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                    },
                  }}
                >
                  <Typography component="span" fontWeight={700}>
                    {reportLabel(r)}
                  </Typography>
                  <Typography component="span" variant="body2" color="primary" fontWeight={700}>
                    {ids.join(' · ')} →
                  </Typography>
                </ButtonBase>
              );
            })}
          </Stack>
        )}
        <Typography variant="body2">
          {t(bibliography ? 'bibliographyOnly' : 'unmappedReports')}
        </Typography>
        <Citation source={source} />
        <Button
          sx={{ minHeight: 44, alignSelf: 'start' }}
          variant="outlined"
          startIcon={<Article />}
          onClick={() => inspect(s.focus)}
        >
          {t('readSource')}
        </Button>
        <Link
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ display: 'inline-flex', gap: 1, alignItems: 'center', minHeight: 44 }}
        >
          {t('openPaper')}
          <OpenInNew fontSize="small" />
        </Link>
      </Stack>
    );
  }
  if (!focused) {
    return (
      <Stack gap={1.5}>
        <Typography>{t('overviewScope')}</Typography>
        <Stack gap={1} alignItems="center">
          <Button onClick={() => inspect(s.focus)} endIcon={<Article />} sx={{ minHeight: 44 }}>
            {name(s.focus)}
          </Button>
          <Typography variant="body2">{t('mappedReviews')}</Typography>
          {map.analyses.map((a) => (
            <Button
              key={a.assertion}
              variant="outlined"
              sx={{ minHeight: 44 }}
              onClick={() =>
                change(
                  {
                    focus: a.assertion,
                    node: q.branches.find((b) => b.id === a.assertion)!.term.name,
                  },
                  true,
                )
              }
            >
              {name(a.assertion)} →
            </Button>
          ))}
        </Stack>
        <Link
          href={overview.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ display: 'inline-flex', gap: 1, alignItems: 'center', minHeight: 44 }}
        >
          {t(overview.locator)} <OpenInNew fontSize="small" />
        </Link>
      </Stack>
    );
  }
  return (
    <Stack gap={1.25}>
      {compare && (
        <Typography variant="body2">{t(list ? 'reportListHint' : 'reportHint')}</Typography>
      )}
      <Box role="region" aria-label={t('reportMap')} tabIndex={0} sx={{ overflowX: 'auto' }}>
        <Box
          sx={{
            display: 'grid',
            position: 'relative',
            gridTemplateColumns: 'minmax(0, 1fr)',
            width: list ? '100%' : Math.max(s.zoom, 1) * 100 + '%',
            fontSize: list ? 14 : Math.max(13, 14 * s.zoom),
            mx: 'auto',
          }}
        >
          {!list && (
            <>
              <Outline
                first
                color={colors[0]}
                sharedOnly={!compare && focused !== map.analyses[0]}
              />
              <Outline
                first={false}
                color={colors[1]}
                sharedOnly={!compare && focused !== map.analyses[1]}
              />
            </>
          )}
          {groups.map(({ analyses, reports }, index) => {
            if (!compare && !analyses.includes(focused)) return null;
            const shared = index === 1;
            const analysis = analyses[0];
            const names = analyses.map((a) => name(a.assertion));
            const overlap =
              compare || !shared
                ? t('commonRefs', { count: reports.length })
                : t('alsoInReview', {
                    count: reports.length,
                    review: name(analyses.find((a) => a !== focused)!.assertion),
                  });
            const header = shared ? (
              <Typography
                component="h3"
                fontSize="inherit"
                fontWeight={700}
                textAlign="center"
                sx={{ textWrap: 'balance' }}
              >
                {overlap}
              </Typography>
            ) : (
              <Button
                size="small"
                endIcon={<Article />}
                onClick={() => inspect(analysis.assertion)}
                sx={{
                  minHeight: 44,
                  alignSelf: 'center',
                  fontSize: 'inherit',
                  color: colors[index / 2],
                  textAlign: 'center',
                  py: 0,
                  px: 0.5,
                }}
              >
                {names[0]} · {t('refCount', { count: analysis.rows.length })}
              </Button>
            );
            return (
              <Stack
                key={index}
                sx={{
                  gridColumn: 1,
                  gridRow: index + 1,
                  position: 'relative',
                  // The SVG scales horizontally with zoom. Reserve both the
                  // fixed outline offset and a share of the scaled corner.
                  px: list ? 0 : 'calc(4.5% + 14px)',
                  py: list ? 1 : shared ? '24px' : '14px',
                  gap: shared ? 1 : 0.25,
                }}
              >
                {list ? (
                  <Typography component="h3" fontWeight={700}>
                    {shared ? overlap : t('onlyReview', { review: names[0] })}
                  </Typography>
                ) : (
                  index !== 2 && header
                )}
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: list ? '1fr' : 'repeat(2,minmax(0,1fr))',
                    gap: 0.875,
                  }}
                >
                  {reports.map((r, i) =>
                    tile(r, names, reports.length % 2 === 1 && i === reports.length - 1),
                  )}
                </Box>
                {list ? <Divider /> : index === 2 && header}
              </Stack>
            );
          })}
        </Box>
      </Box>

      <Typography variant="body2">{t('noSum')}</Typography>
      <Button
        variant="outlined"
        onClick={() => change({ reading: 'hyper', compareReports: !compare }, true)}
        sx={{ minHeight: 44, alignSelf: 'start' }}
      >
        {t(compare ? 'selectedOnly' : 'openReportMap')}
      </Button>
      <Divider />
      <Box>
        <Button
          endIcon={<Article />}
          sx={{ px: 0, minHeight: 44, textAlign: 'left' }}
          onClick={() => inspect(overview.assertion)}
        >
          {name(overview.assertion)}
        </Button>
        <Typography variant="body2">{t('overviewScope')}</Typography>
      </Box>
    </Stack>
  );
}
