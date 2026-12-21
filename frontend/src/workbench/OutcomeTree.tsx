import { useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Divider,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import ArrowOutward from '@mui/icons-material/ArrowOutwardRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import Hub from '@mui/icons-material/HubOutlined';
import ExpandMore from '@mui/icons-material/ExpandMoreRounded';
import Explain from '@mui/icons-material/HelpOutlineRounded';
import { SectionCard, StatusBadge } from '../components/ui';
import { DocumentLink } from './ClinicalBrief';
import { CompactEstimate } from './Estimate';
import { evidenceFor, type Corpus, type ReviewMap } from './model';
import { OutcomeExplanation } from './OutcomeExplanation';
import { ReviewContribution } from './ReviewContribution';
import type { Projection } from './projection';
import type { ReadingProps } from './Reading';
import { groupFor, selectFinding } from './reportSets';
import { useCopy } from './useCopy';

type Props = ReadingProps & {
  map: ReviewMap;
  graph: Projection;
  corpus: Corpus;
  onExport: () => void;
};

function ResultLink({ id, q, selection: s, change, inspect }: ReadingProps & { id: string }) {
  const { t, lang } = useCopy();
  const a = evidenceFor(q, id);
  const e = a.estimate!;
  const name = q.branches.find((b) => b.id === id)!.term.name;
  return (
    <Stack gap={0.75} py={1.5}>
      <Stack direction="row" alignItems="baseline" flexWrap="wrap" columnGap={1}>
        <Typography
          aria-current={id === s.focus ? 'true' : undefined}
          fontSize={14}
          color="primary"
          fontWeight={700}
          sx={id === s.focus ? { borderBottom: 2 } : undefined}
        >
          {id}
        </Typography>
        <Typography component="h4" fontSize={15} fontWeight={700}>
          {t(name)}
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t(e.time)}
      </Typography>
      <CompactEstimate estimate={e} />
      <Typography variant="body2">{t(a.statement)}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t('certaintyShort')} · {t(a.certainty).toLocaleLowerCase(lang)}
      </Typography>
      <Stack direction="row" flexWrap="wrap" columnGap={1}>
        <Button
          size="small"
          variant="outlined"
          sx={{ minHeight: 44 }}
          startIcon={<Article />}
          aria-label={t('readSource') + ' · ' + id}
          onClick={() => {
            change({ ...selectFinding(q, s, id), resultOpen: true });
            inspect(id);
          }}
        >
          {t('shortEvidence')}
        </Button>
        <Button
          size="small"
          sx={{ minHeight: 44 }}
          startIcon={<Hub />}
          aria-label={t('hyper') + ' · ' + id}
          onClick={() =>
            change(
              {
                ...selectFinding(q, s, id),
                participant: e.outcome,
                reading: 'hyper',
                resultOpen: true,
                showSources: s.reportId !== undefined && s.focus === id,
              },
              true,
            )
          }
        >
          {t('hyper')}
        </Button>
      </Stack>
    </Stack>
  );
}

