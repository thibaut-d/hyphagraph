import { useId, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Link,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Close from '@mui/icons-material/CloseRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import { StatusBadge } from '../components/ui';
import { CompactEstimate } from './Estimate';
import { SourceLink } from './ReadingContext';
import { RosterLink } from './ReportOverlap';
import { evidenceFor, type ReviewMap, type SourceSample } from './model';
import { reportCoverage, reportFocus, reportLabel, reportUrl, selectFinding } from './reportSets';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';

type Props = Pick<ReadingProps, 'q' | 'selection' | 'change'> & {
  map: ReviewMap;
  sample: SourceSample;
};

function Excerpt({ text }: { text: string }) {
  return (
    <Typography
      component="blockquote"
      lang="en"
      sx={{ m: 0, pl: 1.5, borderLeft: 3, borderColor: 'primary.main', lineHeight: 1.55 }}
    >
      “{text}”
    </Typography>
  );
}

function MissingPassage({ held }: { held: SourceSample['held'] }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.6}>
      <Stack gap={0.75} alignItems="start">
        <StatusBadge tone="warning" label={t('sampleHeld')} />
        <Typography component="h3" variant="h6">
          {reportLabel(held)}
        </Typography>
        <Typography>{t('sampleGap')}</Typography>
      </Stack>
      <Divider />
      <Typography component="h3" fontWeight={700}>
        {t('sampleExtracted')}
      </Typography>
      <Typography lang="en">{held.assertion}</Typography>
      <Stack gap={1}>
        <Typography component="h3" fontWeight={700}>
          {t('sampleCaptured')}
        </Typography>
        <Excerpt text={held.excerpt} />
        <SourceLink citation="sampleAbstract" url={reportUrl(held) + '#abstract'} />
      </Stack>
      <Divider />
      <Stack gap={0.75}>
        <Typography component="h3" fontWeight={700}>
          {t('sampleFull')}
        </Typography>
        <Typography>{t(held.check)}</Typography>
        <SourceLink citation={held.locator} url={held.url} />
      </Stack>
      <Typography fontWeight={700}>{t('sampleBoundary')}</Typography>
      <Box component="details">
        <summary>{t('sampleTrace')}</summary>
        <Typography variant="body2">PMID {held.pmid}</Typography>
        <Typography variant="body2">
          {t('sampleRevision')} · {held.revision}
        </Typography>
        <Typography variant="body2">
          {t('sampleRelation')} · {held.relation}
        </Typography>
      </Box>
    </Stack>
  );
}

