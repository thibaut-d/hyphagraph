import { useLayoutEffect, useRef, useState } from 'react';
import { Box, ButtonBase, alpha, useTheme } from '@mui/material';
import PushPin from '@mui/icons-material/PushPinOutlined';
import { outlinesFor, type SharedChoice } from './overlap';
import type { GraphNode } from './projection';
import type { ReadingProps } from './Reading';
import { useCopy } from './useCopy';

type Props = ReadingProps & { choice: SharedChoice; onOverflow: () => void };

export function SharedDiagram({ q, choice, selection: s, change, onOverflow }: Props) {
  const { t } = useCopy();
  const { palette } = useTheme();
  const surface = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const { conditions, options, groups } = choice;

  // Measure wrapped HTML rather than guessing how many lines a translated label takes.
  useLayoutEffect(() => {
    const grid = surface.current!;
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('[data-tile]'));
    const draw = () => {
      const origin = grid.getBoundingClientRect();
      if (!origin.width) return;
      const tiles = new Map(
        cards.map((el) => {
          const { left, top, width, height } = el.getBoundingClientRect();
          return [
            el.dataset.tile!,
            { x: left - origin.left, y: top - origin.top, width, height },
          ] as const;
        }),
      );
      const paths = outlinesFor(choice, tiles);
      if (!paths) return onOverflow();
      setPaths(paths);
    };
    draw();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(draw);
    observer.observe(grid);
    cards.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [choice, onOverflow]);

  function select(id: string, node?: string) {
    if (id !== s.focus || node !== s.node) change({ focus: id, node }, true);
  }
  const tone = (branch?: number) =>
    branch === undefined
      ? palette.primary.main
      : branch === 0
        ? palette.success.main
        : palette.info.main;
  function tile(n: GraphNode, row: number, column: number | string, prefix?: string) {
    const ids = groups.filter((g) => g.members.includes(n)).map((g) => g.id);
    const selected = n.id === s.node;
    const role = t(prefix ?? n.role);
    const pinned = s.pins.includes(n.id);
    return (
      <ButtonBase
        key={n.id}
        data-tile={n.id}
        aria-pressed={selected}
        aria-label={[role, t(n.name), ...ids, ...(pinned ? [t('pinned')] : [])].join(' · ')}
        onClick={() => select(ids.includes(s.focus) ? s.focus : n.assertion, n.id)}
        sx={{
          gridColumn: column,
          gridRow: row,
          position: 'relative',
          minWidth: 0,
          minHeight: 44,
          px: prefix ? 1 : { xs: 0.375, sm: 1 },
          py: 0.75,
          gap: prefix ? 1 : 0.5,
          flexDirection: prefix ? 'row' : 'column',
          justifyContent: prefix ? 'flex-start' : 'center',
          borderRadius: 1.2,
          textAlign: prefix ? 'left' : 'center',
          bgcolor: 'background.paper',
          fontSize: { xs: 14, sm: 16 },
          '@media (max-width: 349px)': { fontSize: 13 },
          lineHeight: 1.32,
          fontWeight: prefix ? 500 : 700,
          overflowWrap: 'anywhere',
          boxShadow: selected
            ? 'inset 0 0 0 2px ' + palette.primary.main
            : '0 2px 6px ' + alpha(palette.text.primary, 0.07),
          '&:hover': { outline: '1px solid', outlineColor: 'primary.main' },
        }}
      >
        <Box
          component="span"
          sx={{
            color: 'text.secondary',
            fontWeight: 700,
            fontSize: { xs: 12, sm: 14 },
            minWidth: prefix ? '3ch' : 0,
            flexShrink: prefix ? 0 : 1,
            whiteSpace: prefix ? 'nowrap' : 'normal',
            textTransform: prefix ? 'uppercase' : 'none',
          }}
        >
          {n.role === 'document' ? t('graphDocument') : role}{' '}
          {pinned && <PushPin sx={{ fontSize: 14, verticalAlign: 'middle' }} />}
        </Box>
        <Box component="span">{t(n.name)}</Box>
      </ButtonBase>
    );
  }
  const expanded = groups.length > 1;
  return (
    <Box
      sx={{ overflowX: 'auto', mx: { xs: -1.25, sm: 0 }, py: 0.75 }}
      role="region"
      aria-label={t('diagram')}
      tabIndex={0}
    >
      <Box
        ref={surface}
        sx={{
          position: 'relative',
          isolation: 'isolate',
          mx: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
          gridTemplateRows: expanded
            ? 'auto 6px auto 36px auto 44px auto'
            : 'auto 6px auto 36px auto',
          width: s.zoom * 100 + '%',
          minWidth: 'min(100%, 280px)',
          maxWidth: 760 * s.zoom,
          columnGap: '52px',
          px: '28px',
          pt: '52px',
          pb: expanded ? '52px' : '32px',
          '& .Mui-focusVisible': {
            outline: '3px solid',
            outlineOffset: 2,
            outlineColor: 'text.primary',
          },
        }}
      >
        <svg
          width="100%"
          height="100%"
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0 }}
        >
          {groups.map(({ id, branch }, i) => {
            const active = id === s.focus;
            const color = tone(branch);
            return (
              <path
                key={id}
                data-contour={id}
                d={paths[i]}
                fill={alpha(color, active ? 0.115 : 0.045)}
                stroke={active ? color : alpha(color, 0.78)}
                strokeWidth={active ? 3 : 1.75}
                strokeDasharray={active ? undefined : '6 4'}
                strokeLinecap="round"
                style={{ cursor: 'pointer' }}
                onClick={() => select(id)}
              />
            );
          })}
        </svg>
        {groups.map(({ id, branch }) => {
          const active = id === s.focus;
          const color = tone(branch);
          const root = branch === undefined;
          return (
            <ButtonBase
              key={id}
              data-relation={id}
              aria-pressed={active}
              aria-label={t('selectRelation') + ' · ' + id}
              onClick={() => select(id)}
              sx={{
                position: 'absolute',
                minHeight: 44,
                minWidth: 66,
                px: 1.75,
                top: root ? 0 : undefined,
                bottom: root ? undefined : 0,
                left: root ? '50%' : branch === 0 ? 'calc(25% + 1px)' : 'calc(75% - 1px)',
                transform: 'translateX(-50%)',
                fontSize: 14,
                fontWeight: 700,
                borderRadius: 3,
                border: '2px solid ' + color,
                whiteSpace: 'nowrap',
                color: active ? palette.primary.contrastText : color,
                bgcolor: active ? color : 'background.paper',
                '&:hover': { boxShadow: 2 },
              }}
            >
              {id}
              {root && ' · ' + t(q.predicate)}
            </ButtonBase>
          );
        })}
        {conditions.map((n, i) =>
          tile(n, i * 2 + 1, '1 / -1', i === 0 ? 'reasoningIf' : q.operator),
        )}
        {options.map((n, i) => tile(n, 5, i + 1))}
        <Box
          sx={{
            gridRow: 5,
            gridColumn: '1 / -1',
            placeSelf: 'center',
            position: 'relative',
            color: 'text.primary',
            fontWeight: 700,
            fontSize: 12,
          }}
        >
          {t(q.junction)}
        </Box>
        {groups.map(
          ({ branch, members }) => branch !== undefined && tile(members[1], 7, branch + 1),
        )}
      </Box>
    </Box>
  );
}
