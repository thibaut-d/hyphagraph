import { useId, useRef, useState } from 'react';
import {
  alpha,
  Box,
  Button,
  Dialog,
  DialogContent,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import Book from '@mui/icons-material/MenuBookRounded';
import Down from '@mui/icons-material/ExpandMoreRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import Partial from '@mui/icons-material/ContrastRounded';
import { topicForStudy, topicLink, type ObservationTopic } from './conceptSearch';
import type { ConceptStudy, ObservationGroup } from './model';
import { StudyEvidence } from './StudyEvidence';
import { useCopy } from './useCopy';

type Branch = ObservationTopic['groups'][number];
export type GraphFocus = { topic?: string; folded: ObservationGroup[] };
type Inspection = { branch: Branch; finding: Branch['findings'][number] };

function Fork({ count }: { count: number }) {
  // Connect the topic to group centres, independent of wrapping or text size.
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      sx={{ width: '100%', height: 32, color: 'primary.main', display: 'block' }}
    >
      {Array.from({ length: count }, (_, i) => {
        const x = ((i + 0.5) * 100) / count;
        return (
          <path
            key={i}
            d={`M50 0 V5 C50 22 ${x} 8 ${x} 27 V32`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </Box>
  );
}

function ObservationBranch({
  branch,
  folded,
  active,
  toggle,
  inspect,
}: {
  branch: Branch;
  folded: boolean;
  active: boolean;
  toggle: () => void;
  inspect: (selection: Inspection) => void;
}) {
  const { t } = useCopy();
  const id = useId();
  const { group, study, findings } = branch;
  const name = study.author + ' · ' + study.year;
  const population = t(group.population, { n: group.total });
  return (
    <Stack component="section" aria-label={name + ' · ' + population} minWidth={0}>
      <Button
        aria-expanded={!folded}
        aria-controls={id}
        onClick={toggle}
        sx={{
          border: 1.5,
          borderColor: active ? 'primary.main' : 'divider',
          bgcolor: (theme) =>
            alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.12 : 0.05),
          borderRadius: '14px',
          alignItems: 'stretch',
          flexDirection: 'column',
          textAlign: 'left',
          p: 1.1,
          gap: 0.5,
          minHeight: 64,
        }}
      >
        <Stack
          component="span"
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          gap={0.25}
        >
          <Typography component="span" fontSize={14} fontWeight={700}>
            {name}
          </Typography>
          <Down sx={{ fontSize: 19, transform: folded ? 'rotate(-90deg)' : undefined }} />
        </Stack>
        <Typography component="span" fontSize={14} color="text.primary" lineHeight={1.35}>
          {population}
        </Typography>
      </Button>
      <Box id={id} hidden={folded}>
        {findings.map((finding, i) => {
          const { term, count, measure } = finding;
          const broader = study.broader?.[term];
          const text = t(broader ?? measure ?? term);
          const amount = t('cgCount', { count, total: group.total });
          return (
            <Box key={term} sx={{ pl: 2.5, position: 'relative', pt: 1.5 }}>
              <Box
                aria-hidden
                sx={{
                  position: 'absolute',
                  top: 0,
                  bottom: i === findings.length - 1 ? 'calc(50% - 6px)' : 0,
                  left: 11,
                  borderLeft: 1.5,
                  borderColor: 'primary.main',
                }}
              />
              <Box
                aria-hidden
                sx={{
                  position: 'absolute',
                  top: 'calc(50% + 6px)',
                  left: 11,
                  width: 9,
                  borderTop: 1.5,
                  borderColor: 'primary.main',
                }}
              />
              <Button
                onClick={() => inspect({ branch, finding })}
                fullWidth
                aria-label={[text, amount, name].join(' · ')}
                sx={{
                  textAlign: 'left',
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  gap: 0.5,
                  p: 1.1,
                  border: 1,
                  borderStyle: broader ? 'dashed' : 'solid',
                  borderColor: broader ? 'warning.main' : 'divider',
                  borderRadius: '12px',
                  minHeight: 70,
                  color: 'text.primary',
                }}
              >
                <Typography component="span" lineHeight={1.28} fontWeight={600} fontSize={15}>
                  {text}
                </Typography>
                <Stack
                  component="span"
                  direction="row"
                  alignItems="center"
                  gap={0.6}
                  color={broader ? 'warning.main' : 'primary.main'}
                >
                  {broader && <Partial sx={{ fontSize: 16 }} />}
                  <Typography component="span" fontSize={14} fontWeight={700}>
                    {count} / {group.total}
                  </Typography>
                  <Next sx={{ ml: 'auto', fontSize: 18 }} />
                </Stack>
              </Button>
            </Box>
          );
        })}
      </Box>
    </Stack>
  );
}

export function ObservationGraph({
  topics,
  compareTopics,
  active,
  select,
  focus,
  changeFocus,
  openArticle,
  openMatrix,
}: {
  topics: ObservationTopic[];
  compareTopics?: () => void;
  active: ConceptStudy;
  select: (study: ConceptStudy) => void;
  focus: GraphFocus;
  changeFocus: (focus: GraphFocus) => void;
  openArticle: (destination: string) => void;
  openMatrix: () => void;
}) {
  const { t } = useCopy();
  const [inspection, inspect] = useState<Inspection>();
  const header = useRef<HTMLDivElement>(null);
  const id = useId();
  const topic = topicForStudy(topics, active, focus.topic);
  const others = topics.filter((item) => item !== topic);
  const jump = (next: ObservationTopic) => {
    changeFocus({ topic: next.label, folded: [] });
    if (!next.groups.some((g) => g.study === active)) select(next.groups[0].study);
    header.current?.focus({ preventScroll: true });
    header.current?.scrollIntoView?.({ block: 'start' });
  };
  const { branch, finding } = inspection ?? {};
  return (
    <Stack
      gap={1.75}
      ref={header}
      role="group"
      tabIndex={-1}
      aria-label={t('cgGraphScope')}
      sx={{ outline: 'none', scrollMarginTop: 100 }}
    >
      {topic ? (
        <>
          <Typography variant="body2" color="text.secondary" lineHeight={1.45}>
            {t('cgHint')}
          </Typography>
          <Box>
            <Box display="flex" justifyContent="center">
              <Button
                variant="contained"
                endIcon={<Book />}
                disabled={!topic.destination}
                aria-label={t('cxRead', { name: t(topic.label) })}
                onClick={() => topic.destination && openArticle(topic.destination)}
                sx={{ px: 2.5, minHeight: 46, fontSize: 17, fontWeight: 700, lineHeight: 1.3 }}
              >
                {t(topic.label)}
              </Button>
            </Box>
            <Fork count={topic.groups.length} />
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(' + topic.groups.length + ',minmax(0,1fr))',
                columnGap: 1.5,
              }}
            >
              {topic.groups.map((item) => {
                const { study, group } = item;
                const folded = focus.folded.includes(group);
                return (
                  <Box key={study.url}>
                    <ObservationBranch
                      branch={item}
                      folded={folded}
                      active={active === study}
                      toggle={() => {
                        changeFocus({
                          topic: topic.label,
                          folded: folded
                            ? focus.folded.filter((g) => g !== group)
                            : [...focus.folded, group],
                        });
                        if (folded) select(study);
                      }}
                      inspect={(entry) => {
                        changeFocus({ ...focus, topic: topic.label });
                        select(study);
                        inspect(entry);
                      }}
                    />
                  </Box>
                );
              })}
            </Box>
          </Box>
          {!!topic.gaps.length && (
            <Stack gap={0.25} role="note">
              <Typography variant="body2" color="text.secondary">
                {t('cgGap')}
              </Typography>
              <Typography fontWeight={600} lineHeight={1.35}>
                {topic.gaps.map((term) => t(term)).join(' · ')}
              </Typography>
            </Stack>
          )}
        </>
      ) : (
        <Stack gap={1}>
          <Typography fontWeight={700}>
            {t(topics.length ? 'cgNoStudy' : 'cgNone', {
              name: active.author + ' · ' + active.year,
            })}
          </Typography>
          {topics.length ? (
            <Typography variant="body2" color="text.secondary">
              {t(active.population)}
            </Typography>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                {t('cgRecruitment')}
              </Typography>
              <Divider />
              <StudyEvidence active={active} />
            </>
          )}
          <Button
            variant="outlined"
            sx={{ alignSelf: 'start', minHeight: 44 }}
            onClick={openMatrix}
          >
            {t('cgMatrix')}
          </Button>
        </Stack>
      )}
      {compareTopics && (
        <Button
          aria-haspopup="dialog"
          variant="outlined"
          sx={{ minHeight: 46 }}
          onClick={compareTopics}
        >
          {t('tcFromGraph')}
        </Button>
      )}
      {!!others.length && (
        <Stack gap={0.75}>
          <Divider sx={{ mb: 0.6 }} />
          <Typography component="h3" fontSize={16} fontWeight={700}>
            {t('cgOtherTopics')}
          </Typography>
          <Stack divider={<Divider />}>
            {others.map((next) => {
              const reason = topicLink(topic, next);
              return (
                <Button
                  key={next.label}
                  aria-label={t(next.label)}
                  aria-description={reason ? t(reason) : undefined}
                  onClick={() => jump(next)}
                  sx={{
                    justifyContent: 'space-between',
                    pl: 0,
                    pr: 0.5,
                    py: 1,
                    textAlign: 'left',
                    minHeight: 46,
                  }}
                  endIcon={<Next />}
                >
                  <Stack component="span" gap={0.3}>
                    <Typography component="span" lineHeight={1.35} fontWeight={700}>
                      {t(next.label)}
                    </Typography>
                    {reason && (
                      <Typography
                        component="span"
                        variant="body2"
                        lineHeight={1.4}
                        color="text.secondary"
                      >
                        {t(reason)}
                      </Typography>
                    )}
                  </Stack>
                </Button>
              );
            })}
          </Stack>
        </Stack>
      )}
      <Typography color="warning.main" variant="caption" fontWeight={700}>
        {t('sim')}
      </Typography>
      {branch && finding && (
        <Dialog
          open
          onClose={() => inspect(undefined)}
          aria-labelledby={id}
          fullWidth
          maxWidth="xs"
          sx={{ '& .MuiDialog-container': { alignItems: { xs: 'end', sm: 'center' } } }}
          slotProps={{
            paper: {
              sx: {
                m: { xs: 0, sm: 4 },
                width: { xs: '100%', sm: 'calc(100% - 64px)' },
                borderRadius: { xs: '22px 22px 0 0', sm: '20px' },
              },
            },
          }}
        >
          <DialogContent sx={{ px: 2.5, pt: 1.2, pb: 2.5 }}>
            <Stack gap={1.3}>
              <Button
                startIcon={<Back />}
                onClick={() => inspect(undefined)}
                sx={{ alignSelf: 'start', minHeight: 44 }}
              >
                {t('cgBack')}
              </Button>
              <Typography id={id} component="h2" fontSize={19} fontWeight={700} lineHeight={1.3}>
                {t(branch.study.broader?.[finding.term] ?? finding.measure ?? finding.term)} ·{' '}
                <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                  {t('cgCount', { count: finding.count, total: branch.group.total })}
                </Box>
              </Typography>
              <Divider />
              <StudyEvidence active={branch.study} />
              <Button variant="outlined" sx={{ minHeight: 46 }} onClick={openMatrix}>
                {t('cgMatrix')}
              </Button>
            </Stack>
          </DialogContent>
        </Dialog>
      )}
    </Stack>
  );
}
