import type { ReactNode } from 'react';
import {
  alpha,
  Box,
  ButtonBase,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import Card from '@mui/icons-material/FeedOutlined';
import Removed from '@mui/icons-material/DoDisturbAltRounded';
import { deareReview, simulatedDocument, fatigueTrial } from './acupunctureRetraction';
import {
  readerStatus,
  type DependencyProjection,
  type RetractionCase,
  type Snapshot,
} from './dependencies';
import { useCopy } from './useCopy';

type Tone = 'primary' | 'warning' | 'error' | 'success';
const narrow = '@media (max-width: 359px)';
type Edge = { from: string; to: string; tone: Tone; excluded?: boolean };
function Arrows({ edges, from, to }: { edges: Edge[]; from: string[]; to: string[] }) {
  const x = (items: string[], id: string) => (100 * (items.indexOf(id) + 0.5)) / items.length;
  return (
    <Box
      component="svg"
      aria-hidden="true"
      viewBox="0 0 100 35"
      preserveAspectRatio="none"
      sx={{ display: 'block', width: '100%', height: 35, [narrow]: { height: 28 } }}
    >
      {edges.map((edge) => {
        const start = x(from, edge.from);
        const group = edges.filter((e) => e.to === edge.to);
        const end = x(to, edge.to) + (group.indexOf(edge) - (group.length - 1) / 2) * 10;
        return (
          <Box
            component="g"
            key={edge.from + edge.to}
            sx={{ color: edge.tone + '.main' }}
            stroke="currentColor"
            fill="none"
            strokeLinecap="round"
          >
            <path
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              strokeDasharray={edge.excluded ? '5 5' : undefined}
              d={`M${start} 0 C${start} 17 ${end} 15 ${end} 32`}
            />
            <path
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              d={`M${end - 1.2} 28 L${end} 33 L${end + 1.2} 28`}
            />
          </Box>
        );
      })}
    </Box>
  );
}

function Node({
  label,
  sub,
  open,
  icon,
  tone = 'primary',
  excluded = false,
}: {
  label: string;
  sub: string;
  open: () => void;
  icon?: ReactNode;
  tone?: Tone;
  excluded?: boolean;
}) {
  return (
    <ButtonBase
      onClick={open}
      sx={(theme) => ({
        width: '100%',
        minHeight: 66,
        flexDirection: 'column',
        gap: 0.35,
        py: 1,
        px: 0.5,
        borderRadius: 1.6,
        border: '1px solid',
        borderStyle: excluded ? 'dashed' : 'solid',
        borderColor: alpha(theme.palette[tone].main, excluded ? 0.85 : 0.32),
        bgcolor: alpha(theme.palette[tone].main, 0.055),
        '&:hover': { bgcolor: alpha(theme.palette[tone].main, 0.11) },
        '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main' },
      })}
    >
      <Stack
        direction="row"
        alignItems="center"
        gap={0.55}
        sx={{ color: tone + '.main', '& svg': { fontSize: 18 } }}
      >
        {icon}
        <Typography
          component="span"
          color="text.primary"
          fontWeight={700}
          fontSize={15}
          lineHeight={1.3}
        >
          {label}
        </Typography>
      </Stack>
      <Typography
        component="span"
        color={tone + '.main'}
        fontWeight={700}
        fontSize={13}
        lineHeight={1.35}
      >
        {sub}
      </Typography>
    </ButtonBase>
  );
}

