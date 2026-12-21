import { useEffect, useRef, useState } from 'react';
import {
  Button,
  ButtonBase,
  Checkbox,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import History from '@mui/icons-material/HistoryRounded';
import { StatusBadge } from '../components/ui';
import type { ManualDraft } from './manual';
import type { ManualProjection } from './manualConsensus';
import type { AcupunctureProjection } from './acupunctureCase';
import { ConsensusEvidence } from './ConsensusEvidence';
import {
  canRecord,
  recordCardDecision,
  reviewState,
  type CardDecision,
  type CardItem,
  type Input,
} from './cardDecisions';
import { CardHistory } from './CardHistory';
import { useCopy } from './useCopy';

type State = ReturnType<typeof reviewState>;
const tones = {
  pending: 'pending',
  approve: 'success',
  request: 'warning',
  propose: 'info',
  reopen: 'info',
  stale: 'warning',
  defer: 'pending',
} as const;

function ReviewList({
  items,
  log,
  open,
  history,
}: {
  items: CardItem[];
  log: CardDecision[];
  open: (item: CardItem) => void;
  history: () => void;
}) {
  const { t } = useCopy();
  const rows = items.map((item) => ({ item, state: reviewState(log, item) }));
  const done = rows.filter((r) => r.state.status === 'approve').length;
  return (
    <Stack gap={1.75}>
      <Typography variant="body2" lineHeight={1.5}>
        {t(done === items.length ? 'crDone' : 'crIntro')}
      </Typography>
      <Typography role="status" fontWeight={700} fontSize={15}>
        {done ? t('crStatus', { count: done, total: items.length }) : t('crNone')}
      </Typography>
      <Stack gap={1.25}>
        {rows.map(({ item, state }) => (
          <ButtonBase
            key={item.section}
            data-review={item.section}
            onClick={() => open(item)}
            sx={{
              textAlign: 'left',
              py: 1.55,
              pl: 1.75,
              pr: 1,
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              gap: 1,
              '&:hover': { borderColor: 'primary.main' },
              '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
            }}
          >
            <Stack component="span" gap={0.65} flex={1} minWidth={0}>
              <Typography component="span" fontSize={17} fontWeight={700}>
                {t('crTitle_' + item.section)}
              </Typography>
              <Typography component="span" variant="body2" color="text.secondary">
                {item.citation}
              </Typography>
              <StatusBadge tone={tones[state.status]} label={t('crState_' + state.status)} />
              {state.current && state.status !== 'approve' && (
                <Typography component="span" fontSize={14} lineHeight={1.4}>
                  {state.current.reason}
                </Typography>
              )}
            </Stack>
            <Next color="primary" />
          </ButtonBase>
        ))}
      </Stack>
      {!!log.length && (
        <Button sx={{ alignSelf: 'start' }} onClick={history} startIcon={<History />}>
          {t('crHistory')} ({log.length})
        </Button>
      )}
      <Typography variant="body2" color="text.secondary">
        {t('crPrivacy')}
      </Typography>
    </Stack>
  );
}

const quote = { bgcolor: 'background.default', p: 1.65, borderRadius: 1.75 };
function Wording({
  item,
  state,
  input,
  set,
  seen,
  inspect,
}: {
  item: CardItem;
  state: State;
  input: Input;
  set: (patch: Partial<Input>) => void;
  seen: boolean;
  inspect: () => void;
}) {
  const { t } = useCopy();
  const { current, candidate, status } = state;
  const revised = candidate !== item.wording;
  const { action } = input;
  return (
    <Stack gap={1.8}>
      <Stack gap={1}>
        <StatusBadge tone={tones[status]} label={t('crState_' + status)} />
        {status === 'stale' && <Typography variant="body2">{t('crOld')}</Typography>}
        <Stack gap={0.85} sx={quote}>
          <Typography variant="body2" color="primary" fontWeight={700}>
            {t(revised ? 'crPrevious' : 'crText')}
          </Typography>
          {item.fixed.map((s) => (
            <Typography lineHeight={1.45} key={s}>
              {s}
            </Typography>
          ))}
          {item.wording && (
            <Typography fontWeight={700} lineHeight={1.45}>
              {item.wording}
            </Typography>
          )}
        </Stack>
        {revised && (
          <Stack gap={0.65} pl={1.5} py={0.3} sx={{ borderLeft: 3, borderColor: 'primary.main' }}>
            <Typography fontSize={14} color="primary" fontWeight={700}>
              {t(status === 'approve' ? 'crResult' : 'crProposed')}
            </Typography>
            <Typography lineHeight={1.45}>{candidate}</Typography>
          </Stack>
        )}
        {current && (
          <Stack gap={0.5}>
            <Typography fontWeight={700} variant="body2">
              {t('crActor_' + current.actor)}
            </Typography>
            <Typography fontSize={15} lineHeight={1.4}>
              {current.reason}
            </Typography>
          </Stack>
        )}
      </Stack>
      <Button
        variant="outlined"
        endIcon={<Next />}
        sx={{
          textTransform: 'none',
          justifyContent: 'space-between',
          py: 1,
          px: 1.6,
          textAlign: 'left',
        }}
        onClick={inspect}
      >
        <Stack component="span" gap={0.3}>
          <Typography component="span" fontWeight={700} fontSize={15}>
            {t('crEvidence')}
          </Typography>
          <Typography component="span" fontSize={14} color="text.secondary">
            {item.citation}
          </Typography>
        </Stack>
      </Button>
      <Divider />
      <Stack gap={1} role="group" aria-label={t('crActions')}>
        {status !== 'request' && (
          <Typography fontSize={16} component="h3" fontWeight={700}>
            {t('crActions')}
          </Typography>
        )}
        {state.actions.map((a) => (
          <Button
            variant={a === action ? 'contained' : 'outlined'}
            aria-pressed={a === action}
            key={a}
            onClick={() => set({ action: a, checked: false })}
          >
            {t('crAction_' + a)}
          </Button>
        ))}
      </Stack>
      {action === 'approve' &&
        (seen ? (
          <FormControlLabel
            control={
              <Checkbox checked={input.checked} onChange={(_, checked) => set({ checked })} />
            }
            label={t('crChecked')}
          />
        ) : (
          <Typography role="status" color="warning.main" variant="body2">
            {t('crMustCheck')}
          </Typography>
        ))}
      {action === 'propose' && (
        <>
          <Typography variant="body2" color="text.secondary">
            {t('crRequestNote')}
          </Typography>
          <TextField
            multiline
            minRows={2}
            maxRows={6}
            required
            label={t(item.wording ? 'crCorrection' : 'crClarify')}
            value={input.proposal}
            onChange={(e) => set({ proposal: e.target.value })}
          />
        </>
      )}
      {action === 'reopen' && (
        <Typography variant="body2" color="text.secondary">
          {t('crRevoked')}
        </Typography>
      )}
      {action && (
        <TextField
          multiline
          minRows={2}
          maxRows={6}
          required
          label={t(
            action === 'request'
              ? 'crReasonRequest'
              : action === 'propose'
                ? 'crReasonAuthor'
                : 'crReason',
          )}
          value={input.reason}
          onChange={(e) => set({ reason: e.target.value })}
        />
      )}
    </Stack>
  );
}

const blank: Input = { reason: '', checked: false, proposal: '' };
export function CardReading({
  items,
  draft,
  group,
  study,
  update,
  exit,
  close,
}: {
  items: CardItem[];
  draft: ManualDraft;
  group: ManualProjection;
  study: AcupunctureProjection;
  update: (d: ManualDraft) => void;
  exit: () => void;
  close: () => void;
}) {
  const { t } = useCopy();
  const log = draft.cardDecisions ?? [];
  const [selected, select] = useState<CardItem['section']>();
  const [input, change] = useState<Input>(blank);
  const [history, showHistory] = useState(false);
  const [evidence, inspect] = useState(false);
  const [seen, mark] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [selected, history, evidence]);
  const item = items.find((r) => r.section === selected);
  const state = item && reviewState(log, item);
  const author = state?.status === 'request' && input.action !== 'reopen';
  const open = (row: CardItem) => {
    const s = reviewState(log, row);
    change({
      ...blank,
      proposal: s.candidate,
      action: s.status === 'request' ? 'propose' : undefined,
    });
    mark(false);
    select(row.section);
  };
  const back = () => {
    if (evidence) {
      inspect(false);
      mark(true);
    } else if (history) showHistory(false);
    else if (item) select(undefined);
    else exit();
  };
  const deciding = item && state && !evidence;
  const next = () => {
    if (!deciding) {
      back();
      return;
    }
    update(recordCardDecision(draft, item, input, new Date().toISOString()));
    select(undefined);
  };
  const title = history
    ? 'crHistory'
    : evidence
      ? 'crSourceTitle'
      : item
        ? 'crTitle_' + item.section
        : 'crTitle';
  const submit = author ? 'crSubmit' : 'crSave';
  return (
    <>
      <DialogTitle component="div" sx={{ px: { xs: 2.5, sm: 3 }, pt: 1.5, pb: 0 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography fontWeight={700} fontSize={14} color="warning.main">
            {t('crSimulation')}
            {!history && ' · ' + t(author ? 'crActor_author' : 'crActor_reviewer')}
          </Typography>
          <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent key={title} sx={{ px: { xs: 2.5, sm: 3 }, pb: 3, overflowWrap: 'anywhere' }}>
        <Typography
          id="author-title"
          tabIndex={-1}
          component="h2"
          ref={heading}
          sx={{ outline: 'none', mt: 0.75 }}
          fontSize={{ xs: 22, sm: 24 }}
          lineHeight={1.3}
          fontWeight={700}
        >
          {t(title)}
        </Typography>
        <Typography variant="body2" color="text.secondary" mt={0.5} mb={2}>
          {t('crScope', {
            name: t('cgTitle'),
            scope: t(history ? 'crAllScopes' : draft.includeGuidance ? 'cgFrance' : 'cgResearch'),
          })}
        </Typography>
        {history ? (
          <CardHistory log={log} />
        ) : item && state ? (
          evidence ? (
            <ConsensusEvidence group={group} study={study} detail={item.section} />
          ) : (
            <Wording
              item={item}
              state={state}
              seen={seen}
              input={input}
              set={(patch) => change((prev) => ({ ...prev, ...patch }))}
              inspect={() => inspect(true)}
            />
          )
        ) : (
          <ReviewList log={log} items={items} open={open} history={() => showHistory(true)} />
        )}
      </DialogContent>
      <DialogActions
        sx={{
          px: 2,
          py: 1.5,
          borderTop: 1,
          borderColor: 'divider',
          paddingBottom: 'max(12px,env(safe-area-inset-bottom))',
        }}
      >
        {deciding && (
          <IconButton aria-label={t('crBack')} sx={{ width: 44, height: 44 }} onClick={back}>
            <ArrowBack />
          </IconButton>
        )}
        <Button
          variant="contained"
          fullWidth
          disabled={!!deciding && !canRecord(state, input)}
          sx={{ minHeight: 48, flex: 1 }}
          startIcon={deciding ? undefined : <ArrowBack />}
          onClick={next}
        >
          {t(deciding ? submit : evidence ? 'crReturn' : history ? 'crBack' : 'cgBackCard')}
        </Button>
      </DialogActions>
    </>
  );
}
