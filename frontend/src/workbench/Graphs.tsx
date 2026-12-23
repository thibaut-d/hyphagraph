import { MeasurementGraph } from './MeasurementGraph';
import { useState, useLayoutEffect, useRef } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Divider,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
  alpha,
} from '@mui/material';
import PushPin from '@mui/icons-material/PushPinOutlined';
import ZoomIn from '@mui/icons-material/ZoomInRounded';
import ZoomOut from '@mui/icons-material/ZoomOutRounded';
import Download from '@mui/icons-material/DownloadRounded';
import { SectionCard, StatusBadge, DirectionBadge } from '../components/ui';
import {
  activeBranches,
  changeMembership,
  evidenceFor,
  isExpanded,
  type Corpus,
  type Term,
} from './model';
import {
  canEnclose,
  canvasWidth,
  cardHeight,
  cardWidth,
  layoutMembers,
  participants,
  project,
  type GraphNode,
  type Rect,
} from './projection';
import { useCopy } from './useCopy';
import type { ReadingProps } from './Reading';
import { ReadingContext } from './ReadingContext';
import { EstimateDetails } from './Estimate';
import { SourceBanner } from './Provenance';
import { SharedDiagram } from './SharedDiagram';
import { sharedChoice } from './overlap';
import { ReviewGraph } from './ReviewGraph';
import { OutcomeTree } from './OutcomeTree';

interface TileData extends Rect, Term {
  key: string;
  assertion: string;
}
function compactRect(n: GraphNode, nodes: GraphNode[]): TileData & GraphNode {
  const rows = Math.max(...nodes.map((m) => m.row)) + 1;
  const count = nodes.filter((m) => m.column === n.column).length;
  return {
    ...n,
    key: n.id,
    x: 6 + n.column * 248,
    y: 22 + (n.row + (n.column < 2 ? (rows - count) / 2 : 0)) * 162,
    width: cardWidth,
    height: cardHeight,
  };
}

