import {
  Box,
  Button,
  Divider,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ArrowDown from '@mui/icons-material/ArrowDownwardRounded';
import Hub from '@mui/icons-material/HubOutlined';
import { SectionCard } from '../components/ui';
import type { ReadingProps } from './Reading';
import type { Projection } from './projection';
import { MeasurePicker, MeasureSource, PairValues, ProtocolPicker } from './MeasurementView';
import { measurement } from './measurements';
import { useCopy } from './useCopy';

type Props = ReadingProps & { graph: Projection; onExport: () => void };

function SourceGroup({ q, selection: s, change }: ReadingProps) {
  const { t } = useCopy();
  const {
    item: { source },
  } = measurement(q, s.focus);
  return (
    <Stack gap={1.25}>
      <Typography fontWeight={700} component="h3">
        {t('measurementSource')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {source.publication!.issuer} · {t(source.locator!)}
      </Typography>
      <Stack gap={0.75} sx={{ pl: 1.5, borderLeft: 2, borderColor: 'divider' }}>
        {q.assertions
          .filter((a) => a.source.id === source.id)
          .map((a) => {
            const { measure, observation } = measurement(q, a.id);
            const active = a.id === s.focus;
            return (
              <Button
                key={a.id}
                aria-pressed={active}
                variant={active ? 'contained' : 'outlined'}
                onClick={() => change({ focus: a.id, node: observation.protocol })}
                sx={{ textAlign: 'left', justifyContent: 'start', minHeight: 44, px: 1.5 }}
              >
                {a.id} · {t(measure.label)} · {t(observation.protocol)}
              </Button>
            );
          })}
      </Stack>
      <PairValues q={q} id={s.focus} compact />
    </Stack>
  );
}

function ComparisonTree({ q, selection: s, change, inspect, graph }: Props) {
  const { t } = useCopy();
  return (
    <Stack gap={1.25}>
      <Stack direction="row" gap={1}>
        {graph.nodes
          .filter((n) => n.column === 0)
          .map((n) => (
            <Stack key={n.id} flex={1} alignItems="center" textAlign="center">
              <Typography variant="body2" color="text.secondary">
                {t(n.role)}
              </Typography>
              <Typography fontWeight={700} fontSize={15}>
                {t(n.name)}
              </Typography>
              <ArrowDown color="primary" fontSize="small" />
            </Stack>
          ))}
      </Stack>
      <Box
        sx={{
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          borderRadius: 1.5,
          py: 1.25,
          textAlign: 'center',
          fontWeight: 700,
        }}
      >
        {t(graph.nodes.find((n) => n.id === 'junction')!.name)}
      </Box>
      <Stack gap={2} divider={<Divider />}>
        {graph.nodes
          .filter((n) => n.column === 2)
          .map((n) => (
            <Stack
              key={n.id}
              sx={{
                borderLeft: 3,
                borderColor: s.focus === n.assertion ? 'primary.main' : 'divider',
                pl: 1.5,
              }}
              gap={0.5}
            >
              <Typography fontWeight={700} component="h3">
                {t(n.name)} · {n.assertion}
              </Typography>
              <PairValues q={q} id={n.assertion} compact />
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
              >
                <MeasureSource q={q} id={n.assertion} inspect={inspect} />
                <Button
                  startIcon={<Hub />}
                  sx={{ minHeight: 44 }}
                  aria-label={t('hyper') + ' · ' + n.assertion}
                  onClick={() =>
                    change(
                      { focus: n.assertion, reading: 'hyper', reviewLayer: 'findings', node: n.id },
                      true,
                    )
                  }
                >
                  {t('hyper')}
                </Button>
              </Stack>
            </Stack>
          ))}
      </Stack>
    </Stack>
  );
}

export function MeasurementGraph(props: Props) {
  const { q, selection: s, inspect, change, onExport } = props;
  const { t } = useCopy();
  const sources = s.reviewLayer === 'reports';
  const { measure, observation, item } = measurement(q, s.focus);
  return (
    <SectionCard>
      <Stack gap={1.75} maxWidth={720} mx="auto">
        <MeasurePicker {...props} />
        {s.reading === 'hyper' ? (
          <>
            <ToggleButtonGroup
              fullWidth
              exclusive
              value={sources ? 'reports' : 'findings'}
              aria-label={t('hyper')}
              onChange={(_, reviewLayer) => {
                if (reviewLayer) change({ reviewLayer });
              }}
              sx={{
                '& .MuiToggleButton-root': {
                  minHeight: 44,
                  py: 0.75,
                  textTransform: 'none',
                  fontWeight: 700,
                },
                '& .MuiToggleButton-root.Mui-selected': {
                  color: 'primary.main',
                  bgcolor: 'action.selected',
                  borderColor: 'primary.main',
                },
              }}
            >
              <ToggleButton value="findings">{t('relations')}</ToggleButton>
              <ToggleButton value="reports">{t('sources')}</ToggleButton>
            </ToggleButtonGroup>
            <ProtocolPicker {...props} />
            {sources ? (
              <SourceGroup {...props} />
            ) : (
              <Stack
                data-contour="comparison"
                data-finding={s.focus}
                role="group"
                aria-label={t('pairedMeasure') + ' · ' + s.focus}
                gap={1.75}
                sx={{
                  border: 2,
                  borderRadius: '13% 8% 15% 9% / 17% 23% 16% 20%',
                  borderColor: 'primary.main',
                  bgcolor: 'action.selected',
                  p: { xs: 2.25, sm: 3 },
                }}
              >
                <Typography textAlign="center" component="h3" fontWeight={700}>
                  {s.focus} · {t(measure.label)} · {t(observation.protocol)}
                </Typography>
                <PairValues q={q} id={s.focus} />
              </Stack>
            )}
            <Stack gap={0.5} aria-live="polite">
              <Typography fontWeight={600}>{t(item.statement)}</Typography>
              <MeasureSource q={q} inspect={inspect} id={s.focus} />
            </Stack>
            <Typography variant="body2">{t(observation.details)}</Typography>
            <Button
              variant="outlined"
              sx={{ minHeight: 44 }}
              onClick={() => change({ reading: 'consensus' }, true)}
            >
              {t('researchGraph')} →
            </Button>
          </>
        ) : (
          <>
            <Typography variant="body2">
              {t(measure.definition)} {t(measure.limit)}
            </Typography>
            <ComparisonTree {...props} />
            <Button variant="contained" sx={{ minHeight: 44 }} onClick={onExport}>
              {t('export')}
            </Button>
          </>
        )}
        <Typography variant="body2" color="text.secondary">
          {t('measureDraft')}
        </Typography>
      </Stack>
    </SectionCard>
  );
}
