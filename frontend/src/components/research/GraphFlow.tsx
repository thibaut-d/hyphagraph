import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { alpha, Box, useMediaQuery, useTheme } from '@mui/material';

// Keep text and focus on native controls. Draw only the edges, measured again
// after wrapping, font changes, zoom or switching between the two layouts.
export function GraphFlow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const compact = useMediaQuery(useTheme().breakpoints.down('md'));
  const [lines, setLines] = useState<{ d: string; selected: boolean }[]>([]);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const root = canvas.querySelector<HTMLElement>('[data-hub]')!;
    const nodes = Array.from(canvas.querySelectorAll<HTMLElement>('[data-node]'));
    const current = nodes.find((n) => n.getAttribute('aria-pressed') === 'true')!;
    const results = Array.from(canvas.querySelectorAll<HTMLElement>('[data-group]'));
    function measure() {
      const bounds = canvas.getBoundingClientRect();
      const edge = (from: HTMLElement, to: HTMLElement, right: boolean) => {
        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        const x = (compact && !right ? a.left : a.right) - bounds.left;
        const y = a.top + a.height / 2 - bounds.top;
        const end = (compact && right ? b.right : b.left) - bounds.left;
        const bottom = b.top + b.height / 2 - bounds.top;
        const mid = compact ? (right ? bounds.width - 6 : 6) : (x + end) / 2;
        return compact
          ? 'M' + x + ',' + y + ' H' + mid + ' V' + bottom + ' H' + end
          : 'M' +
              x +
              ',' +
              y +
              ' C' +
              mid +
              ',' +
              y +
              ' ' +
              mid +
              ',' +
              bottom +
              ' ' +
              end +
              ',' +
              bottom;
      };
      setLines([
        ...nodes.map((node) => ({ d: edge(root, node, false), selected: node === current })),
        ...results.map((group) => ({ d: edge(current, group, true), selected: true })),
      ]);
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [canvas, root, ...nodes, ...results]) observer.observe(el);
    return () => observer.disconnect();
  }, [children, compact]);

  return (
    <Box
      ref={ref}
      sx={(theme) => ({
        position: 'relative',
        isolation: 'isolate',
        display: 'grid',
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          md: 'minmax(0, .8fr) minmax(0, 1fr) minmax(0, 1.24fr)',
        },
        alignItems: 'center',
        columnGap: { md: '6%' },
        rowGap: 2,
        px: { xs: 2.5, md: 1.5 },
        py: 2,
        borderRadius: 3,
        backgroundColor: alpha(theme.palette.primary.main, 0.032),
        backgroundImage:
          'radial-gradient(' +
          alpha(theme.palette.text.secondary, 0.2) +
          ' 0.8px, transparent 1px)',
        backgroundSize: '16px 16px',
      })}
    >
      <Box
        component="svg"
        aria-hidden="true"
        width="100%"
        height="100%"
        sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: -1 }}
      >
        {lines.map(({ d, selected }, index) => (
          <Box
            component="path"
            key={index}
            d={d}
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={selected ? 2 : 1.5}
            sx={{
              color: selected ? 'primary.main' : 'text.secondary',
              opacity: selected ? 0.8 : 0.45,
            }}
          />
        ))}
      </Box>
      {children}
    </Box>
  );
}
