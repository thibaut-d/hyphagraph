import {
  Box,
  Button,
  Divider,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import { Citation } from './ContributionEvidence';
import { CompactEstimate } from './Estimate';
import { format } from './evidence';
import { useCopy } from './useCopy';
import type { OutcomeSummary, Reappraisal } from './reappraisal';
import type { PublishedInterval } from './model';

type EvidenceProps = { file: Reappraisal };
const position = (value: number) => ((value + 2.5) / 3) * 100 + '%';

function PlotRow({
  title,
  estimate,
  threshold,
}: {
  title: string;
  estimate: PublishedInterval;
  threshold: number;
}) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={0.45}>
      <Typography fontWeight={700}>{title}</Typography>
      <CompactEstimate estimate={estimate} />
      <Box aria-hidden sx={{ mx: 0.75, height: 35, position: 'relative' }}>
        <Box
          sx={{
            position: 'absolute',
            top: 17,
            width: '100%',
            borderTop: 1,
            borderColor: 'divider',
          }}
        />
        {[-threshold, 0].map((value) => (
          <Box
            key={value}
            sx={{
              position: 'absolute',
              left: position(value),
              height: 32,
              borderLeft: '2px ' + (value ? 'dashed' : 'solid'),
              borderColor: value ? 'text.secondary' : 'text.primary',
            }}
          />
        ))}
        <Box
          sx={{
            position: 'absolute',
            left: position(estimate.lower),
            width: ((estimate.upper - estimate.lower) / 3) * 100 + '%',
            top: 11,
            height: 13,
            borderInline: '2px solid',
            color: 'primary.main',
            '&::before': {
              content: '""',
              position: 'absolute',
              width: '100%',
              top: 5,
              borderTop: '3px solid',
            },
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            left: position(estimate.value),
            top: 11,
            ml: '-6px',
            width: 13,
            height: 13,
            borderRadius: '50%',
            bgcolor: 'primary.main',
          }}
        />
      </Box>
      <Typography variant="body2">
        {estimate.upper >= 0
          ? t('raCrossZero')
          : t('raBelow', { amount: format(Math.abs(estimate.value), lang), threshold })}
      </Typography>
    </Stack>
  );
}

export function ReappraisalEvidence({ file, open }: { file: OutcomeSummary; open?: () => void }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.6}>
      <Stack gap={0.5}>
        <Typography color="primary" fontWeight={700} variant="body2">
          {file.citation}
        </Typography>
        {open && (
          <Typography component="h3" fontSize={20} lineHeight={1.3} fontWeight={700}>
            {t('raQuestion')}
          </Typography>
        )}
        <Typography>{t('raScale')}</Typography>
      </Stack>
      <Stack direction="row" gap={1.5} flexWrap="wrap">
        {[-file.threshold.value, 0].map((value) => (
          <Stack key={value} gap={0.7} direction="row" alignItems="center">
            <Box
              aria-hidden
              sx={{ height: 16, borderLeft: '2px ' + (value ? 'dashed' : 'solid') }}
            />
            <Typography color="text.secondary" variant="body2">
              {t(value ? 'raThreshold' : 'raZero', { value: Math.abs(value) })}
            </Typography>
          </Stack>
        ))}
      </Stack>
      <PlotRow
        title={t('raEarly', { weeks: file.early.weeks })}
        estimate={file.early.interval}
        threshold={file.threshold.value}
      />
      <Divider />
      <PlotRow title={t('raOverall')} estimate={file.overall} threshold={file.threshold.value} />
      <Typography variant="body2" color="text.secondary">
        {t('raGrade')}
      </Typography>
      {open && (
        <Button variant="outlined" onClick={open} endIcon={<Next />}>
          {t('raToSources')}
        </Button>
      )}
    </Stack>
  );
}

