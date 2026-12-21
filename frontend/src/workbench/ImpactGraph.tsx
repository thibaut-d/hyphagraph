import { Box, Button, ButtonBase, Divider, Stack, Typography } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import Route from '@mui/icons-material/AccountTreeOutlined';
import Next from '@mui/icons-material/ChevronRightRounded';
import Open from '@mui/icons-material/OpenInNewRounded';
import { StatusBadge } from '../components/ui';
import { useCopy } from './useCopy';
import { impactGraph, type ImpactView, type Target } from './cardImpact';
import type { VersionBook } from './cardVersions';
import { DocumentLink } from './ClinicalBrief';

type Graph = ReturnType<typeof impactGraph>;
const narrow = '@media (max-width: 359px)';

export function ImpactStatus({ graph, id }: { graph: Graph; id: Target }) {
  const { t } = useCopy();
  const { status } = graph.state(id);
  const tone = ['approve', 'activate', 'retain'].includes(status)
    ? 'success'
    : ['stale', 'revise', 'defer'].includes(status)
      ? 'warning'
      : 'pending';
  return <StatusBadge tone={tone} label={t('ciStatus_' + status)} />;
}

function Connectors({ graph, first }: { graph: Graph; first?: boolean }) {
  const next = first ? graph.direct : graph.indirect;
  const center = (index: number, total: number) => (100 * (index + 0.5)) / total;
  return (
    <Box
      component="svg"
      aria-hidden="true"
      viewBox="0 0 100 36"
      preserveAspectRatio="none"
      sx={{ width: '100%', height: 36, display: 'block', color: 'primary.main' }}
    >
      {next.flatMap((id, i) => {
        const routes = graph.routes(id);
        return routes.map(({ via }, j) => {
          const x = first ? 50 : center(graph.direct.indexOf(via), graph.direct.length);
          const y = center(i, next.length) + (j - (routes.length - 1) / 2) * 10;
          return (
            <g key={id + via} fill="none" stroke="currentColor" strokeLinecap="round">
              <path
                vectorEffect="non-scaling-stroke"
                strokeWidth="1.6"
                d={`M${x},0 C${x},19 ${y},12 ${y},33`}
              />
              <path
                vectorEffect="non-scaling-stroke"
                strokeWidth="1.6"
                d={`M${y - 1.25},28 L${y},34 L${y + 1.25},28`}
              />
            </g>
          );
        });
      })}
    </Box>
  );
}

export function ImpactGraph({
  book,
  view,
  change,
  source,
}: {
  book: VersionBook;
  view: ImpactView;
  change: (v: ImpactView) => void;
  source: () => void;
}) {
  const { t } = useCopy();
  const graph = impactGraph(book);
  const list = view.layout === 'list';
  const node = (id: Target) => {
    const card = id === 'pain' || id === 'fatigue';
    const parents = graph
      .routes(id)
      .map((r) => t('ciTitle_' + r.via))
      .join(' + ');
    const Kind = card ? Article : Route;
    return (
      <ButtonBase
        key={id}
        data-impact={id}
        onClick={() => change({ ...view, focus: id })}
        aria-description={card ? t('ciDirect') : t('ciUses', { parents })}
        sx={{
          textAlign: 'left',
          justifyContent: 'space-between',
          py: 1.35,
          pl: 1.45,
          pr: 0.7,
          minWidth: 0,
          gap: 0.1,
          borderRadius: 2,
          border: '1px solid',
          borderColor: graph.state(id).status === 'stale' ? 'warning.main' : 'divider',
          bgcolor: 'background.paper',
          [narrow]: { px: 1, py: 1 },
          '&:hover': { borderColor: 'primary.main' },
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
        }}
      >
        <Stack component="span" gap={0.65} minWidth={0}>
          <Stack
            component="span"
            direction="row"
            alignItems="center"
            gap={0.6}
            color="primary.main"
          >
            <Kind sx={{ fontSize: 17 }} />
            <Typography component="span" fontSize={13} fontWeight={700}>
              {t(card ? 'ciCard' : 'ciStep')}
            </Typography>
          </Stack>
          <Typography
            component="span"
            fontWeight={700}
            fontSize={16}
            lineHeight={1.3}
            sx={{ [narrow]: { fontSize: 15 } }}
          >
            {t('ciTitle_' + id)}
          </Typography>
          {list && (
            <Typography component="span" color="text.secondary" variant="body2">
              {card ? t('ciDirect') : t('ciUses', { parents })}
            </Typography>
          )}
          <ImpactStatus graph={graph} id={id} />
        </Stack>
        <Next color="primary" sx={{ fontSize: 18, [narrow]: { display: 'none' } }} />
      </ButtonBase>
    );
  };
  const row = (nodes: Target[]) => (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(' + nodes.length + ',minmax(0,1fr))',
        gap: 1.5,
      }}
    >
      {nodes.map(node)}
    </Box>
  );
  return (
    <Stack gap={1.45} sx={{ [narrow]: { gap: 1 } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography component="h3" fontSize={19} fontWeight={700} lineHeight={1.3}>
          {t('ciGraph')}
        </Typography>
        <Button
          sx={{ px: 1, flexShrink: 0 }}
          onClick={() => change({ ...view, layout: list ? 'graph' : 'list' })}
        >
          {t(list ? 'ciToGraph' : 'ciList')}
        </Button>
      </Stack>
      <Typography variant="body2" lineHeight={1.5}>
        {t(list ? 'ciListLead' : 'ciLead')}
      </Typography>
      <Box component="figure" aria-label={t('ciGraph')} sx={{ m: 0 }}>
        <Button
          onClick={source}
          variant="outlined"
          fullWidth
          endIcon={<Open sx={{ fontSize: 16 }} />}
          sx={{ bgcolor: 'background.default', py: 1.1 }}
        >
          {book.revision!.paper.source.citation} · {t('metaAnalysis')}
        </Button>
        {list ? (
          <Stack mt={1.25} gap={1.1}>
            {graph.targets.map(node)}
          </Stack>
        ) : (
          <>
            <Connectors graph={graph} first />
            {row(graph.direct)}
            <Connectors graph={graph} />
            {row(graph.indirect)}
          </>
        )}
      </Box>
      <Typography role="status" variant="body2" fontWeight={700}>
        {t('ciPending', { count: graph.pending.length, total: graph.targets.length })}
      </Typography>
      <Typography variant="body2" color="text.secondary" lineHeight={1.45}>
        {t('ciScope')}
      </Typography>
      <Button
        sx={{ alignSelf: 'start', minHeight: 44, px: 0 }}
        endIcon={<Next />}
        onClick={() => change({ ...view, focus: 'protected' })}
      >
        {t('ciOutside')}
      </Button>
    </Stack>
  );
}

export function ImpactBoundaries({ book }: { book: VersionBook }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.6}>
      <Typography component="h3" fontWeight={700} fontSize={20}>
        {t('ciOutside')}
      </Typography>
      <Typography lineHeight={1.45}>{t('ciOutsideWhy')}</Typography>
      <Stack divider={<Divider />} gap={1.5}>
        {book.boundaries.map(({ id, source, reference }) => (
          <Stack key={id} gap={0.65}>
            <Typography fontWeight={700}>
              {reference} · {t('ciBoundary_' + id)}
            </Typography>
            <Typography variant="body2" lineHeight={1.5}>
              {t('ciStop_' + id)}
            </Typography>
            <DocumentLink source={source} reference={reference} />
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
