import type { ReactNode } from 'react';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import { format } from './evidence';
import { Citation } from './ContributionEvidence';
import { ReviewedWording } from './ReviewedWording';
import { useCopy } from './useCopy';
import type { ScopeFile } from './scopeRevision';

type Trial = ScopeFile['incoming'];
const inset = { borderLeft: 3, borderColor: 'primary.main', pl: 1.75, py: 0.5 };
function Result({
  outcome,
  compact = false,
}: {
  outcome: Trial['outcomes'][number];
  compact?: boolean;
}) {
  const { t, lang } = useCopy();
  const number = (n: number) => format(n, lang);
  const unit = t(outcome.unit);
  return (
    <Stack gap={0.25}>
      <Stack
        direction="row"
        gap={1}
        alignItems="baseline"
        flexWrap="wrap"
        justifyContent="space-between"
      >
        <Typography fontWeight={700}>{t(outcome.label)}</Typography>
        <Typography color="text.secondary" variant="body2">
          {t(outcome.role)}
        </Typography>
      </Stack>
      <Stack direction="row" flexWrap="wrap" alignItems="baseline" columnGap={1.5}>
        <Typography fontSize={compact ? 16 : 21} color="primary" fontWeight={700}>
          {number(outcome.difference)} {unit}
        </Typography>
        <Typography variant="body2">
          {t('srRange', { low: number(outcome.lower), high: number(outcome.upper) })}
        </Typography>
      </Stack>
    </Stack>
  );
}

export function TrialEvidence({ trial }: { trial: Trial }) {
  const { t, lang } = useCopy();
  const { source } = trial;
  return (
    <Stack gap={1.7}>
      <Stack gap={0.65}>
        <Typography fontWeight={700} color="primary" variant="body2">
          {source.citation} · {t('srCrossover')}
        </Typography>
        <Typography component="h3" fontSize={21} fontWeight={700} lineHeight={1.3}>
          {t('srQuestion')}
        </Typography>
        <Typography>
          {t('srDesign', { n: trial.randomized, paired: trial.paired, weeks: trial.weeks })}
        </Typography>
      </Stack>
      <Divider />
      <Typography fontWeight={700}>{t('srBenefit', { weeks: trial.weeks })}</Typography>
      {trial.outcomes.map((outcome) => (
        <Result key={outcome.id} outcome={outcome} />
      ))}
      <Typography sx={inset}>{t('srLimit')}</Typography>
      <Stack>
        <Citation text={t('srTable')} url={source.url} />
        <Box component="details">
          <summary>{t('srDetails')}</summary>
          <Stack gap={1}>
            <Typography variant="body2">{source.publication.title}</Typography>
            <Typography variant="body2">
              {source.publication.issuer} · 2025 · 43 (6) · 1062–1068
            </Typography>
            <Typography>{t('srMean')}</Typography>
            {trial.outcomes.map((o) => (
              <Typography key={o.id}>
                {t(o.label)} · {format(o.treatment, lang)} − {format(o.observation, lang)} ={' '}
                {format(o.difference, lang)} {t(o.unit)}
              </Typography>
            ))}
            <Citation url={trial.methods} text={t('srMethods')} />
            <Citation url={trial.limits} text={t('srDiscussion')} />
            <Citation url="https://pubmed.ncbi.nlm.nih.gov/40314996/" text="PubMed · 40314996" />
          </Stack>
        </Box>
      </Stack>
    </Stack>
  );
}

function Node({ addition = false, children }: { addition?: boolean; children: ReactNode }) {
  return (
    <Stack
      sx={{
        border: '1.5px solid',
        borderStyle: addition ? 'dashed' : 'solid',
        borderColor: addition ? 'primary.main' : 'divider',
        borderRadius: 2,
        px: 1.8,
        pt: 1.5,
        pb: 0.6,
        gap: 0.8,
        position: 'relative',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 28,
          left: -18,
          width: 17,
          borderTop: 2,
          borderColor: 'primary.main',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          top: 24,
          left: -23,
          width: 10,
          height: 10,
          borderRadius: '50%',
          bgcolor: 'primary.main',
        },
      }}
    >
      {children}
    </Stack>
  );
}

export function ScopeGraph({
  file,
  branch,
  showSource,
  showCurrent,
  label,
}: {
  file: ScopeFile;
  branch?: Trial;
  showSource: () => void;
  showCurrent: () => void;
  label: string;
}) {
  const { t } = useCopy();
  return (
    <Stack component="figure" sx={{ m: 0 }}>
      <Typography component="figcaption" fontWeight={700} fontSize={19}>
        {t('fibromyalgia')} · {file.group.subject}
      </Typography>
      <Stack
        gap={2}
        sx={{
          pl: 2,
          pt: 2,
          ml: 0.65,
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 6,
            left: -1,
            bottom: 0,
            borderLeft: 2,
            borderColor: 'primary.main',
          },
          '& > :last-child': { backgroundColor: 'background.paper' },
          '& > :last-child::before': {
            height: 'calc(100% - 27px)',
            backgroundColor: 'background.paper',
            left: -19,
            width: 18,
          },
        }}
      >
        <Node>
          <Typography variant="body2" fontWeight={700} color="text.secondary">
            {t('srUnchanged')}
          </Typography>
          <Typography fontWeight={700}>{t('srBaseline')}</Typography>
          <Typography variant="body2">{t(branch ? 'srReason' : 'srConflict')}</Typography>
          <Button onClick={showCurrent} sx={{ alignSelf: 'flex-start' }} endIcon={<Next />}>
            {t('srExisting', { n: file.group.rows.length })}
          </Button>
        </Node>
        {branch && (
          <Node addition>
            <Typography variant="body2" fontWeight={700} color="primary">
              {t(label)} · {branch.source.citation}
            </Typography>
            <Typography fontWeight={700}>{t(branch.population)}</Typography>
            <Typography>
              {t(branch.intervention)} {t('srAgainst')} {t(branch.comparator)}
            </Typography>
            <Divider />
            <Typography variant="body2" color="text.secondary">
              {t('srDelta', { weeks: branch.weeks })}
            </Typography>
            {branch.outcomes.map((o) => (
              <Result key={o.id} outcome={o} compact />
            ))}
            <Button sx={{ alignSelf: 'flex-start' }} onClick={showSource} endIcon={<Next />}>
              {t('srSource')}
            </Button>
          </Node>
        )}
      </Stack>
    </Stack>
  );
}

export function ScopeCard({
  file,
  note,
  label,
  showSource,
}: {
  file: ScopeFile;
  note?: string;
  label: string;
  showSource: () => void;
}) {
  const { t } = useCopy();
  return (
    <ReviewedWording file={file}>
      {note && (
        <Stack gap={0.7} sx={inset}>
          <Typography color="primary" fontWeight={700} variant="body2">
            {t(label)}
          </Typography>
          <Typography component="h3" fontWeight={700} fontSize={18}>
            {t(file.incoming.population)}
          </Typography>
          <Typography sx={{ whiteSpace: 'pre-line' }}>{note}</Typography>
          <Button sx={{ alignSelf: 'flex-start' }} onClick={showSource} endIcon={<Next />}>
            {file.incoming.source.citation} · {t('srSource')}
          </Button>
        </Stack>
      )}
    </ReviewedWording>
  );
}
