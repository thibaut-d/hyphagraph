import { Box, Link, Stack, Typography } from '@mui/material';
import type { Assertion, Estimate, PublishedInterval } from './model';
import { useCopy } from './useCopy';
import { countSections, format } from './evidence';

export function CompactEstimate({ estimate: e }: { estimate: PublishedInterval }) {
  const { t, lang } = useCopy();
  return (
    <Stack
      component="span"
      direction="row"
      alignItems="baseline"
      flexWrap="wrap"
      columnGap={1.25}
      sx={{ fontVariantNumeric: 'tabular-nums' }}
    >
      <Typography component="span" fontWeight={700} fontSize={17} color="primary">
        {format(e.value, lang)} {t(e.unit === 'centimetres' ? 'cmShort' : e.unit)}
      </Typography>
      <Typography component="span" variant="body2">
        {t('interval')} [{format(e.lower, lang)}
        {lang === 'fr' ? ' à ' : ' to '}
        {format(e.upper, lang)}]
      </Typography>
    </Stack>
  );
}

export function IntervalMeaning({ estimate: e }: { estimate: PublishedInterval }) {
  const { t } = useCopy();
  const ratio = e.unit === 'riskRatio';
  const baseline = ratio ? 1 : 0;
  const inside = e.lower <= baseline && e.upper >= baseline;
  return (
    <Typography variant="body2">
      {t(ratio ? (inside ? 'oneInside' : 'oneOutside') : inside ? 'zeroInside' : 'zeroOutside')}
    </Typography>
  );
}

export function EstimateText({ estimate: e }: { estimate: Estimate }) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={0.45}>
      <Typography variant="body2">
        {t(
          e.unit === 'riskRatio'
            ? 'ratioLabel'
            : e.unit === 'standardDeviations'
              ? 'standardDifference'
              : 'meanDifference',
        )}
      </Typography>
      <Typography fontWeight={700} fontSize={18}>
        {format(e.value, lang)}{' '}
        {e.unit !== 'riskRatio' &&
          t(e.unit === 'points100' && Math.abs(e.value) === 1 ? 'point100' : e.unit)}
      </Typography>
      <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {t('interval')} [{format(e.lower, lang)}
        {lang === 'fr' ? ' à ' : ' to '}
        {format(e.upper, lang)}]
      </Typography>
      <IntervalMeaning estimate={e} />
    </Stack>
  );
}

export function Sample({ estimate: e }: { estimate: Estimate }) {
  const { t, lang } = useCopy();
  if (typeof e.studies !== 'number') {
    const counts = e.studies;
    return (
      <Stack gap={0.75}>
        <Typography variant="body2">
          {format(e.participants, lang)} {t('participants')}
        </Typography>
        <Box sx={{ pl: 1.5, borderLeft: 3, borderColor: 'warning.main' }}>
          <Typography fontWeight={700}>{t('countConflict')}</Typography>
          <Typography variant="body2">
            {t(counts.plot ? 'harmsConflict' : 'countNote', {
              text: counts.text,
              table: counts.table,
              listed: counts.plot?.listed ?? '',
              nonEstimable: counts.plot?.nonEstimable ?? '',
            })}
          </Typography>
          <Stack direction="row" flexWrap="wrap" columnGap={2}>
            {countSections(counts).map(({ label, url }) => (
              <Link
                key={url}
                variant="body2"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}
              >
                {t(label)}
              </Link>
            ))}
          </Stack>
        </Box>
      </Stack>
    );
  }
  return (
    <Typography variant="body2">
      {e.studies} {t('studies')} · {format(e.participants, lang)} {t('participants')}
    </Typography>
  );
}

export function EstimateDetails({ assertion: a }: { assertion: Assertion }) {
  const { t } = useCopy();
  if (!a.estimate) return null;
  const e = a.estimate;
  return (
    <Stack gap={1.25}>
      <Typography fontWeight={700}>
        {t(e.outcome)} · {t('comparator')} — {t(e.comparator)}
      </Typography>
      <Typography variant="body2">{t(e.time)}</Typography>
      <EstimateText estimate={e} />
      <Sample estimate={e} />
      {e.i2 !== undefined && (
        <Typography variant="body2">
          {t('heterogeneity')} · I² = {e.i2} %
        </Typography>
      )}
    </Stack>
  );
}
