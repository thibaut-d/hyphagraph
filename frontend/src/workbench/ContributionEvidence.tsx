import { useId } from 'react';
import { Box, Button, ButtonBase, Divider, Link, Stack, Typography } from '@mui/material';
import { format } from './evidence';
import Next from '@mui/icons-material/ChevronRightRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import Done from '@mui/icons-material/CheckCircleRounded';
import { StatusBadge } from '../components/ui';
import { CompactEstimate, IntervalMeaning } from './Estimate';
import { PaperDetail, RosterLink } from './ReportOverlap';
import { reportLabel } from './reportSets';
import { useCopy } from './useCopy';
import type { ReviewMap } from './model';
import type { incomingCoverage } from './contributionReview';

type Coverage = ReturnType<typeof incomingCoverage>;
type Props = { map: ReviewMap; data: Coverage };
export function Citation({ url, text }: { url: string; text: string }) {
  return (
    <Link
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      hrefLang="en"
      sx={{
        display: 'inline-flex',
        gap: 0.75,
        alignItems: 'center',
        minHeight: 44,
        fontWeight: 700,
        fontSize: 14,
      }}
    >
      {text} <Open sx={{ fontSize: 17 }} />
    </Link>
  );
}

export function ArticlePanel({ map, data, id }: Props & { id: string }) {
  const { t } = useCopy();
  const addition = data.added.find((p) => p.key === id);
  const item = addition ?? [...data.repeated, ...data.absent].find((p) => p.key === id);
  if (!item) throw new Error('Article outside this comparison');
  const detail = addition?.row.detail;
  if (!detail || !addition) return <PaperDetail item={item} rosters={data.columns} map={map} />;
  return (
    <Stack gap={1.6} alignItems="start">
      <StatusBadge tone="info" label={t('deltaOnly')} />
      <Typography component="h3" variant="h5" fontWeight={700}>
        {reportLabel(item.report)}
      </Typography>
      <Typography>{t(detail.contrast)}</Typography>
      <Stack gap={1} width="100%" sx={{ bgcolor: 'background.default', p: 2, borderRadius: 2 }}>
        <Typography fontWeight={700}>{t('deltaRow')}</Typography>
        <Typography variant="body2">
          {t('deltaArms', { a: addition.row.intervention, b: addition.row.control })}
        </Typography>
        <CompactEstimate estimate={detail.interval} />
        <IntervalMeaning estimate={detail.interval} />
      </Stack>
      <Typography>{t('deltaInterpret')}</Typography>
      <Stack alignItems="start">
        <RosterLink roster={data.incoming} />
        <Citation url={detail.table} text={t('deltaTable')} />
        {'doi' in item.report && (
          <Citation
            url={'https://doi.org/' + item.report.doi}
            text={t('primaryReport') + ' · DOI ' + item.report.doi}
          />
        )}
      </Stack>
    </Stack>
  );
}

