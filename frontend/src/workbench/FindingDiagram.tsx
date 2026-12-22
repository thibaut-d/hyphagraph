import { useRef } from 'react';
import { Box, Button, ButtonBase, Stack, alpha, useTheme } from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import PushPin from '@mui/icons-material/PushPinOutlined';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import { changeMembership, type Report, type ReviewMap } from './model';
import { participants } from './projection';
import { reportFor, reportLabel, reportsFor } from './reportSets';
import { useCopy } from './useCopy';
import type { ReadingProps } from './Reading';

type Props = ReadingProps & { map: ReviewMap; list: boolean; openReport: (r: Report) => void };

function Connector() {
  return (
    <Box
      aria-hidden="true"
      sx={{ height: 16, borderLeft: '2px dashed', borderColor: 'text.secondary' }}
    />
  );
}

export function FindingDiagram({ q, selection: s, map, list, openReport, inspect, change }: Props) {
  const { t } = useCopy();
  const { palette } = useTheme();
  const linked = useRef<HTMLDivElement>(null);
  const terms = participants(q, s.focus);
  const participant = terms.find((n) => n.name === s.participant);
  const reports = reportsFor(map, s.focus);
  const selected = reportFor(map, s.focus, s.reportId);
  const source = q.branches.find((b) => b.id === s.focus)!.term.name;
  const pin = participant?.name ?? source;
  const key = 'finding:' + pin;
  const pinned = s.pins.includes(key);
  return (
    <Box>
      <Box role="region" aria-label={t('findingRoles')} tabIndex={0} sx={{ overflowX: 'auto' }}>
        <Box
          sx={{
            width: list ? '100%' : Math.max(1, s.zoom) * 100 + '%',
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: list ? '1fr' : 'repeat(2,minmax(0,1fr))',
            gap: list ? 0.25 : 1.125,
            px: list ? 0 : Math.max(1, s.zoom) * 6 + '%',
            py: list ? 0 : '22px',
            fontSize: list ? 14 : Math.max(13, 14 * s.zoom),
          }}
        >
          {!list && (
            <svg
              aria-hidden="true"
              viewBox="0 0 320 280"
              preserveAspectRatio="none"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            >
              <path
                data-contour={s.focus}
                d="M37 6 C95 -1 119 11 163 8 S238 0 285 6 Q317 9 316 45 C314 83 318 119 316 164 Q315 199 288 208 Q268 214 267 236 Q266 268 230 272 Q161 281 90 272 Q55 268 53 236 Q52 214 32 208 Q5 199 4 164 C2 119 7 80 4 46 Q2 10 37 6Z"
                stroke={palette.primary.main}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                fill={alpha(palette.primary.main, 0.07)}
              />
            </svg>
          )}
          {terms.map(({ role, name }) => {
            const active = participant?.name === name;
            const outcome = role === 'outcome';
            return (
              <ButtonBase
                key={name}
                data-role={role}
                aria-pressed={active}
                onClick={() => change({ participant: active ? undefined : name }, true)}
                sx={{
                  gridColumn: outcome ? '1 / -1' : undefined,
                  justifySelf: 'center',
                  width: outcome && !list ? '64%' : '100%',
                  minWidth: 0,
                  minHeight: list ? 44 : 68,
                  bgcolor: active ? 'primary.main' : 'background.paper',
                  color: active ? 'primary.contrastText' : 'text.primary',
                  fontSize: 'inherit',
                  display: 'flex',
                  flexDirection: list ? 'row' : 'column',
                  alignItems: 'center',
                  justifyContent: list ? 'space-between' : 'center',
                  gap: list ? 1 : 0.25,
                  fontWeight: 700,
                  lineHeight: 1.3,
                  px: 0.75,
                  py: 0.75,
                  borderRadius: 1.5,
                  overflowWrap: 'anywhere',
                  boxShadow: list ? undefined : '0 2px 6px ' + alpha(palette.text.primary, 0.09),
                  '&:hover,&.Mui-focusVisible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                  },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    fontSize: '0.92em',
                    color: active ? 'inherit' : 'text.secondary',
                    fontWeight: 500,
                  }}
                >
                  {t(role)} {s.pins.includes('finding:' + name) && ' · ' + t('pinned')}
                </Box>
                <span>{t(name)}</span>
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
      <Stack
        ref={linked}
        alignItems="center"
        sx={{ scrollMarginBottom: 'calc(84px + env(safe-area-inset-bottom))' }}
      >
        <Connector />
        <Button
          size="small"
          sx={{ minHeight: 44 }}
          startIcon={<Article />}
          endIcon={<ExpandMore sx={{ transform: s.showSources ? 'rotate(180deg)' : undefined }} />}
          aria-expanded={!!s.showSources}
          onClick={() => {
            change({ showSources: !s.showSources });
            if (!s.showSources)
              requestAnimationFrame(() => linked.current?.scrollIntoView?.({ block: 'nearest' }));
          }}
        >
          {t(s.showSources ? 'hideLinked' : 'showLinked')}
        </Button>
        {s.showSources && (
          <>
            <Connector />
            <Button
              data-satellite
              variant="outlined"
              size="small"
              sx={{ minHeight: 44 }}
              onClick={() => inspect(s.focus)}
            >
              {t(source)}
            </Button>
            {reports.length > 0 && (
              <>
                <Connector />
                <Stack
                  direction="row"
                  gap={1}
                  alignItems="center"
                  justifyContent="center"
                  flexWrap="wrap"
                >
                  {selected && (
                    <Button
                      data-satellite
                      size="small"
                      variant="outlined"
                      sx={{ minHeight: 44 }}
                      onClick={() => openReport(selected)}
                    >
                      {reportLabel(selected)}
                    </Button>
                  )}
                  <Button
                    size="small"
                    sx={{ minHeight: 44 }}
                    onClick={() =>
                      change(
                        { reading: 'hyper', reviewLayer: 'reports', compareReports: false },
                        true,
                      )
                    }
                  >
                    {t('seeReports', { count: reports.length })} →
                  </Button>
                </Stack>
              </>
            )}
            {!reports.length && (
              <Button
                sx={{ minHeight: 44 }}
                onClick={() => change({ reading: 'hyper', reviewLayer: 'reports' }, true)}
              >
                {t(s.focus === map.overview.assertion ? 'mappedReviews' : 'sources')} →
              </Button>
            )}
          </>
        )}
      </Stack>
      <Stack direction="row" alignItems="center" flexWrap="wrap" justifyContent="space-between">
        <Button
          size="small"
          sx={{ minHeight: 44 }}
          aria-pressed={pinned}
          startIcon={<PushPin />}
          onClick={() => change({ pins: changeMembership(s.pins, key) })}
        >
          {t(pinned ? 'unpin' : 'pin')} · {participant ? t(participant.name) : s.focus}
        </Button>
        <Button size="small" sx={{ minHeight: 44 }} onClick={() => inspect(s.focus)}>
          {t('readSource')}
        </Button>
      </Stack>
    </Box>
  );
}
