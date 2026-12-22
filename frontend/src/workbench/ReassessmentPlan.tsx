import { useState } from 'react';
import { Box, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import Checked from '@mui/icons-material/CheckCircleOutlineRounded';
import Waiting from '@mui/icons-material/ScheduleRounded';
import Link from '@mui/icons-material/LinkRounded';
import { ReviewFrame } from './ReviewFrame';
import { useCopy } from './useCopy';
import type { Lane } from './editorialFiles';
import type { Card } from './cardImpact';
import { editionDate, type VersionBook } from './cardVersions';
import {
  editAssignment,
  reassessmentState,
  sendReassessment,
  checkReassessment,
} from './reassessment';
import { CardRoutes, OutcomeEvidence, Paper } from './ReassessmentEvidence';

type Page = 'paper' | 'impact' | 'draft' | 'track' | 'check';
type Props = {
  book: VersionBook;
  lane: Lane;
  save: (book: VersionBook) => void;
  close: () => void;
  queue: (lane: Lane) => void;
  versions: () => void;
};

function Progress({ book, inspect }: { book: VersionBook; inspect: (id: Card) => void }) {
  const { t } = useCopy();
  const { plan, findings, checked, ready, assigned, notes } = reassessmentState(book);
  const items = [
    {
      label: t('rpCommon'),
      status: checked('methods') ? 'rpChecked' : 'rpTodo',
      body: notes.methods ?? t('rpMethod'),
    },
    ...findings.map(({ id }) => ({
      id,
      label: t('rt_' + id),
      status: checked(id) ? 'rpChecked' : assigned.includes(id) ? 'rpTodo' : 'rpLater',
      body:
        notes[id] ??
        (plan.instructions[id].defer
          ? plan.instructions[id].reason
          : plan.instructions[id].question),
    })),
    {
      label: t('rt_summary'),
      status: ready ? 'rpAvailable' : 'rpBlocked',
      body: t(ready ? 'rpReuse' : 'rpInherits'),
    },
  ];
  return (
    <Stack divider={<Divider />}>
      {items.map((item) => {
        const done = item.status === 'rpChecked';
        const Icon = done ? Checked : item.status === 'rpBlocked' ? Link : Waiting;
        const id = 'id' in item ? item.id : undefined;
        return (
          <Stack direction="row" gap={1.2} py={1.6} key={item.label}>
            <Icon color={done ? 'success' : 'primary'} sx={{ mt: 0.25 }} />
            <Stack flex={1} gap={0.45}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="baseline"
                flexWrap="wrap"
                columnGap={1}
              >
                <Typography fontWeight={700}>{item.label}</Typography>
                <Typography
                  color={done ? 'success.main' : 'text.secondary'}
                  fontWeight={700}
                  variant="body2"
                >
                  {t(item.status)}
                </Typography>
              </Stack>
              <Typography variant="body2">{item.body}</Typography>
              {id && (
                <Button sx={{ alignSelf: 'start', px: 0, py: 0 }} onClick={() => inspect(id)}>
                  {t('rpRef')} · {t('rt_' + id)}
                </Button>
              )}
            </Stack>
          </Stack>
        );
      })}
    </Stack>
  );
}

export function ReassessmentPlan({ book, lane, save, close, queue, versions }: Props) {
  const { t, lang } = useCopy();
  const { plan, remaining, canSend, next, stage, ready, checked, notes, resumeDraft } =
    reassessmentState(book);
  const author = lane === 'contribute';
  const [page, go] = useState<Page>(() =>
    author && resumeDraft ? 'draft' : author && stage === 'draft' ? 'paper' : 'track',
  );
  const [detail, inspect] = useState<Card>();
  const [journal, showJournal] = useState(false);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const now = () => new Date().toISOString();
  const back = journal
    ? () => showJournal(false)
    : detail
      ? () => inspect(undefined)
      : page === 'impact'
        ? () => go('paper')
        : page === 'draft'
          ? () => go('impact')
          : page === 'check'
            ? () => go('track')
            : undefined;
  const title = journal
    ? 'rpJournal'
    : detail
      ? 'ciTitle_' + detail
      : page === 'paper'
        ? 'rpIntake'
        : page === 'impact'
          ? 'rpImpact'
          : page === 'draft'
            ? 'rpPlan'
            : page === 'check' && next
              ? next === 'methods'
                ? 'rpReviewMethod'
                : 'ciTitle_' + next
              : sent
                ? 'rpSent'
                : author
                  ? 'rpTrack'
                  : 'rpReviewTitle';

  function action() {
    if (journal || detail)
      return {
        key: detail && !journal && page === 'impact' ? 'rpBackImpact' : 'rpBack',
        run: back!,
      };
    if (page === 'paper') return { key: 'rpStart', run: () => go('impact') };
    if (page === 'impact') return { key: 'rpOrganize', run: () => go('draft') };
    if (page === 'draft')
      return {
        key: 'rpSend',
        disabled: !canSend,
        run: () => {
          save(sendReassessment(book, now()));
          setSent(true);
          go('track');
        },
      };
    if (author && stage === 'deferred') return { key: 'rpResume', run: () => go('draft') };
    if (author) return { key: 'rpQueueReview', run: () => queue('review') };
    if (ready) return { key: 'rpEditions', run: versions };
    if (!next) return { key: 'rpQueueAuthor', run: () => queue('contribute') };
    if (page === 'check')
      return {
        key: 'rpRecord',
        disabled: !note.trim(),
        run: () => {
          save(checkReassessment(book, next, note, now()));
          setNote('');
          go('track');
        },
      };
    return { key: next === 'methods' ? 'rpBegin' : 'ciNext_' + next, run: () => go('check') };
  }

  return (
    <ReviewFrame
      page={journal ? 'journal' : (detail ?? page)}
      title={title}
      author={author}
      back={back}
      close={close}
      history={journal ? undefined : () => showJournal(true)}
      action={action()}
    >
      {journal ? (
        <Stack gap={2} divider={<Divider />}>
          <Stack gap={0.5}>
            <Typography fontWeight={700}>{t('rpLogStart')}</Typography>
            <Typography>
              {t('rpCitation')} · {editionDate(book.events[0].at, lang)}
            </Typography>
          </Stack>
          {plan.log.map((entry, i) => (
            <Stack key={i} gap={0.65}>
              <Typography fontWeight={700}>
                {t(entry.action === 'send' ? 'rpLogSend' : 'rpLogReview')}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {new Date(entry.at).toLocaleString(lang)}
              </Typography>
              {entry.action === 'check' ? (
                <>
                  <Typography fontWeight={700}>
                    {t(entry.target === 'methods' ? 'rpCommon' : 'ciTitle_' + entry.target)}
                  </Typography>
                  <Typography>{entry.note}</Typography>
                </>
              ) : (
                Object.entries(entry.instructions).map(([id, input]) => (
                  <Box key={id}>
                    <Typography fontWeight={700}>
                      {t('ciTitle_' + id)} ·{' '}
                      {t(
                        input.defer
                          ? 'rpLater'
                          : entry.targets.includes(id as Card)
                            ? 'rpTodo'
                            : 'rpChecked',
                      )}
                    </Typography>
                    <Typography>{input.defer ? input.reason : input.question}</Typography>
                  </Box>
                ))
              )}
            </Stack>
          ))}
        </Stack>
      ) : detail ? (
        <OutcomeEvidence book={book} id={detail} />
      ) : page === 'paper' ? (
        <Paper book={book} />
      ) : page === 'impact' ? (
        <CardRoutes book={book} inspect={inspect} />
      ) : page === 'draft' ? (
        <>
          <Stack gap={0.75} sx={{ bgcolor: 'background.default', p: 1.75, borderRadius: 2 }}>
            <Typography color="primary" variant="body2" fontWeight={700}>
              {t('rpCitation')}
            </Typography>
            <Typography fontSize={18} lineHeight={1.35} fontWeight={700}>
              {t(checked('methods') ? 'rpDoneMethod' : 'rpShared')}
            </Typography>
            <Typography>{notes.methods ?? t('rpMethod')}</Typography>
          </Stack>
          <Stack gap={1}>
            <Typography fontWeight={700} fontSize={18}>
              {t('rpQuestions')}
            </Typography>
            {remaining.map((id) => {
              const input = plan.instructions[id];
              const update = (patch: Partial<typeof input>) =>
                save(editAssignment(book, id, patch));
              const label = t('ciTitle_' + id);
              const command = t(input.defer ? 'rpRestore' : 'rpDefer');
              return (
                <Stack key={id} gap={0.5}>
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={0.75}
                    flexWrap="wrap"
                  >
                    <Typography fontWeight={700}>{label}</Typography>
                    <Button
                      aria-label={command + ' · ' + label}
                      sx={{ px: 0 }}
                      onClick={() => update({ defer: !input.defer })}
                    >
                      {command}
                    </Button>
                  </Stack>
                  <TextField
                    multiline
                    fullWidth
                    minRows={2}
                    size="small"
                    value={input.defer ? input.reason : input.question}
                    label={input.defer ? t('rpReason') : undefined}
                    slotProps={{ htmlInput: { 'aria-label': input.defer ? t('rpReason') : label } }}
                    onChange={(event) =>
                      update(
                        input.defer
                          ? { reason: event.target.value }
                          : { question: event.target.value },
                      )
                    }
                  />
                </Stack>
              );
            })}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('rpWait')}
          </Typography>
          <Typography variant="body2" fontWeight={700}>
            {t('rpBeforeSend')}
          </Typography>
          {!remaining.some((id) => !plan.instructions[id].defer) && (
            <Typography role="status" color="warning.main">
              {t('rpNeed')}
            </Typography>
          )}
        </>
      ) : page === 'check' && next ? (
        <>
          {next === 'methods' ? (
            <Paper book={book} brief />
          ) : (
            <>
              <Typography fontWeight={700}>{plan.instructions[next].question}</Typography>
              <Box component="details">
                <summary>{t('rpDoneMethod')}</summary>
                <Typography>{notes.methods}</Typography>
              </Box>
              <OutcomeEvidence book={book} id={next} />
            </>
          )}
          <TextField
            multiline
            minRows={2}
            fullWidth
            label={t('rpNote')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            helperText={next === 'methods' ? t('rpNoteHint') : t('rpUnchanged')}
            placeholder={next === 'methods' ? t('rpMethodsNote') : undefined}
          />
        </>
      ) : (
        <>
          <Stack gap={0.7}>
            <Typography color="primary" variant="body2" fontWeight={700}>
              {t('rpEntry')}
            </Typography>
            <Typography fontSize={21} fontWeight={700} lineHeight={1.3}>
              {t(
                ready
                  ? 'rpReady'
                  : remaining.length === 1
                    ? 'rpWaitingTitle'
                    : author
                      ? 'rpSentTitle'
                      : 'rpReviewLead',
              )}
            </Typography>
            <Typography>
              {t(
                ready
                  ? 'rpReadyText'
                  : stage === 'deferred'
                    ? 'rpWaitingText'
                    : checked('methods')
                      ? 'rpDoneMethod'
                      : author
                        ? 'rpSentLead'
                        : 'rpWait',
              )}
            </Typography>
          </Stack>
          <Progress book={book} inspect={inspect} />
          <Typography variant="body2" color="text.secondary">
            {t('rpUnchanged')}
          </Typography>
        </>
      )}
    </ReviewFrame>
  );
}
