import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ArrowForwardRounded';
import Check from '@mui/icons-material/CheckRounded';
import { StatusBadge } from '../components/ui';
import {
  acupunctureDependencies,
  deareReview,
  fatigueTrial,
  recordRetraction,
  simulatedDocument,
} from './acupunctureRetraction';
import {
  canSign,
  caseProjection,
  linkFinding,
  publishedRevision,
  readRevision,
  recordRecovery,
  recoveryQueue,
  type Snapshot,
  signDecisions,
  type Decision,
  type DependencyProjection,
  type RetractionCase,
} from './dependencies';
import { RetractionGraph } from './RetractionGraph';
import { RecoveryHistory, RecoveryReview, ReplacementSource } from './RecoveryReview';
import { CardReading, NoticeText, ReadingList, Trace } from './RetractionReading';
import { editionDate } from './cardVersions';
import { useCopy } from './useCopy';

function Decisions({
  state,
  projection,
  save,
  inspect,
}: {
  state: RetractionCase;
  projection: DependencyProjection;
  save: (state: RetractionCase) => void;
  inspect: (id: string) => void;
}) {
  const { t, lang } = useCopy();
  const signed = state.signature;
  return (
    <Stack gap={1.5}>
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t(signed ? 'rtDecided' : 'rtDecide')}
      </Typography>
      {signed ? (
        <StatusBadge tone="success" label={t('rtSigned', { date: editionDate(signed.at, lang) })} />
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t('rtRules')}
        </Typography>
      )}
      <Stack divider={<Divider />}>
        {projection.affected.map((card) => {
          const choice = state.choices[card.id];
          const option = (value: Decision) => (
            <Button
              aria-pressed={choice === value}
              aria-label={t('rtChoose_' + value) + ' · ' + t('rt_' + card.id)}
              onClick={() => save({ ...state, choices: { ...state.choices, [card.id]: value } })}
              color={value === 'warning' ? 'warning' : 'error'}
              variant={choice === value ? 'contained' : 'outlined'}
              startIcon={choice === value ? <Check /> : undefined}
              sx={{ px: 1.75 }}
            >
              {t('rtChoose_' + value)}
            </Button>
          );
          return (
            <Stack key={card.id} gap={0.85} pb={1.6} pt={0.4}>
              <Button
                onClick={() => inspect(card.id)}
                endIcon={<Next />}
                sx={{ alignSelf: 'start', py: 0, pl: 0, pr: 1, fontSize: 17 }}
              >
                {t('rt_' + card.id)}
              </Button>
              <Typography variant="body2">{t('rtReview_' + card.id)}</Typography>
              {signed ? (
                <StatusBadge
                  tone={choice === 'warning' ? 'warning' : 'error'}
                  label={t('rtStatus_' + choice)}
                />
              ) : (
                <Stack direction="row" gap={1} flexWrap="wrap">
                  {card.complete && option('warning')}
                  {option('suspended')}
                </Stack>
              )}
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}

type Page = 'graph' | 'decisions' | 'readings';
type Detail = { kind: 'notice' | 'source' } | { kind: 'trace' | 'card' | 'review'; id: string };
export function RetractionDialog({
  state,
  save,
  close,
  readingOnly,
}: {
  state?: RetractionCase;
  save: (state: RetractionCase) => void;
  close: () => void;
  readingOnly: boolean;
}) {
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [page, setPage] = useState<Page>(readingOnly ? 'readings' : 'graph');
  const [snapshot, setSnapshot] = useState<Snapshot>('current');
  const [trail, setTrail] = useState<Detail[]>([]);
  const detail = trail[trail.length - 1];
  const selected = detail && 'id' in detail ? detail.id : undefined;
  const current = caseProjection(acupunctureDependencies, state);
  const historical = page === 'graph' && snapshot !== 'current';
  const reading = trail.find((item) => item.kind === 'card');
  const pinned =
    reading?.kind === 'card' && state?.recovery && !publishedRevision(state, reading.id);
  const projection =
    pinned || historical
      ? caseProjection(acupunctureDependencies, state, pinned ? 'withdrawal' : snapshot)
      : current;
  const queue = state ? recoveryQueue(acupunctureDependencies, state) : [];
  const next = queue.find((item) => item.step === 'approve' || item.step === 'publish');
  const card = current.cards.find((c) => c.id === selected);
  function go(next: Page) {
    setPage(next);
    setTrail([]);
    setSnapshot('current');
  }
  const push = (d: Detail) => setTrail([...trail, d]);
  const inspect = (id: string) => push({ kind: 'trace', id });
  const back = () => setTrail(trail.slice(0, -1));
  let action: { label: string; run: () => void; disabled?: boolean } | undefined;
  let body;
  const nextReview = next && {
    label: next.step === 'publish' ? 'rcResume' : 'rcReview_' + next.id,
    run: () => push({ kind: 'review', id: next.id }),
  };
  if (detail?.kind === 'source' && state) {
    body = <ReplacementSource />;
    action = {
      label: 'rcAttach',
      run: () => {
        save(linkFinding(acupunctureDependencies, state, fatigueTrial, new Date().toISOString()));
        go('graph');
      },
    };
  } else if (detail?.kind === 'review' && state && next && next.id === detail.id) {
    body = <RecoveryReview id={detail.id} state={state} inspect={inspect} />;
    const approve = next.step === 'approve';
    action = {
      label: approve ? 'rcApprove' : 'rcPublish_' + next.id,
      run: () => {
        save(
          recordRecovery(
            acupunctureDependencies,
            state,
            next.id,
            approve ? 'approve' : 'publish',
            new Date().toISOString(),
          ),
        );
        if (!approve) go('graph');
      },
    };
  } else if (detail?.kind === 'notice') {
    body = (
      <Stack gap={2.25}>
        <NoticeText state={state} />
        <Divider />
        <Typography fontWeight={700}>{t('rtImmediate')}</Typography>
        <Typography>{t('rtConfirmHint')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('rtLocal')}
        </Typography>
      </Stack>
    );
    action = {
      label: 'rtConfirm',
      run: () => {
        save(recordRetraction(new Date().toISOString()));
        go('graph');
      },
    };
  } else if (detail?.kind === 'trace') {
    body = (
      <Stack gap={2}>
        {pinned && reading?.kind === 'card' && state?.choices[reading.id] === 'suspended' && (
          <StatusBadge tone="pending" label={t('rcPinned')} />
        )}
        {historical && (
          <StatusBadge
            tone="warning"
            label={t(snapshot === 'withdrawal' ? 'rcHistoryHint' : 'rtHistory')}
          />
        )}
        {detail.id === simulatedDocument && state ? (
          <NoticeText state={state} />
        ) : (
          <Typography component="h3" variant="h5" fontWeight={700}>
            {detail.id === deareReview.id
              ? deareReview.publication?.title
              : detail.id === fatigueTrial.document
                ? t('rcMatch')
                : detail.id === simulatedDocument
                  ? t('rtPaper')
                  : t('rt_' + detail.id)}
          </Typography>
        )}
        {state &&
          detail.id !== simulatedDocument &&
          detail.id !== deareReview.id &&
          detail.id !== fatigueTrial.document && (
            <Typography color="text.secondary">{t('rtTraceScope')}</Typography>
          )}
        <Trace id={detail.id} projection={projection} />
        {detail.id !== simulatedDocument &&
          detail.id !== deareReview.id &&
          detail.id !== fatigueTrial.document &&
          state && (
            <Button variant="outlined" onClick={() => inspect(simulatedDocument)}>
              {t('rtViewNotice')}
            </Button>
          )}
      </Stack>
    );
    action = {
      label:
        trail[0]?.kind === 'review'
          ? 'rcBackPreview'
          : page === 'readings'
            ? 'rtReturnRead'
            : page === 'decisions'
              ? 'rtReturnReview'
              : 'rtReturnGraph',
      run: () =>
        setTrail(page === 'readings' || trail[0]?.kind === 'review' ? trail.slice(0, 1) : []),
    };
  } else if (detail?.kind === 'card' && card) {
    body = <CardReading card={card} state={state} />;
    action = { label: 'rtTrace', run: () => inspect(card.id) };
  } else if (page === 'decisions' && state?.recovery) {
    body = <RecoveryHistory state={state} inspect={inspect} />;
    action = nextReview ?? { label: 'rtShow', run: () => go('readings') };
  } else if (page === 'decisions' && state) {
    body = <Decisions state={state} projection={current} inspect={inspect} save={save} />;
    action = state.signature
      ? { label: 'rtShow', run: () => go('readings') }
      : {
          label: 'rtSign',
          disabled: !canSign(current, state.choices),
          run: () => {
            save(signDecisions(acupunctureDependencies, state, new Date().toISOString()));
            go('readings');
          },
        };
  } else if (page === 'readings') {
    body = (
      <ReadingList
        state={state}
        projection={current}
        open={(id) => {
          if (readingOnly && state) save(readRevision(state, id));
          push({ kind: 'card', id });
        }}
      />
    );
    if (!readingOnly) action = { label: 'rtReturnGraph', run: () => go('graph') };
  } else {
    body = (
      <RetractionGraph
        state={state}
        projection={projection}
        snapshot={snapshot}
        change={setSnapshot}
        inspect={inspect}
      />
    );
    if (historical) action = { label: 'rcBackCurrent', run: () => setSnapshot('current') };
    else if (!state) action = { label: 'rtStart', run: () => push({ kind: 'notice' }) };
    else if (!state.signature) action = { label: 'rtReview', run: () => go('decisions') };
    else if (!state.recovery) action = { label: 'rcStart', run: () => push({ kind: 'source' }) };
    else action = nextReview ?? { label: 'rtShow', run: () => go('readings') };
  }
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby="dependency-title"
      slotProps={{ backdrop: { sx: { bgcolor: 'background.default' } } }}
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 44 },
        '& .MuiIconButton-root': { width: 44, height: 44 },
      }}
    >
      <DialogTitle component="div" sx={{ px: { xs: 2, sm: 3 }, pt: 1, pb: 0 }}>
        <Stack direction="row" gap={0.75} alignItems="center">
          {detail && (
            <IconButton aria-label={t('back')} onClick={back} edge="start">
              <Back />
            </IconButton>
          )}
          <Stack flex={1} py={0.65}>
            <Typography variant="body2" color="warning.main" fontWeight={700}>
              {t(page === 'readings' ? 'rtPractice' : 'rtSimulation')}
            </Typography>
            <Typography
              id="dependency-title"
              component="h2"
              fontSize={18}
              lineHeight={1.35}
              fontWeight={700}
            >
              {t('rtTitle')}
            </Typography>
          </Stack>
          <IconButton aria-label={t('close')} onClick={close} edge="end">
            <Close />
          </IconButton>
        </Stack>
        {!detail && !readingOnly && (
          <Tabs
            value={page}
            variant="fullWidth"
            onChange={(_, v: Page) => go(v)}
            aria-label={t('rtViews')}
            sx={{ '& .MuiTab-root': { minWidth: 0, px: 0.5 } }}
          >
            <Tab value="graph" label={t('rtGraph')} />
            {state && <Tab value="decisions" label={t('rtDecisions')} />}
            <Tab value="readings" label={t('rtCards')} />
          </Tabs>
        )}
      </DialogTitle>
      <DialogContent
        key={page + trail.length + selected + (detail?.kind === 'review' ? next?.step : '')}
        dividers
        sx={{ p: { xs: 2.25, sm: 3 } }}
      >
        {body}
      </DialogContent>
      {action && (
        <DialogActions sx={{ px: 2.25, pt: 1.4, pb: 'calc(12px + env(safe-area-inset-bottom))' }}>
          <Button
            variant="contained"
            fullWidth
            disabled={action.disabled}
            onClick={action.run}
            key={action.label}
            endIcon={<Next />}
          >
            {t(action.label)}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
