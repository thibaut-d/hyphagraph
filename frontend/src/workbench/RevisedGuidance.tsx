import { useState } from 'react';
import { Button, Divider, Stack, Typography } from '@mui/material';
import Compare from '@mui/icons-material/DifferenceOutlined';
import { useCopy } from './useCopy';
import { Citation } from './ContributionEvidence';
import { editionDate } from './cardVersions';
import { ReviewFrame } from './ReviewFrame';
import { ReappraisalEvidence } from './ReappraisalEvidence';
import type { GuidanceRelease } from './reappraisal';

function WordingComparison({ release }: { release: GuidanceRelease }) {
  const { t } = useCopy();
  return (
    <>
      <Stack gap={0.75} sx={{ pl: 1.75, borderLeft: 3, borderColor: 'primary.main' }}>
        <Typography color="primary" fontWeight={700} variant="body2">
          {t('pcNow')}
        </Typography>
        <Typography fontSize={18} lineHeight={1.4} fontWeight={700}>
          {release.wording}
        </Typography>
      </Stack>
      <Stack gap={0.65}>
        <Typography fontWeight={700} variant="body2" color="text.secondary">
          {t('pcThen')}
        </Typography>
        <Typography color="text.secondary">{release.archived}</Typography>
      </Stack>
      <Divider />
      <Stack gap={0.9}>
        <Typography component="h3" fontSize={19} fontWeight={700}>
          {t('pcWhy')}
        </Typography>
        <Typography>{t('pcFinding', { weeks: release.early.weeks })}</Typography>
        <Typography>{t('pcMeaning')}</Typography>
        <Citation text={release.citation + ' · ' + t('pcOriginal')} url={release.early.url} />
      </Stack>
    </>
  );
}

// This surface only receives a public edition. The journal and draft never enter it.
export function RevisedGuidance({ release }: { release: GuidanceRelease }) {
  const { t, lang } = useCopy();
  const [page, show] = useState<'comparison' | 'results'>();
  const close = () => show(undefined);
  const comparison = () => show('comparison');
  const results = page === 'results';
  return (
    <Stack gap={1.25} sx={{ overflowWrap: 'anywhere' }}>
      <Typography component="h2" fontSize={{ xs: 19, sm: 22 }} lineHeight={1.4} fontWeight={700}>
        {release.wording}
      </Typography>
      <Stack gap={0.55} sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.6 }}>
        <Typography fontWeight={700} color="primary" variant="body2">
          {t('pcChangedOn', { date: editionDate(release.at, lang) })}
        </Typography>
        <Typography>{release.note}</Typography>
      </Stack>
      <Button
        onClick={comparison}
        variant="outlined"
        sx={{ minHeight: 46, mt: 0.25, alignSelf: { xs: 'stretch', sm: 'start' } }}
        startIcon={<Compare />}
      >
        {t('pcCompare')}
      </Button>
      {page && (
        <ReviewFrame
          page={page}
          title={results ? 'pcResults' : 'pcCompareTitle'}
          reader
          close={close}
          back={results ? comparison : undefined}
          action={
            results
              ? { key: 'pcReturn', run: comparison }
              : { key: 'pcNumbers', run: () => show('results') }
          }
        >
          {results ? (
            <Stack gap={1.25}>
              <ReappraisalEvidence file={release} />
              <Stack>
                <Citation url={release.early.url} text={t('raEarlyLink')} />
                {typeof release.overall.studies !== 'number' && (
                  <Citation url={release.overall.studies.tableUrl} text={t('raOverallLink')} />
                )}
                <Citation url={release.threshold.url} text={t('raMethods')} />
              </Stack>
            </Stack>
          ) : (
            <WordingComparison release={release} />
          )}
        </ReviewFrame>
      )}
    </Stack>
  );
}