function Diagram({
  q,
  selection: s,
  evidenceScope,
  change,
  inspect,
  onOverflow,
}: ReadingProps & { onOverflow: () => void }) {
  const { t } = useCopy();
  const ref = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const hyper = s.reading === 'hyper';
  const graph = project(q, evidenceScope, s);
  const compact = graph.nodes.map((n) => compactRect(n, graph.nodes));
  const terms = participants(q, s.focus);
  const rects = layoutMembers(terms.length);
  const members = terms.map((term, i) => ({
    ...term,
    ...rects[i],
    key: compact.find((n) => n.name === term.name)?.key ?? term.name,
    assertion: s.focus,
  }));
  const related = compact.filter((n) => n.column !== 1 && !terms.some((c) => c.name === n.name));
  const otherRects = layoutMembers(related.length).map((r) => ({ ...r, y: 258 }));
  const others = related.map((n, i) => ({ ...n, ...otherRects[i] }));
  const safe = hyper && canEnclose(members, others);
  const tiles: TileData[] = safe ? [...members, ...others] : compact;
  const width = hyper && safe ? canvasWidth : Math.max(...compact.map((n) => n.x + n.width)) + 8;
  const height = safe
    ? others.length
      ? 390
      : 246
    : Math.max(322, ...compact.map((n) => n.y + n.height + 22));
  const color = theme.palette.primary.main;
  const stroke = theme.palette.text.secondary;
  useLayoutEffect(() => {
    const surface = ref.current;
    if (!surface) return;
    const check = () => {
      const cards = surface.querySelectorAll<HTMLElement>('[data-tile]');
      if (
        cards &&
        Array.from(cards).some(
          (c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1,
        )
      )
        onOverflow();
    };
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(check);
    observer.observe(surface);
    return () => observer.disconnect();
  });
  return (
    <>
      {hyper && !safe && <StatusBadge tone="info" label={t('roleFallback')} />}
      <Box sx={{ overflowX: 'auto', py: 1 }} tabIndex={0} role="region" aria-label={t('diagram')}>
        <Box
          sx={{
            minWidth: Math.round(width * s.zoom * 0.86),
            maxWidth: width * s.zoom,
            mx: 'auto',
            aspectRatio: width + '/' + height,
            position: 'relative',
            containerType: 'inline-size',
          }}
          ref={ref}
        >
          <svg
            width="100%"
            height="100%"
            viewBox={'0 0 ' + width + ' ' + height}
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0 }}
          >
            <defs>
              <marker
                id="kw-arrow"
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0 0 L6 3 L0 6" fill="none" stroke={stroke} />
              </marker>
            </defs>
            {safe ? (
              <path
                d="M36 34 C180 14 306 34 470 29 S774 14 924 34 Q948 38 948 78 L948 164 Q948 213 914 215 C743 224 622 198 463 211 S181 220 49 213 Q12 210 12 168 L12 79 Q12 39 36 34Z"
                fill={alpha(color, 0.06)}
                stroke={color}
                strokeWidth="2.5"
              />
            ) : (
              graph.links.map((l) => {
                const a = compact.find((n) => n.key === l.from)!;
                const b = compact.find((n) => n.key === l.to)!;
                const x = a.x + a.width,
                  y = a.y + a.height / 2,
                  tx = b.x - 4,
                  ty = b.y + b.height / 2;
                return (
                  <path
                    key={l.id}
                    d={
                      'M' +
                      x +
                      ' ' +
                      y +
                      ' C' +
                      (x + 24) +
                      ' ' +
                      y +
                      ' ' +
                      (tx - 24) +
                      ' ' +
                      ty +
                      ' ' +
                      tx +
                      ' ' +
                      ty
                    }
                    fill="none"
                    stroke={l.assertion === s.focus ? color : stroke}
                    strokeWidth={2}
                    markerEnd="url(#kw-arrow)"
                  />
                );
              })
            )}
          </svg>
          {safe && (
            <Box
              component="button"
              onClick={() => inspect(s.focus)}
              sx={{
                position: 'absolute',
                top: '0.5%',
                left: '50%',
                transform: 'translateX(-50%)',
                font: 'inherit',
                minHeight: 44,
                fontSize: '1.65cqw',
                fontWeight: 700,
                color: 'primary.contrastText',
                bgcolor: 'primary.main',
                border: 0,
                borderRadius: 3,
                px: '2cqw',
                py: '1cqw',
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {s.focus} ·{' '}
              {t(s.focus === q.assertions[0].id ? q.predicate : evidenceFor(q, s.focus).kind)}
            </Box>
          )}
          {tiles.map((n) => {
            const active = n.key === s.node || (!s.node && n.assertion === s.focus);
            return (
              <ButtonBase
                key={n.key}
                data-tile
                aria-pressed={active}
                onClick={() => change({ node: n.key, focus: n.assertion }, true)}
                sx={{
                  position: 'absolute',
                  top: (n.y / height) * 100 + '%',
                  left: (n.x / width) * 100 + '%',
                  width: (n.width / width) * 100 + '%',
                  height: (n.height / height) * 100 + '%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5cqw',
                  px: '0.8cqw',
                  border: active ? 2 : 1,
                  borderRadius: 1.5,
                  borderColor: active ? 'primary.main' : 'text.secondary',
                  bgcolor: n.key === 'junction' ? 'primary.main' : 'background.paper',
                  color: n.key === 'junction' ? 'primary.contrastText' : 'text.primary',
                  lineHeight: 1.22,
                  overflowWrap: 'anywhere',
                  fontWeight: 700,
                  fontSize: 'clamp(14px, 1.77cqw, 18px)',
                  '&:hover': { boxShadow: 2, borderColor: 'primary.main' },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    fontSize: 'clamp(12px, 1.48cqw, 16px)',
                    color: n.key === 'junction' ? 'inherit' : 'primary.main',
                  }}
                >
                  {t(n.role)} {s.pins.includes(n.key) ? ' • ' + t('pinned') : ''}
                </Box>
                {t(n.name)}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
    </>
  );
}

export function Graphs(props: ReadingProps & { corpus: Corpus; onExport: () => void }) {
  const { q, selection: s, change, inspect, evidenceScope } = props;
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('md'));
  const [overflow, setOverflow] = useState(false);
  const hyper = s.reading === 'hyper';
  const graph = project(q, evidenceScope, s);
  const choice = hyper ? sharedChoice(q, graph) : undefined;
  const showList = overflow || (s.list ?? (small && !choice));
  const a = evidenceFor(q, s.focus);
  const current =
    graph.nodes.find((n) => n.id === s.node) ?? graph.nodes.find((n) => n.assertion === s.focus);
  const branches = activeBranches(q, evidenceScope);
  const pinned = current && s.pins.includes(current.id);
  const logical = q.conditions
    .map((c) => t(c.name))
    .join(q.operator === 'context' ? ' · ' : ' ' + t(q.operator) + ' ');
  if (q.series) return <MeasurementGraph {...props} graph={graph} />;
  if (hyper && q.reviewMap) {
    return <ReviewGraph {...props} map={q.reviewMap} />;
  }
  if (q.reviewMap) return <OutcomeTree {...props} map={q.reviewMap} graph={graph} />;
  return (
    <SectionCard>
      <Stack spacing={1.5} useFlexGap>
        <Stack
          direction="row"
          useFlexGap
          flexWrap={choice ? 'nowrap' : 'wrap'}
          alignItems="center"
          gap={choice ? 0.5 : 1}
        >
          {choice ? (
            <Typography
              component="h2"
              fontSize={{ xs: 14, sm: 16 }}
              lineHeight={1.3}
              fontWeight={700}
            >
              {t(showList ? 'membership' : 'contourKey')}
            </Typography>
          ) : (
            <StatusBadge tone={q.calculation ? 'error' : 'pending'} label={t(q.agreement)} />
          )}
          <Box flex={1} />
          <Button
            variant="outlined"
            size="small"
            sx={choice ? { minWidth: 48, px: 1, whiteSpace: 'nowrap', flexShrink: 0 } : undefined}
            disabled={overflow}
            onClick={() => change({ list: !showList })}
          >
            {t(showList ? 'diagram' : choice ? 'shortList' : 'list')}
          </Button>
          {!showList && (
            <>
              <Button
                size="small"
                aria-label={t('smaller')}
                sx={{ minWidth: 44, px: 0 }}
                disabled={s.zoom <= 0.8}
                onClick={() => change({ zoom: s.zoom - 0.2 })}
              >
                <ZoomOut />
              </Button>
              <Button
                size="small"
                aria-label={t('larger')}
                sx={{ minWidth: 44, px: 0 }}
                disabled={s.zoom >= 1.8}
                onClick={() => change({ zoom: s.zoom + 0.2 })}
              >
                <ZoomIn />
              </Button>
            </>
          )}
          {!hyper && (
            <Button
              variant="contained"
              size="small"
              startIcon={<Download />}
              onClick={props.onExport}
            >
              {t('export')}
            </Button>
          )}
        </Stack>
        {(!choice || showList) && (
          <Typography fontWeight={700}>
            {logical} → {t(q.predicate)} ·{' '}
            {q.junction === 'or'
              ? branches.map((b) => t(b.term.role)).join(' ' + t(q.junction) + ' ')
              : t(q.junction)}
          </Typography>
        )}
        {overflow && <StatusBadge tone="info" label={t(choice ? 'roleFallback' : 'overflow')} />}
        {!showList && choice ? (
          <SharedDiagram {...props} choice={choice} onOverflow={() => setOverflow(true)} />
        ) : !showList ? (
          <Diagram {...props} onOverflow={() => setOverflow(true)} />
        ) : (
          <Stack divider={<Divider />}>
            {graph.nodes.map((n) => (
              <Stack
                key={n.id}
                direction="row"
                alignItems="center"
                gap={1}
                pl={Math.max(n.column - 1, 0) * 2}
              >
                <Button
                  sx={{
                    textAlign: 'left',
                    justifyContent: 'flex-start',
                    flex: 1,
                    minWidth: 0,
                    overflowWrap: 'anywhere',
                    px: 1,
                    color: n.id === s.node ? 'primary.main' : 'text.primary',
                    bgcolor: n.id === s.node ? 'background.default' : undefined,
                  }}
                  aria-pressed={n.id === s.node}
                  onClick={() => change({ focus: n.assertion, node: n.id }, true)}
                >
                  {t(n.role)} · {t(n.name)} {s.pins.includes(n.id) && '• ' + t('pinned')}
                </Button>
                <Button
                  sx={{ minWidth: 48, minHeight: 44, px: 0.5 }}
                  aria-label={t('readSource') + ' · ' + n.assertion + ' · ' + t(n.name)}
                  onClick={() => inspect(n.assertion)}
                >
                  {n.assertion}
                </Button>
              </Stack>
            ))}
          </Stack>
        )}
        {choice && !showList && (
          <Box aria-live="polite">
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              gap={1}
              flexWrap="wrap"
            >
              <Typography fontWeight={700} fontSize={{ xs: 14, sm: 16 }}>
                {a.id} · {t(a.kind)}
              </Typography>
              <Button size="small" sx={{ px: 1 }} onClick={() => inspect(a.id)}>
                {t('readSource')}
              </Button>
            </Stack>
            <Typography>{t(a.statement)}</Typography>
            <Stack mt={1} gap={0.75}>
              <StatusBadge tone={a.review === 'draft' ? 'warning' : 'info'} label={t(a.review)} />
              {q.background && <SourceBanner q={q} compact />}
            </Stack>
          </Box>
        )}
        {hyper && (!choice || showList) && (
          <Typography variant="body2">
            {t('membership')} · {a.id} ·{' '}
            {participants(q, a.id)
              .map((c) => t(c.name))
              .join(' / ')}
          </Typography>
        )}
        <Stack direction="row" alignItems="center" gap={1} useFlexGap flexWrap="wrap">
          {current && (!choice || s.node || a.id !== q.assertions[0].id) && (
            <Button
              size="small"
              variant="outlined"
              aria-pressed={!!pinned}
              startIcon={<PushPin />}
              onClick={() => change({ pins: changeMembership(s.pins, current.id) })}
            >
              {t(pinned ? 'unpin' : 'pin')} · {t(current.name)}
            </Button>
          )}
          {branches.map(
            ({ detail }) =>
              detail && (
                <Button
                  key={detail.id}
                  size="small"
                  disabled={s.pins.includes(detail.id)}
                  aria-expanded={isExpanded(s, detail.id)}
                  onClick={() =>
                    change(
                      {
                        expanded: changeMembership(s.expanded, detail.id),
                        node: undefined,
                        focus: isExpanded(s, detail.id) ? q.assertions[0].id : detail.id,
                      },
                      true,
                    )
                  }
                >
                  {t(
                    s.pins.includes(detail.id)
                      ? 'pinned'
                      : isExpanded(s, detail.id)
                        ? 'collapse'
                        : 'expand',
                  )}{' '}
                  · {detail.id}
                </Button>
              ),
          )}
        </Stack>
        <Divider />
        <Stack direction="row" alignItems="center" gap={1} useFlexGap flexWrap="wrap">
          {(!choice || showList) && (
            <Typography variant="h6" component="h2">
              {a.id} · {t(a.kind)}
            </Typography>
          )}
          <DirectionBadge direction={a.direction} />
          {(!choice || showList) && (
            <Button onClick={() => inspect(a.id)}>{t('readSource')}</Button>
          )}
          <Button
            onClick={() =>
              change(
                {
                  reading: hyper ? 'consensus' : 'hyper',
                  ...(q.reviewMap ? { reviewLayer: 'findings' as const } : {}),
                },
                true,
              )
            }
          >
            {t(hyper ? (q.comparison ? 'researchGraph' : 'consensus') : 'hyper')} →
          </Button>
        </Stack>
        {(!choice || showList) && <Typography>{t(a.statement)}</Typography>}
        {choice && <StatusBadge tone="pending" label={t(q.agreement)} />}
        {q.background && (
          <>
            {(!choice || showList) && <SourceBanner q={q} compact />}
            <ReadingContext q={q} compact />
          </>
        )}
        {a.estimate && <EstimateDetails assertion={a} />}
        {q.comparison === 'byReview' && <Typography>{t('overlapNote')}</Typography>}
        <Typography variant="body2">{t(q.limits)}</Typography>
        <Typography variant="body2" color="text.secondary">
          {a.source.citation} · {t(a.grade === 'na' ? a.certainty : a.grade)} · {t(a.review)}
        </Typography>
      </Stack>
    </SectionCard>
  );
}