export function ReappraisalSources({ file }: EvidenceProps) {
  const { t } = useCopy();
  const { counts, study } = file;
  return (
    <Stack gap={1.8}>
      <Typography fontWeight={700}>{study.sources[2].citation}</Typography>
      <Typography>{t('raOverlap')}</Typography>
      <Stack gap={0.25}>
        <Typography fontWeight={700} color="warning.main">
          {t('raMismatch', { a: counts.text, b: counts.table })}
        </Typography>
        <Typography>{t('raNoCount')}</Typography>
        <Citation text={t('raEarlyLink')} url={file.early.url} />
        <Citation text={t('raOverallLink')} url={counts.tableUrl} />
        <Citation text={t('raMethods')} url={file.threshold.url} />
        <Citation text={t('raMembership')} url={study.map.overview.url} />
      </Stack>
      <Divider />
      <Typography fontWeight={700}>{t('raOlder')}</Typography>
      {study.map.analyses.map((a, i) => (
        <Stack key={a.assertion} gap={0.5}>
          <Typography>
            {study.sources[i].citation} · {t(i ? 'cgEnd' : 'cgMonth')}
          </Typography>
          <CompactEstimate estimate={i ? file.previous : file.first} />
          <Typography variant="body2">{t(i ? 'raLateEffect' : 'raNoSignal')}</Typography>
          <Citation text={a.author + ' · ' + t(a.locator)} url={a.url} />
        </Stack>
      ))}
    </Stack>
  );
}

const link = { height: 15, width: 2, bgcolor: 'primary.main', mx: 'auto' };
const node = { border: 1, borderColor: 'divider', borderRadius: 2, px: 1.55, py: 1.25 };

export function ConsensusChange({
  file,
  inspect,
  adopted,
  results,
  version,
  setVersion,
}: EvidenceProps & {
  inspect: () => void;
  adopted: boolean;
  results: () => void;
  version: string;
  setVersion: (version: string) => void;
}) {
  const { t } = useCopy();
  const current = version === '2024';
  return (
    <Stack gap={1.8}>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        value={version}
        onChange={(_, v) => {
          if (v) setVersion(v);
        }}
        aria-label={t('srCompare')}
      >
        <ToggleButton value="2019">{t('raBefore')}</ToggleButton>
        <ToggleButton value="2024">{t(adopted ? 'raAfter' : 'raWith')}</ToggleButton>
      </ToggleButtonGroup>
      <Stack component="figure" sx={{ m: 0 }} aria-label={t('cgGraph')}>
        <Typography component="figcaption" textAlign="center" fontWeight={700}>
          {t('raGraphTopic')}
        </Typography>
        <Box aria-hidden sx={link} />
        <Box
          aria-hidden
          sx={{
            height: 12,
            mx: '25%',
            border: 2,
            borderBottom: 0,
            borderColor: 'primary.main',
            borderRadius: '8px 8px 0 0',
          }}
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1.2 }}>
          {file.study.map.analyses.map((a, i) => (
            <Stack key={a.assertion} gap={0.4} sx={node}>
              <Typography color="text.secondary" variant="body2">
                {a.author} · {a.year}
              </Typography>
              <Typography fontWeight={700} variant="body2">
                {t(i ? 'raLateEffect' : 'raNoSignal')}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                {t(i ? 'cgEnd' : 'cgMonth')}
              </Typography>
            </Stack>
          ))}
        </Box>
        <Box
          aria-hidden
          sx={{
            height: 12,
            mx: '25%',
            border: 2,
            borderTop: 0,
            borderColor: 'primary.main',
            borderRadius: '0 0 8px 8px',
          }}
        />
        <Box aria-hidden sx={link} />
        {current && (
          <>
            <Stack
              gap={0.6}
              sx={{
                ...node,
                borderColor: 'primary.main',
                borderStyle: adopted ? 'solid' : 'dashed',
              }}
            >
              <Typography color="primary" fontWeight={700} variant="body2">
                {file.study.sources[2].citation}
              </Typography>
              <Typography>{t('raUpdate')}</Typography>
              <Button sx={{ alignSelf: 'start' }} onClick={results} endIcon={<Next />}>
                {t('raPaper')}
              </Button>
            </Stack>
            <Box aria-hidden sx={link} />
          </>
        )}
        <Stack aria-live="polite" gap={0.6} sx={{ ...node, bgcolor: 'action.hover', border: 0 }}>
          <Typography color="primary" fontWeight={700} variant="body2">
            {t(current ? (adopted ? 'raAdopted' : 'raProposed') : 'raPrevious')}
          </Typography>
          <Typography component="h3" lineHeight={1.35} fontSize={18} fontWeight={700}>
            {t(current ? 'raRevised' : 'raOld')}
          </Typography>
        </Stack>
      </Stack>
      <Button variant="outlined" onClick={inspect}>
        {t('raToSources')}
      </Button>
    </Stack>
  );
}
