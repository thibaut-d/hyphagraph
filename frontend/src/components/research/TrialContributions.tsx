import { Box, Divider, Link, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { PrimaryReportButton } from './PrimaryReportButton';
import { candidates, citationFor, type Plot, type PlotRow } from './contributions';

const disclosure = {
  cursor: 'pointer',
  color: 'primary.main',
  fontSize: 15,
  fontWeight: 700,
  py: 1.4,
  minHeight: 44,
};

function Trial({ plot, row, side }: { plot: Plot; row: PlotRow; side?: string }) {
  const { t, i18n } = useTranslation();
  const fmt = new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const pct = fmt.format(row.weight) + ' %';
  const report = citationFor(plot, row);
  const url = report?.pmid
    ? 'https://pubmed.ncbi.nlm.nih.gov/' + report.pmid + '/'
    : report?.doi
      ? 'https://doi.org/' + report.doi
      : undefined;
  return (
    <Stack gap={0.45} py={1.5} sx={{ fontVariantNumeric: 'tabular-nums' }}>
      <Stack direction="row" gap={1} alignItems="baseline" justifyContent="space-between">
        <Typography fontSize={15} fontWeight={700}>
          {side
            ? side +
              ' · ' +
              (plot.kind === 'short'
                ? t('plots.jin')
                : t('plots.ye', { period: plot.timeframe?.split(' ')[0] }))
            : row.label}
        </Typography>
        <Typography fontSize={15} fontWeight={700} color="primary" whiteSpace="nowrap">
          {pct}
        </Typography>
      </Stack>
      <Typography variant="body2">
        SMD {fmt.format(row.smd)} [{fmt.format(row.lower)} ; {fmt.format(row.upper)}]
      </Typography>
      {row.arms && (
        <Typography variant="body2">
          {t('plots.arms', { n: row.arms[0], m: row.arms[1] })}
        </Typography>
      )}
      {row.control && (
        <Typography variant="body2">
          {t('compare.comparator')} · {t('plots.controls.' + row.control)}
        </Typography>
      )}
      {row.table && (
        <Typography variant="body2">
          {t('plots.possibleTable')} ·{' '}
          <span style={{ whiteSpace: 'nowrap' }}>
            {row.table[0]} / {row.table[1]}
          </span>{' '}
          · {t('plots.controls.' + row.table[2])}
        </Typography>
      )}
      {plot.kind === 'duration' && row.ref === 20 && (
        <Typography variant="body2">{t('plots.durationMismatch')}</Typography>
      )}
      {report ? (
        <Typography variant="body2" color="text.secondary">
          {url ? (
            <Link target="_blank" rel="noopener noreferrer" href={url}>
              {t('overlap.ref', { n: report.ref })}
            </Link>
          ) : (
            t('overlap.ref', { n: report.ref })
          )}
          {plot.kind === 'duration' && ' · ' + t('plots.provisional')}
        </Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t('plots.unlinked')}
        </Typography>
      )}
    </Stack>
  );
}

function Analysis({ plot, side }: { plot?: Plot; side: string }) {
  const { t } = useTranslation();
  if (!plot)
    return (
      <Typography variant="body2">
        {side} · {t('plots.unavailable')}
      </Typography>
    );
  const short = plot.kind === 'short';
  const n = plot.rows.reduce((sum, r) => sum + (r.arms ? r.arms[0] + r.arms[1] : 0), 0);
  return (
    <Stack gap={0.7}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1}>
        <Typography component="h3" fontSize={16} fontWeight={700}>
          {side} · {t('plots.' + plot.kind, { period: plot.timeframe?.split(' ')[0] })}
        </Typography>
        <Link
          href={plot.url}
          target="_blank"
          rel="noopener noreferrer"
          fontSize={14}
          fontWeight={700}
          whiteSpace="nowrap"
        >
          {t('plots.fig', { id: plot.figure })}
        </Link>
      </Stack>
      {plot.kind === 'network' ? (
        <Typography variant="body2">{t('plots.indirect')}</Typography>
      ) : (
        <>
          {short && (
            <>
              <Typography variant="body2">{t('plots.sample', { n })}</Typography>
              <Typography variant="body2">{t('plots.targino')}</Typography>
            </>
          )}
          {!short && <Typography variant="body2">{t('plots.subgroup')}</Typography>}
          <Box component="details">
            <Box component="summary" sx={disclosure}>
              {t('plots.open', { n: plot.rows.length })}
            </Box>
            <Typography variant="body2" color="text.secondary">
              {t('plots.legend')} {short && t('plots.interval')}
            </Typography>
            <Stack divider={<Divider />}>
              {plot.rows.map((row) => (
                <Trial key={row.label} plot={plot} row={row} />
              ))}
            </Stack>
          </Box>
        </>
      )}
    </Stack>
  );
}

export function Contributions({ a, b }: { a?: Plot; b?: Plot }) {
  const { t } = useTranslation();
  const possible = candidates(a, b);
  return (
    <Stack gap={1.75} divider={<Divider />}>
      {possible && a && b && (
        <Stack gap={0.5} sx={{ bgcolor: 'action.hover', borderRadius: 2, px: 1.5, py: 1 }}>
          <Typography component="h3" fontSize={16} fontWeight={700}>
            {t('plots.cross')}
          </Typography>
          <Typography variant="body2">
            {t(possible.length ? 'plots.check' : 'plots.unknown')}
          </Typography>
          {possible.map(({ left, right }) => (
            <Box key={left.label} component="details">
              <Box component="summary" sx={disclosure}>
                {left.label}
              </Box>
              <PrimaryReportButton a={a} b={b} left={left} right={right} />
              <Typography variant="body2">{t('plots.denominator')}</Typography>
              <Trial plot={a} row={left} side="A" />
              <Divider />
              <Trial plot={b} row={right} side="B" />
            </Box>
          ))}
        </Stack>
      )}
      <Analysis plot={a} side="A" />
      <Analysis plot={b} side="B" />
    </Stack>
  );
}