// The last two rows belong to the first. They are individual contrasts from
// the same figure, never an independent comparison with the published mean.
function EffectPlot({ data, open }: { data: Coverage; open: (id: string) => void }) {
  const plotId = useId();
  const { lang, t } = useCopy();
  const total = data.review.interval;
  const rows = data.added.map((p) => {
    const effect = p.row.detail?.interval;
    if (!effect || effect.unit !== total.unit) throw new Error('Unmapped or incompatible contrast');
    return { name: reportLabel(p.report), id: p.key, effect };
  });
  const effects = [total, ...rows.map((p) => p.effect)];
  const low = Math.floor(Math.min(0, ...effects.map((e) => e.lower)) * 2) / 2;
  const high = Math.ceil(Math.max(0, ...effects.map((e) => e.upper)) * 2) / 2;
  const x = (value: number) => ((value - low) / (high - low)) * 100 + '%';
  function mark(e: typeof total, summary: boolean) {
    return (
      <Box
        component="span"
        aria-hidden
        sx={{
          position: 'relative',
          display: 'block',
          height: 25,
          mx: 1.75,
          color: summary ? 'primary.main' : 'text.primary',
        }}
      >
        <Box
          component="span"
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: x(0),
            borderLeft: '2px dashed',
            borderColor: 'text.secondary',
          }}
        />
        <Box
          component="span"
          sx={{
            position: 'absolute',
            top: 8,
            height: 10,
            left: x(e.lower),
            right: 100 - ((e.upper - low) / (high - low)) * 100 + '%',
            borderInline: '2px solid currentColor',
            '&:after': {
              content: '""',
              position: 'absolute',
              height: 2,
              top: 4,
              left: 0,
              right: 0,
              bgcolor: 'currentColor',
            },
          }}
        />
        <Box
          component="span"
          sx={{
            position: 'absolute',
            top: 8,
            height: 10,
            width: 10,
            left: x(e.value),
            transform: summary ? 'translateX(-50%) rotate(45deg)' : 'translateX(-50%)',
            borderRadius: summary ? 0 : '50%',
            bgcolor: 'currentColor',
          }}
        />
      </Box>
    );
  }
  const line = (name: string, e: typeof total, summary: boolean, description?: string) => (
    <Stack component="span" gap={0.25} width="100%">
      <Stack
        component="span"
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        columnGap={0.8}
      >
        <Typography component="span" fontSize={14} color="primary" fontWeight={700}>
          {name}
          {!summary && <Next sx={{ fontSize: 16, verticalAlign: 'middle' }} />}
        </Typography>
        <Typography
          id={description}
          component="span"
          fontSize={14}
          color="text.primary"
          fontWeight={summary ? 700 : 500}
        >
          {format(e.value, lang)} [{format(e.lower, lang)}
          {lang === 'fr' ? ' à ' : ' to '}
          {format(e.upper, lang)}]
        </Typography>
      </Stack>
      {mark(e, summary)}
    </Stack>
  );
  return (
    <Stack
      component="figure"
      gap={0.6}
      sx={{
        m: 0,
        bgcolor: 'background.default',
        p: 1.5,
        borderRadius: 2,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <Typography component="figcaption" variant="body2" color="text.secondary">
        {t('deltaAxis')}
      </Typography>
      <Box
        aria-hidden
        sx={{ position: 'relative', height: 22, mx: 1.75, fontSize: 13, color: 'text.secondary' }}
      >
        {[low, 0, high].map((value) => (
          <Box
            component="span"
            key={value}
            sx={{
              position: 'absolute',
              left: x(value),
              transform: 'translateX(-50%)',
              whiteSpace: 'nowrap',
            }}
          >
            {format(value, lang)}
          </Box>
        ))}
      </Box>
      {line(t('deltaTotal', { n: data.incoming.rows.length }), total, true)}
      <Divider />
      {rows.map((r, i) => (
        <ButtonBase
          key={r.id}
          aria-label={t('deltaOpen', { name: r.name })}
          aria-describedby={plotId + i}
          onClick={() => open(r.id)}
          sx={{
            textAlign: 'left',
            minHeight: 50,
            borderRadius: 1,
            '&:hover': { bgcolor: 'action.hover' },
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          {line(r.name, r.effect, false, plotId + i)}
        </ButtonBase>
      ))}
    </Stack>
  );
}

export function ReviewEstimate({ map, data, open }: Props & { open: (id: string) => void }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.4}>
      <Typography component="h3" variant="h6">
        {t('deltaPooled')}
      </Typography>
      <Typography>{t('deltaPoolScope', { n: data.incoming.rows.length })}</Typography>
      <EffectPlot data={data} open={open} />
      <Typography variant="body2" color="text.secondary">
        {t('deltaVariation', { i: data.review.i2 })}
      </Typography>
      <Typography>{t('deltaPoolLimit')}</Typography>
      <RosterLink roster={data.incoming} />
      <Divider />
      <Typography component="h3" variant="h6">
        {t('deltaAlready')}
      </Typography>
      <Typography>{t('deltaOverview')}</Typography>
      <Citation
        url={map.overview.url}
        text={'Araya-Quintanilla (2024) · ' + t(map.overview.locator)}
      />
    </Stack>
  );
}

export function ContributionEvidence({
  data,
  map,
  open,
  examined,
}: Props & { open: (id: string) => void; examined?: Set<string> }) {
  const { t } = useCopy();
  const { incoming, added, repeated, different, absent, additionalByColumn } = data;
  const n = incoming.rows.length;
  const list = (items: typeof repeated) =>
    items.map((p) => (
      <Button
        key={p.key}
        onClick={() => open(p.key)}
        endIcon={examined?.has(p.key) ? <Done color="success" /> : <Next />}
        aria-label={reportLabel(p.report)}
        sx={{ justifyContent: 'space-between', py: 1.35, pl: 0, pr: 1, minHeight: 48, gap: 0.7 }}
      >
        <Typography component="span" fontWeight={700}>
          {reportLabel(p.report)}
        </Typography>
        {examined?.has(p.key) && (
          <Typography component="span" variant="body2" color="text.secondary" ml="auto">
            {t('deltaRead')}
          </Typography>
        )}
      </Button>
    ));
  return (
    <Stack gap={2}>
      <Stack gap={0.8}>
        <Typography component="h3" fontSize={21} fontWeight={700} lineHeight={1.25}>
          {t('deltaHeadline', { n, added: added.length })}
        </Typography>
        <Typography>{t('deltaBaseline')}</Typography>
        <Box
          aria-hidden
          sx={{
            display: 'flex',
            height: 12,
            gap: 0.4,
            borderRadius: 2,
            overflow: 'hidden',
            my: 0.7,
          }}
        >
          <Box flex={repeated.length} bgcolor="primary.main" />
          <Box flex={added.length} bgcolor="success.main" />
        </Box>
        <Stack direction="row" flexWrap="wrap" gap={1.5} justifyContent="space-between">
          <Typography fontWeight={700} color="primary">
            {t('deltaReused', { n: repeated.length })}
          </Typography>
          <Typography fontWeight={700}>{t('deltaExtra', { n: added.length })}</Typography>
        </Stack>
        <Typography color="text.secondary" variant="body2">
          {t('deltaCaveat')}
        </Typography>
      </Stack>
      <Stack>
        <Typography variant="h6" component="h3">
          {t('deltaWhich')}
        </Typography>
        <Stack divider={<Divider />}>{list(added)}</Stack>
      </Stack>
      <Stack gap={0.75}>
        <Typography component="h3" fontSize={17} fontWeight={700}>
          {t('deltaAlready')}
        </Typography>
        <Typography>{t('deltaScope')}</Typography>
        <Citation
          url={map.overview.url}
          text={'Araya-Quintanilla (2024) · ' + t(map.overview.locator)}
        />
      </Stack>
      <Stack divider={<Divider />}>
        <Box component="details">
          <summary>{t('deltaDiscrepancies', { n: different.length })}</summary>
          <Typography variant="body2">{t('deltaSizes')}</Typography>
          <Stack>{list(different)}</Stack>
        </Box>
        <Box component="details">
          <summary>{t('deltaVerify')}</summary>
          <Stack gap={0.75}>
            {additionalByColumn.map(({ roster, additional }) => (
              <Box key={roster.url}>
                <RosterLink roster={roster} />
                <Typography variant="body2">
                  {t('deltaVs', { n: additional.length, author: roster.author })}
                </Typography>
              </Box>
            ))}
            <RosterLink roster={incoming} />
            <Typography fontWeight={700}>{t('deltaIncluded')}</Typography>
            <Stack>{list(repeated)}</Stack>
            <Typography fontWeight={700}>{t('deltaOmitted')}</Typography>
            <Stack>{list(absent)}</Stack>
          </Stack>
        </Box>
      </Stack>
    </Stack>
  );
}