// This view cannot admit the detached extraction. It selects only existing
// published results and primary reports already in the active question.
export function SourceInspection({ q, map, sample, selection, change }: Props) {
  const { t } = useCopy();
  const id = useId();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [view, setView] = useState<'comparison' | 'missing' | 'return'>();
  const { shared } = reportCoverage(map.analyses);
  const item = shared.find((row) => row.report.pmid === sample.shared.pmid);
  if (!item) throw new Error('Sample report is not shared by the two analyses');
  const [first, second] = item.occurrences;
  const missing = view === 'missing';
  const close = () => setView(undefined);
  const openGraph = () => {
    const chosen = reportFocus(map, selection.focus, item.report);
    close();
    change(
      {
        ...selectFinding(q, selection, chosen.focus),
        ...chosen,
        reading: 'hyper',
        reviewLayer: 'reports',
        compareReports: true,
        participant: undefined,
      },
      true,
    );
  };
  return (
    <>
      <ButtonBase
        aria-haspopup="dialog"
        onClick={() => setView('comparison')}
        sx={{
          borderRadius: 1.5,
          bgcolor: 'background.default',
          py: 1.25,
          px: 1.5,
          gap: 1,
          textAlign: 'left',
          justifyContent: 'space-between',
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Stack component="span" gap={0.4}>
          <Typography component="span" fontWeight={700} color="primary">
            {t('sampleOpen', { a: first.roster.author, b: second.roster.author })}
          </Typography>
          <Typography component="span" variant="body2">
            {t('sampleFlags', { n: shared.length })}
          </Typography>
        </Stack>
        <Next color="primary" />
      </ButtonBase>
      {view && (
        <Dialog
          open
          fullWidth
          fullScreen={small}
          maxWidth="sm"
          onClose={close}
          aria-labelledby={id}
          sx={{
            '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
            '& .MuiButton-root, & summary': { minHeight: 44 },
            '& .MuiIconButton-root': { width: 44, height: 44 },
            '& summary': { cursor: 'pointer', color: 'primary.main', py: 1.25, fontWeight: 700 },
          }}
        >
          <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
            <Stack direction="row" gap={1} alignItems="center">
              {missing && (
                <IconButton
                  autoFocus
                  aria-label={t('sampleBack')}
                  onClick={() => setView('return')}
                >
                  <Back />
                </IconButton>
              )}
              <Stack flex={1} gap={0.35}>
                <Typography variant="body2" color="primary" fontWeight={700}>
                  {t('ovContext')}
                </Typography>
                <Typography id={id} component="h2" fontSize={20} fontWeight={700} lineHeight={1.25}>
                  {t(missing ? 'sampleMissing' : 'sampleTitle')}
                </Typography>
              </Stack>
              <IconButton aria-label={t('close')} onClick={close}>
                <Close />
              </IconButton>
            </Stack>
          </DialogTitle>
          <DialogContent key={view} dividers sx={{ p: { xs: 2.5, sm: 3 } }}>
            {missing ? (
              <MissingPassage held={sample.held} />
            ) : (
              <Stack gap={2}>
                <Typography variant="body2" color="text.secondary">
                  {t('sampleScope')}
                </Typography>
                <Stack gap={0.6}>
                  <Typography component="h3" variant="h6">
                    {t('samplePair')}
                  </Typography>
                  <Typography>{t('sampleMeasures')}</Typography>
                </Stack>
                {map.analyses.map((analysis) => {
                  const a = evidenceFor(q, analysis.assertion);
                  if (
                    !a.estimate ||
                    !sample.pair.some(
                      (ref) => ref.assertion === a.id && ref.sourceId === a.source.id,
                    )
                  )
                    throw new Error('Sample revision does not match the published analysis');
                  return (
                    <Stack key={analysis.assertion} gap={0.5}>
                      <RosterLink roster={analysis} />
                      <Typography variant="body2" color="text.secondary">
                        {t(a.estimate.time)}
                      </Typography>
                      <Typography>{t(a.statement)}</Typography>
                      <CompactEstimate estimate={a.estimate} />
                    </Stack>
                  );
                })}
                <Box component="details">
                  <summary>{t('sampleOriginals')}</summary>
                  <Stack gap={1.5}>
                    <Typography variant="body2">{t('sampleOriginalsNote')}</Typography>
                    {sample.pair.map((ref) => (
                      <Stack key={ref.revision} gap={0.6}>
                        <Typography fontWeight={700}>
                          {evidenceFor(q, ref.assertion).source.publication?.issuer}
                        </Typography>
                        <Excerpt text={ref.excerpt} />
                        <Typography variant="body2" color="text.secondary">
                          {ref.sourceId} · {t('sampleRevision')} · {ref.revision}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
                <Divider />
                <Stack gap={0.8}>
                  <Typography component="h3" variant="h6">
                    {t('sampleOverlap', { n: shared.length })}
                  </Typography>
                  <Link
                    href={reportUrl(item.report)}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      alignSelf: 'start',
                      display: 'inline-flex',
                      alignItems: 'center',
                      minHeight: 44,
                      fontWeight: 700,
                    }}
                  >
                    {reportLabel(item.report)} ↗
                  </Link>
                  <Typography>
                    {t('sampleArms', {
                      a: first.roster.author,
                      n: first.row.control,
                      b: second.roster.author,
                      m: second.row.control,
                    })}
                  </Typography>
                  <Button variant="outlined" endIcon={<Next />} onClick={openGraph}>
                    {t('sampleGraph', { paper: reportLabel(item.report) })}
                  </Button>
                </Stack>
                <Divider />
                <Stack gap={0.9} alignItems="start">
                  <StatusBadge tone="warning" label={t('sampleHeld')} />
                  <Typography component="h3" variant="h6">
                    {t('sampleMissing')}
                  </Typography>
                  <Typography fontWeight={700}>{reportLabel(sample.held)}</Typography>
                  <Typography>{t('sampleHeldNote')}</Typography>
                  <Button
                    autoFocus={view === 'return'}
                    sx={{ pl: 0, pr: 1 }}
                    endIcon={<Next />}
                    onClick={() => setView('missing')}
                  >
                    {t('sampleAction')}
                  </Button>
                </Stack>
              </Stack>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
