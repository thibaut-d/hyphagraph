import { useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Article from '@mui/icons-material/ArticleOutlined';
import Close from '@mui/icons-material/CloseRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import Edit from '@mui/icons-material/EditOutlined';
import { StatusBadge } from '../components/ui';
import { History } from './Audit';
import { BriefPreview } from './BriefPreview';
import { CompactEstimate } from './Estimate';
import { DecisionEditor } from './DecisionEditor';
import { latest, type ReviewRow } from './reviewCase';
import type { DraftItem, EvidenceScope, Question, Revision } from './model';
import { useCopy } from './useCopy';

export function ReviewContext({ q }: { q: Question }) {
  const { t, lang } = useCopy();
  return (
    <Typography component="span" variant="body2" color="text.secondary" display="block">
      {t(q.conditions[0].name)} {t('against')} {t(q.conditions[1].name).toLocaleLowerCase(lang)}
      <Box component="span" display={{ xs: 'block', sm: 'inline' }}>
        <Box component="span" display={{ xs: 'none', sm: 'inline' }}>
          {' '}
          ·{' '}
        </Box>
        {t(q.scope)}
      </Box>
    </Typography>
  );
}

export function MatchLabel({ item }: { item: DraftItem }) {
  const { t } = useCopy();
  return (
    <StatusBadge
      tone={
        item.critical
          ? 'error'
          : item.match === 'exact'
            ? 'success'
            : item.match === 'gap'
              ? 'info'
              : 'warning'
      }
      label={t('case' + item.match) + (item.critical ? ' · ' + t('critical') : '')}
    />
  );
}

function ReadingFork({ item }: { item: DraftItem }) {
  const { t } = useCopy();
  return (
    <Box component="figure" sx={{ m: 0 }} aria-label={t('compareReadings')}>
      <Box
        component="svg"
        aria-hidden="true"
        viewBox="0 0 320 30"
        preserveAspectRatio="none"
        sx={{ display: 'block', width: '100%', height: 30, color: 'primary.main' }}
      >
        <path
          d="M160 0 V12"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        {(['human', 'machine'] as const).map((arm, i) => (
          <path
            key={arm}
            d={i === 0 ? 'M160 12 H85 Q77 12 77 20 V30' : 'M160 12 H235 Q243 12 243 20 V30'}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray={item[arm] ? undefined : '4 4'}
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1.25 }}>
        {(['human', 'machine'] as const).map((arm) => {
          const error = arm === 'machine' && item.fault;
          const key = item[arm];
          return (
            <Stack
              key={arm}
              gap={0.75}
              sx={{
                p: { xs: 1.5, sm: 2 },
                border: 1.5,
                borderColor: error ? 'error.main' : key ? 'primary.main' : 'text.secondary',
                borderStyle: key ? 'solid' : 'dashed',
                borderRadius: 1.75,
                overflowWrap: 'anywhere',
              }}
            >
              <Typography
                variant="body2"
                fontWeight={700}
                color={error ? 'error.main' : 'primary.main'}
              >
                {arm === 'human' ? t('manualReading') + ' · H0' : t('automaticReading') + ' · A0'}
              </Typography>
              {error && (
                <Typography variant="body2" color="error" fontWeight={700}>
                  {t('injected')}
                </Typography>
              )}
              <Typography fontSize={15}>{t(key ?? 'notRecorded')}</Typography>
            </Stack>
          );
        })}
      </Box>
    </Box>
  );
}

type Props = {
  q: Question;
  row: ReviewRow;
  inspect: (id: string) => void;
  events: Revision[];
  append: (e: Revision) => void;
  evidenceScope: EvidenceScope;
  close: () => void;
};

export function DraftComparison({ q, row, inspect, events, append, evidenceScope, close }: Props) {
  const { t } = useCopy();
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [editing, edit] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const { item, author, source, estimate } = row;
  const previous = latest(events, item.id);
  const current = previous ? previous.after : item.human && t(item.human);
  function switchPanel(next: boolean) {
    edit(next);
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  }
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={phone}
      onClose={close}
      aria-labelledby="case-title"
    >
      <DialogTitle
        component="h2"
        ref={title}
        tabIndex={-1}
        id="case-title"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: { xs: 2, sm: 3 },
          py: 1,
          fontSize: 19,
          outline: 'none',
        }}
      >
        {t(estimate.outcome)}
        <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent key={String(editing)} dividers sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
        <Stack gap={1.75}>
          <ReviewContext q={q} />
          {!editing && (
            <Box>
              <MatchLabel item={item} />
              <Typography mt={0.5} fontSize={16} fontWeight={600}>
                {t(item.explanation)}
              </Typography>
            </Box>
          )}
          <Box>
            <Stack
              sx={{ borderRadius: 1.75, bgcolor: 'background.default', px: 1.75, pb: 1.5, pt: 0.5 }}
              gap={0.25}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                columnGap={1}
                alignItems="center"
                flexWrap="wrap"
              >
                <Typography fontWeight={700}>{t(author)}</Typography>
                <Button
                  startIcon={<Article />}
                  size="small"
                  sx={{ minHeight: 44 }}
                  onClick={() => inspect(item.id)}
                  aria-label={t('readSource') + ' · ' + item.id}
                >
                  {t('shortEvidence')} · {item.id}
                </Button>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t(estimate.time)}
              </Typography>
              <CompactEstimate estimate={estimate} />
            </Stack>
            {!editing && <ReadingFork item={item} />}
          </Box>
          {!editing && (
            <>
              <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
                <Typography color="primary" variant="body2" fontWeight={700}>
                  {t('reference')} · R
                </Typography>
                <Typography mt={0.5} fontSize={15}>
                  {t(item.reference)}
                </Typography>
              </Box>
              <Divider />
              <Box role="status">
                <Typography component="h3" fontSize={16} fontWeight={700}>
                  {t('working')} · H1
                </Typography>
                <Typography mt={0.5} variant="body2" color="text.secondary">
                  {previous
                    ? t('lastDecision') + ' · ' + t('recorded_' + previous.action)
                    : t('initialCopy')}
                </Typography>
                <Typography mt={0.5} fontSize={15} sx={{ overflowWrap: 'anywhere' }}>
                  {current ?? t('notRecorded')}
                </Typography>
              </Box>
              {previous && (
                <BriefPreview
                  q={q}
                  inspect={inspect}
                  id={item.id}
                  action={previous.action}
                  change={previous.briefChange}
                  sequence={previous.sequence}
                  evidenceScope={evidenceScope}
                  events={events}
                />
              )}
            </>
          )}
          {editing && (
            <DecisionEditor
              impact={{ q, inspect }}
              pair={item}
              source={source}
              events={events}
              evidenceScope={evidenceScope}
              append={(event) => {
                append(event);
                switchPanel(false);
              }}
            />
          )}
          {previous && <History events={events.filter((e) => e.id === item.id)} />}
          <Typography variant="body2" color="text.secondary">
            {t('sim')} · {t('draft')}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.25 }}>
        <Button
          fullWidth={phone}
          size="large"
          variant={editing ? 'outlined' : 'contained'}
          startIcon={editing ? <ArrowBack /> : <Edit />}
          onClick={() => switchPanel(!editing)}
          sx={{ minHeight: 46 }}
        >
          {t(editing ? 'backToFork' : 'reviewDecision')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
