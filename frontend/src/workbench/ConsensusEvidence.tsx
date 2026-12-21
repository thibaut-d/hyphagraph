import { Box, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import type { AcupunctureProjection } from './acupunctureCase';
import type { BranchKind, ManualProjection } from './manualConsensus';
import { Original } from './ManualReadings';
import { ContextSummary } from './ManualContext';
import { PassageCard } from './ManualPassage';
import { CompactEstimate, Sample } from './Estimate';
import { reportLabel, reportUrl } from './reportSets';
import { useCopy } from './useCopy';

export type Inspection = BranchKind | 'trace' | 'guidance' | 'overlap';

function SharedReports({ study }: { study: AcupunctureProjection }) {
  const { t } = useCopy();
  const { map, shared } = study;
  return (
    <Stack gap={1.25}>
      <Typography>{t('cgDepend', { count: shared.length })}</Typography>
      <Typography variant="body2">{t('cgNoPool')}</Typography>
      {shared.map((report) => (
        <Link
          key={report.pmid}
          href={reportUrl(report)}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ display: 'flex', gap: 1, alignItems: 'center', minHeight: 44, fontWeight: 700 }}
        >
          {reportLabel(report)} <Open fontSize="small" />
        </Link>
      ))}
      <Divider />
      {[...map.analyses, map.overview].map((item, index) => (
        <Link
          key={item.assertion}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ minHeight: 44, display: 'flex', gap: 1, alignItems: 'center' }}
        >
          {study.sources[index].citation} · {t(item.locator)} <Open fontSize="small" />
        </Link>
      ))}
    </Stack>
  );
}

export function ConsensusEvidence({
  group,
  study,
  detail,
}: {
  group: ManualProjection;
  study?: AcupunctureProjection;
  detail: Inspection;
}) {
  const { t } = useCopy();
  if (study && detail === 'overlap') return <SharedReports study={study} />;
  if (study?.brief.guidance && detail === 'guidance')
    return (
      <Stack gap={2}>
        <Typography>{t('cgSeparate')}</Typography>
        <PassageCard passage={{ origin: 'library', source: study.brief.guidance.source }} />
        <Typography variant="body2">{t('cgCare')}</Typography>
      </Stack>
    );
  const selected =
    detail === 'trace' ? group.rows : group.branches.find((b) => b.kind === detail)!.readings;
  const notes = group.assessments.filter((n) => selected.some((r) => n.ids.includes(r.id)));
  const showEstimate = study && selected.includes(study.third);
  return (
    <Stack gap={2}>
      {notes.map((n) => (
        <Box
          key={n.ids.join('-')}
          sx={{
            borderLeft: 3,
            borderColor: n.kind === 'contradiction' ? 'error.main' : 'warning.main',
            pl: 1.75,
          }}
        >
          <Typography fontWeight={700} fontSize={15}>
            {t(n.stale ? 'pairStale' : 'pairKind_' + n.kind)} · M{n.ids[0]} ↔ M{n.ids[1]}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {t(n.actor === 'example-author' ? 'cgExamples' : 'authorActor')} · {t('authorVersion')}{' '}
            {n.versions[0]} / {n.versions[1]}
          </Typography>
          <Typography variant="body2" mt={0.75}>
            {n.stale ? t('pairChanged') : n.reason}
          </Typography>
        </Box>
      ))}
      {selected.map((r) => (
        <Stack key={r.id} gap={0.5} data-original={r.id}>
          <Original r={r} />
          {r.link.context && <ContextSummary context={r.link.context} />}
        </Stack>
      ))}
      {showEstimate && (
        <Stack gap={1.15}>
          <Divider />
          <Typography fontWeight={700}>{t('cgStudy')}</Typography>
          <Typography variant="body2">
            {t(study.overview.estimate!.time)} · {t('certaintyShort')} ·{' '}
            {t(study.overview.certainty)}
          </Typography>
          <CompactEstimate estimate={study.overview.estimate!} />
          <Link
            href={study.overview.source.url}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ minHeight: 44, display: 'flex', gap: 1, alignItems: 'center' }}
          >
            {t(study.overview.source.locator!)} <Open fontSize="small" />
          </Link>
          <Sample estimate={study.overview.estimate!} />
        </Stack>
      )}
      {study && detail === 'trace' && (
        <>
          <Divider />
          <SharedReports study={study} />
        </>
      )}
    </Stack>
  );
}
