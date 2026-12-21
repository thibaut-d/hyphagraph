import type { ReactNode } from 'react';
import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import type { ManualProjection } from './manualConsensus';
import type { AcupunctureProjection } from './acupunctureCase';
import type { Inspection } from './ConsensusEvidence';
import { useCopy } from './useCopy';

const line = { width: 2, bgcolor: 'primary.main', mx: 'auto' };
const labels = {
  effect: 'cgEffect',
  relevance: 'cgRelevance',
  count: 'matchOpt_count',
  other: 'cgOther',
};

export function ConsensusDiagram({
  group,
  study,
  inspect,
  candidate,
}: {
  group: ManualProjection;
  study?: AcupunctureProjection;
  inspect: (part: Inspection) => void;
  candidate?: ReactNode;
}) {
  const { t } = useCopy();
  const supported = study && !study.barrier;
  const { branches, scope } = group;
  const count = branches.length;
  const horizontal = count === 2;
  return (
    <Stack gap={2}>
      <Stack component="figure" aria-label={t('cgGraph')} sx={{ m: 0 }}>
        <Stack alignItems="center" textAlign="center" gap={0.3}>
          <Typography fontSize={15} color="text.secondary">
            {scope?.population ?? t('cgNoScope')}
          </Typography>
          <Box
            sx={{
              mt: 1,
              border: 1,
              borderColor: 'divider',
              px: 2,
              py: 1.1,
              borderRadius: 2,
              width: '100%',
            }}
          >
            <Typography fontSize={18} fontWeight={700}>
              {group.subject}
            </Typography>
            {scope && (
              <Typography fontSize={14} color="text.secondary">
                {t('cgVersus')} · {scope.comparator}
              </Typography>
            )}
          </Box>
        </Stack>
        <Box aria-hidden sx={{ ...line, height: 20 }} />
        <Typography
          sx={{
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            py: 1.3,
            px: 2,
            borderRadius: 2,
            fontWeight: 700,
            fontSize: 16,
            textAlign: 'center',
            alignSelf: 'center',
          }}
        >
          {group.outcome}
        </Typography>
        <Box aria-hidden sx={{ ...line, height: 16 }} />
        {horizontal && (
          <Box
            aria-hidden
            sx={{
              height: 17,
              mx: 'calc(25% - 3px)',
              border: 2,
              borderBottom: 0,
              borderColor: 'primary.main',
              borderRadius: '12px 12px 0 0',
            }}
          />
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: horizontal ? 'repeat(2,minmax(0,1fr))' : 'minmax(0,1fr)',
            gap: '12px',
          }}
        >
          {branches.map(({ kind, readings }) => {
            const note = group.assessments.find((n) =>
              n.ids.every((id) => readings.some((r) => r.id === id)),
            );
            const label =
              supported && kind === 'effect'
                ? t('cgDiff')
                : supported && kind === 'relevance'
                  ? t('cgBelow')
                  : note
                    ? t(note.stale ? 'pairStale' : 'pairKind_' + note.kind)
                    : undefined;
            return (
              <ButtonBase
                key={kind}
                data-branch={kind}
                onClick={() => inspect(kind)}
                sx={{
                  bgcolor: 'background.default',
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                  textAlign: 'left',
                  alignItems: 'stretch',
                  p: 1.5,
                  '&:hover': { borderColor: 'primary.main' },
                  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                }}
              >
                <Stack component="span" width="100%" gap={1} alignItems="start">
                  <Typography component="span" fontSize={14} color="primary" fontWeight={700}>
                    {t(kind === 'relevance' && !study ? 'matchOpt_relevance' : labels[kind])}
                  </Typography>
                  {label && (
                    <Typography component="span" fontSize={17} fontWeight={700} lineHeight={1.28}>
                      {label}
                    </Typography>
                  )}
                  <Stack component="span" gap={0.5} mt="auto">
                    {readings.map((r) => (
                      <Typography
                        component="span"
                        key={r.id}
                        color="text.secondary"
                        fontSize={14}
                        lineHeight={1.4}
                      >
                        {r.passage.origin === 'library'
                          ? r.passage.source.citation
                          : r.passage.reference}
                      </Typography>
                    ))}
                  </Stack>
                  <Stack
                    component="span"
                    direction="row"
                    width="100%"
                    justifyContent="space-between"
                    color="primary.main"
                    alignItems="center"
                  >
                    <Typography component="span" fontSize={14} fontWeight={700}>
                      {readings.map((r) => 'M' + r.id).join(' · ')}
                    </Typography>
                    <Next fontSize="small" />
                  </Stack>
                </Stack>
              </ButtonBase>
            );
          })}
        </Box>
        {candidate && (
          <>
            <Box
              aria-hidden
              sx={{
                alignSelf: 'flex-start',
                ml: horizontal ? '25%' : '50%',
                height: 18,
                borderLeft: 2,
                borderLeftStyle: 'dashed',
                borderColor: 'text.secondary',
              }}
            />
            {candidate}
          </>
        )}
      </Stack>
      {supported && (
        <Stack gap={0.6}>
          <Typography fontWeight={700} component="h3" fontSize={18}>
            {t('cgUnclear')}
          </Typography>
          <Typography lineHeight={1.45}>{t('cgGraphReading')}</Typography>
        </Stack>
      )}
      {study && (
        <ButtonBase
          onClick={() => inspect('overlap')}
          sx={{
            textAlign: 'left',
            gap: 1,
            py: 1,
            borderTop: 1,
            borderColor: 'divider',
            '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          <Typography component="span" variant="body2" color="text.secondary">
            {t('cgDepend', { count: study.shared.length })}
          </Typography>
          <Next color="primary" />
        </ButtonBase>
      )}
      {!supported && (
        <Typography color="warning.main" fontWeight={700} role="status">
          {t(
            study?.barrier ?? (group.assessments.some((n) => n.stale) ? 'cgStale' : 'cgNotMapped'),
          )}
        </Typography>
      )}
      <Box
        component="details"
        sx={{
          '& summary': {
            minHeight: 44,
            color: 'primary.main',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 14,
            py: 1,
          },
        }}
      >
        <summary>{t('cgMechanism')}</summary>
        <Typography variant="body2">
          {t('cgRule')} {study && t('cgNoPool')}
        </Typography>
        <Button onClick={() => inspect('trace')} endIcon={<Next />}>
          {t('cgTrace')}
        </Button>
      </Box>
    </Stack>
  );
}