const pair = { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1.5 };
export function RetractionGraph({
  projection,
  state,
  snapshot,
  change,
  inspect,
}: {
  projection: DependencyProjection;
  state?: RetractionCase;
  snapshot: Snapshot;
  change: (snapshot: Snapshot) => void;
  inspect: (id: string) => void;
}) {
  const { t } = useCopy();
  const after = !!state && snapshot !== 'original';
  const repaired = state?.recovery && snapshot === 'current';
  const decisions = state && snapshot === 'withdrawal' ? { ...state, recovery: undefined } : state;
  const { findings, cards } = projection;
  const documents = [
    deareReview.id,
    simulatedDocument,
    ...(repaired ? [fatigueTrial.document] : []),
  ];
  const direct = cards.filter((c) => c.inputs.some((id) => findings.some((f) => f.id === id)));
  const indirect = cards.filter((c) => !direct.includes(c));
  const links: Edge[] = findings.flatMap((f) =>
    f.documents.map((doc) => {
      const excluded = !f.retained.includes(doc);
      return {
        from: doc,
        to: f.id,
        excluded,
        tone: excluded
          ? ('error' as const)
          : doc === fatigueTrial.document
            ? ('success' as const)
            : ('primary' as const),
      };
    }),
  );
  function cardArrows(from: { id: string }[], to: typeof cards) {
    return (
      <Arrows
        from={from.map((item) => item.id)}
        to={to.map((item) => item.id)}
        edges={to.flatMap((card) =>
          card.inputs.map((id) => ({
            from: id,
            to: card.id,
            tone: !after ? 'primary' : cardTone(cards.find((c) => c.id === id) ?? card),
          })),
        )}
      />
    );
  }
  function cardTone(card: (typeof cards)[number]): Tone {
    if (!after) return 'primary';
    const status = readerStatus(card, decisions);
    if (status === 'revised') return 'success';
    return card.complete && status !== 'suspended' ? 'warning' : 'error';
  }
  const cardNodes = (items: typeof cards) =>
    items.map((c) => {
      const signed = after && decisions?.signature && readerStatus(c, decisions);
      return (
        <Node
          key={c.id}
          label={t('rt_' + c.id)}
          open={() => inspect(c.id)}
          icon={<Card />}
          tone={cardTone(c)}
          sub={
            signed
              ? t((repaired ? 'rcNode_' : 'rtStatus_') + signed)
              : t(
                  !after
                    ? 'rtActive'
                    : c.indirect
                      ? 'rtIndirect'
                      : c.complete
                        ? 'rtRevisit'
                        : 'rtGap',
                )
          }
        />
      );
    });
  return (
    <Stack gap={1.55}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        flexWrap="wrap"
      >
        <Typography
          component="h3"
          fontSize={20}
          fontWeight={700}
          lineHeight={1.25}
          sx={{ [narrow]: { fontSize: 16, display: state?.recovery ? 'none' : 'block' } }}
        >
          {t(repaired ? 'rcNewGraph' : after ? 'rtAffected' : 'rtLinks', {
            count: projection.affected.length,
          })}
        </Typography>
        {state && (
          <ToggleButtonGroup
            exclusive
            size="small"
            value={snapshot}
            aria-label={t('rtSnapshot')}
            onChange={(_, v) => {
              if (v) change(v);
            }}
            sx={{
              [narrow]: state.recovery ? { width: '100%' } : {},
              '& button': {
                px: 1.45,
                minHeight: 44,
                [narrow]: { px: 1, flex: state.recovery ? 1 : undefined },
              },
            }}
          >
            <ToggleButton value="original">{t('rtBefore')}</ToggleButton>
            {state.recovery && <ToggleButton value="withdrawal">{t('rcWithdrawal')}</ToggleButton>}
            <ToggleButton value="current">
              {t(state.recovery ? 'rcCurrent' : 'rtAfter')}
            </ToggleButton>
          </ToggleButtonGroup>
        )}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t(
          repaired
            ? 'rcLegend'
            : snapshot === 'withdrawal'
              ? 'rcHistoryHint'
              : after
                ? 'rtExcludedLinks'
                : state
                  ? 'rtHistory'
                  : 'rtIntro',
        )}
      </Typography>
      <Box>
        <Box
          sx={
            repaired ? { ...pair, gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 0.75 } : pair
          }
        >
          <Node
            icon={!repaired && <Article />}
            label={repaired ? 'Deare' : 'Deare et al.'}
            sub="Cochrane · 2013"
            open={() => inspect(deareReview.id)}
          />
          <Node
            icon={!repaired && (after ? <Removed /> : <Article />)}
            label={simulatedDocument}
            sub={t(after ? 'rtRetracted' : 'rtFiction')}
            tone={after ? 'error' : 'primary'}
            excluded={after}
            open={() => inspect(simulatedDocument)}
          />
          {repaired && (
            <Node
              label={fatigueTrial.report.author}
              sub={t('rcTrial')}
              tone="success"
              open={() => inspect(fatigueTrial.document)}
            />
          )}
        </Box>
        <Arrows from={documents} to={findings.map((f) => f.id)} edges={links} />
        <Box sx={pair}>
          {findings.map((f) => (
            <Node
              key={f.id}
              label={t('rt_' + f.id)}
              open={() => inspect(f.id)}
              tone={
                repaired && f.id === fatigueTrial.finding
                  ? 'success'
                  : !f.affected
                    ? 'primary'
                    : f.retained.length
                      ? 'warning'
                      : 'error'
              }
              sub={t(
                repaired && f.id === fatigueTrial.finding
                  ? 'rcNewResult'
                  : after
                    ? 'rtLeft'
                    : 'rtSources',
                {
                  count: f.retained.length,
                  total: f.documents.length,
                },
              )}
            />
          ))}
        </Box>
        {cardArrows(findings, direct)}
        <Box sx={pair}>{cardNodes(direct)}</Box>
        {cardArrows(direct, indirect)}
        <Box sx={{ width: '74%', mx: 'auto' }}>{cardNodes(indirect)}</Box>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {t(repaired ? 'rcGraphHelp' : after ? 'rtTwoPaths' : 'rtTap')}
      </Typography>
    </Stack>
  );
}