// Parallel finding links share a visual branch. Disclosure never changes the graph's scope.
export function OutcomeTree(props: Props) {
  const { q, graph, map, selection: s, change, onExport } = props;
  const { t, lang } = useCopy();
  const { palette } = useTheme();
  const selected = groupFor(map, s.focus);
  const [explaining, explain] = useState(false);
  const [comparing, compare] = useState(false);
  const outcomes = graph.nodes.filter((n) => n.column === 2);
  const guidance = q.brief?.guidance;
  return (
    <SectionCard>
      <Stack gap={1.5} maxWidth={780} mx="auto">
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={0.5}
        >
          <Typography color="primary" fontSize={14} fontWeight={700}>
            {t(q.scope)}
          </Typography>
          <StatusBadge tone="warning" label={t('draft')} />
        </Stack>
        <Box>
          <Typography
            component="h2"
            fontSize={{ xs: 19, sm: 23 }}
            fontWeight={700}
            lineHeight={1.3}
            sx={{ textWrap: 'balance' }}
          >
            {t(q.conditions[0].name)}{' '}
            <Box component="span" color="text.secondary" fontSize="0.82em">
              {t('against')}
            </Box>{' '}
            {t(q.conditions[1].name).toLocaleLowerCase(lang)}
          </Typography>
          <Typography mt={0.75} variant="body2" color="text.secondary">
            {t('synthesisScope')}
          </Typography>
        </Box>
        {s.isolateOutcome && (
          <Button
            sx={{ alignSelf: 'start', minHeight: 44 }}
            onClick={() =>
              change({ isolateOutcome: false, outcomeOpen: false, reading: 'consensus' }, true)
            }
          >
            ← {t('allOutcomes')}
          </Button>
        )}
        <Box component="ul" aria-label={t('outcomes')} sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {outcomes.map((node, index) => {
            const group = groupFor(map, node.assertion);
            const active = group === selected;
            const open = active && !!s.outcomeOpen;
            const links = graph.links.filter((l) => l.to === node.id);
            const count = new Set(links.map((l) => evidenceFor(q, l.assertion).source.id)).size;
            const last = index === outcomes.length - 1;
            return (
              <Box
                component="li"
                key={node.id}
                sx={{
                  pl: 3.75,
                  pb: 0.75,
                  position: 'relative',
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    bottom: last ? 'auto' : 0,
                    height: last ? 27 : undefined,
                    left: 7,
                    borderLeft: '2px solid',
                    borderColor: 'divider',
                  },
                  '&::after': {
                    content: '""',
                    position: 'absolute',
                    left: 8,
                    top: 26,
                    width: 22,
                    borderTop: '2px solid',
                    borderColor: 'divider',
                  },
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    zIndex: 1,
                    left: 1,
                    top: 20,
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    border: '2px solid',
                    borderColor: active ? 'primary.main' : 'text.secondary',
                    bgcolor: active ? 'primary.main' : 'background.paper',
                  }}
                />
                <Box
                  sx={{
                    borderRadius: 1.75,
                    bgcolor: active ? alpha(palette.primary.main, 0.065) : 'transparent',
                  }}
                >
                  <ButtonBase
                    aria-expanded={open}
                    aria-current={active ? 'true' : undefined}
                    sx={{
                      display: 'flex',
                      gap: 0.5,
                      textAlign: 'left',
                      justifyContent: 'space-between',
                      py: 1.25,
                      px: 1.5,
                      width: '100%',
                      minHeight: 68,
                      borderRadius: 1.75,
                      scrollMarginTop: 92,
                      '&:hover': { bgcolor: 'action.hover' },
                      '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                    }}
                    onClick={(event) => {
                      const button = event.currentTarget;
                      const focus = active ? s.focus : node.assertion;
                      const term = q.branches.find((b) => b.id === focus)!.term.name;
                      change(
                        {
                          focus,
                          node: term,
                          participant: evidenceFor(q, focus).estimate!.outcome,
                          outcomeOpen: !open,
                        },
                        true,
                      );
                      if (!open)
                        requestAnimationFrame(() => button.scrollIntoView?.({ block: 'start' }));
                    }}
                  >
                    <Box component="span">
                      <Typography
                        component="span"
                        display="block"
                        fontWeight={700}
                        fontSize={16}
                        color={active ? 'primary' : 'text.primary'}
                      >
                        {t(node.name)}
                        <Box
                          component="span"
                          fontSize={13}
                          fontWeight={500}
                          whiteSpace="nowrap"
                          ml={1}
                        >
                          {t(count === 1 ? 'oneSource' : 'sourceCountLabel', { count })}
                        </Box>
                      </Typography>
                      <Typography
                        component="span"
                        display="block"
                        fontSize={14}
                        lineHeight={1.45}
                        color="text.secondary"
                      >
                        {t(group.headline)}
                      </Typography>
                    </Box>
                    <ExpandMore
                      color="primary"
                      sx={{ transform: open ? 'rotate(180deg)' : undefined }}
                    />
                  </ButtonBase>
                  {open && (
                    <Stack px={1.5} pb={1.25} divider={<Divider />}>
                      <Stack gap={0.75} pb={1}>
                        <Typography variant="body2">{t(group.note)}</Typography>
                        <Button
                          startIcon={<Explain />}
                          aria-haspopup="dialog"
                          sx={{ alignSelf: 'start', minHeight: 44, px: 0.75 }}
                          onClick={() => explain(true)}
                        >
                          {t('whyConclusion')}
                        </Button>
                        {group === map.groups[0] && map.overlapRoster?.review && (
                          <Button
                            variant="outlined"
                            aria-haspopup="dialog"
                            sx={{ alignSelf: 'start', minHeight: 44 }}
                            onClick={() => compare(true)}
                          >
                            {t('deltaReadOnly')}
                          </Button>
                        )}
                      </Stack>
                      {links.map((l) => (
                        <ResultLink key={l.id} {...props} id={l.assertion} />
                      ))}
                      {!s.isolateOutcome && (
                        <Button
                          sx={{ mt: 1, minHeight: 44 }}
                          onClick={() =>
                            change({ reading: 'consensus', isolateOutcome: true }, true)
                          }
                        >
                          {t('isolateOutcome')}
                        </Button>
                      )}
                    </Stack>
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
        {explaining && <OutcomeExplanation {...props} close={() => explain(false)} />}
        {comparing && <ReviewContribution map={map} close={() => compare(false)} />}
        <Divider />
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          columnGap={1}
        >
          <Typography variant="body2" color="text.secondary">
            {t('exportScope', { count: outcomes.length })}
          </Typography>
          <Button sx={{ minHeight: 44 }} onClick={onExport} endIcon={<ArrowOutward />}>
            {t('export')}
          </Button>
        </Stack>
        {guidance && q.brief && (
          <Box sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1.5 }}>
            <Typography component="h3" fontWeight={700}>
              {t('externalGuidance')}
            </Typography>
            <Typography my={1} variant="body2">
              {t(q.brief.position)}
            </Typography>
            <DocumentLink source={guidance.source} reference={guidance.reference} />
          </Box>
        )}
      </Stack>
    </SectionCard>
  );
}
