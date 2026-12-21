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
import Bell from '@mui/icons-material/NotificationsNoneRounded';
import Active from '@mui/icons-material/NotificationsActiveRounded';
import Next from '@mui/icons-material/ChevronRightRounded';
import Close from '@mui/icons-material/CloseRounded';
import { SectionCard, StatusBadge } from '../components/ui';
import { useCopy } from './useCopy';
import type { Question } from './model';
import { NoticeLabel } from './ReaderNotice';
import type { Follow, FollowedCard } from './cardFollowing';
import { NotificationInbox, NotificationRow, type InboxControl } from './NotificationInbox';

export function FollowControl({
  question,
  subscription,
  toggle,
}: {
  question: Question;
  subscription?: Follow;
  toggle: (enabled: boolean) => void;
}) {
  const { t } = useCopy();
  const [open, show] = useState(false);
  const following = !!subscription;
  const byTopic = !!subscription?.topics?.length;
  const direct = following && !subscription.topicOnly;
  const label = t(following ? 'followOn' : 'followStart');
  return (
    <>
      <Button
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={() => show(true)}
        sx={{
          minWidth: 44,
          minHeight: 44,
          px: 0.65,
          ml: 'auto',
          gap: 0.5,
          fontSize: 13,
          my: -0.75,
        }}
      >
        {following ? <Active fontSize="small" /> : <Bell fontSize="small" />}
        <Box component="span" sx={{ '@media(max-width:379px)': { display: 'none' } }}>
          {label}
        </Box>
      </Button>
      <Dialog
        open={open}
        onClose={() => show(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="follow-title"
        sx={{
          '& .MuiDialog-paper': { mx: { xs: 2, sm: 4 }, width: '100%', overflowWrap: 'anywhere' },
        }}
      >
        <DialogTitle id="follow-title" sx={{ fontSize: 20, pb: 1 }}>
          {t(following ? 'followManage' : 'followAsk')}
        </DialogTitle>
        <DialogContent>
          <Stack gap={1.6}>
            <Typography fontWeight={700} lineHeight={1.35}>
              {t(question.title)}
            </Typography>
            {byTopic ? (
              <>
                <Typography>
                  {t('subVia', {
                    names: subscription.topics!.map((topic) => t(topic)).join(' · '),
                  })}
                </Typography>
                <Typography>{t('subRetained')}</Typography>
              </>
            ) : (
              <Typography>{t(following ? 'followManageBody' : 'followBody')}</Typography>
            )}
            <Typography color="text.secondary" variant="body2">
              {t('followSession')}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 2, pt: 0 }}>
          <Stack gap={0.5} flex={1}>
            <Button
              variant={following ? 'outlined' : 'contained'}
              sx={{ minHeight: 46 }}
              onClick={() => {
                toggle(!direct);
                show(false);
              }}
            >
              {t(
                byTopic
                  ? direct
                    ? 'subUnpin'
                    : 'subPin'
                  : following
                    ? 'followStop'
                    : 'followConfirm',
              )}
            </Button>
            <Button onClick={() => show(false)} sx={{ minHeight: 44 }}>
              {t(following ? 'close' : 'followCancel')}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>
    </>
  );
}

type ReadActions = { read: (card: FollowedCard) => void; mark: (card: FollowedCard) => void };

function UpdateRow({
  card,
  read,
  mark,
  inList,
}: { card: FollowedCard; inList?: boolean } & ReadActions) {
  const { t, lang } = useCopy();
  const { question, update, unread } = card;
  const paused = update?.kind === 'suspended';
  const revised = update && 'revised' in update && update.revised;
  const date =
    update &&
    new Intl.DateTimeFormat(lang, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(update.at));
  const openLabel = revised
    ? t('pcRead')
    : paused
      ? t('noticeRead')
      : update?.kind === 'published'
        ? t('followEdition', { n: update.number })
        : t('home_practitioner');
  return (
    <Stack gap={1.2} data-followed={question.key}>
      {update && (
        <Stack
          direction="row"
          gap={0.8}
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
        >
          {update.kind === 'published' ? (
            <StatusBadge
              tone={revised ? 'info' : 'success'}
              label={t(revised ? 'pcRevised' : (update.resolution ?? 'pubLive'), {
                n: update.number,
              })}
            />
          ) : (
            <NoticeLabel notice={{ kind: update.kind }} />
          )}
          <Typography variant="body2" color="text.secondary">
            {inList && unread && (
              <Box component="span" color="primary.main" fontWeight={700}>
                {t('followUnread')} ·{' '}
              </Box>
            )}
            {date}
          </Typography>
        </Stack>
      )}
      <Stack gap={0.35}>
        <Typography
          fontSize={18}
          lineHeight={1.3}
          fontWeight={700}
          component="h3"
          sx={{ textWrap: 'balance' }}
        >
          {t(question.title)}
        </Typography>
        <Typography color="text.secondary" variant="body2">
          {t(question.scope)}
        </Typography>
      </Stack>
      {update && (unread || paused) && (
        <Typography lineHeight={1.5}>{paused ? t('noticeStop') : update.reason}</Typography>
      )}
      <Stack direction="row" flexWrap="wrap" gap={0.5} justifyContent="space-between">
        <Button
          variant={unread ? 'contained' : 'outlined'}
          aria-label={openLabel + ' · ' + t(question.title)}
          sx={{ minHeight: 44, px: 1.75, flexGrow: { xs: 1, sm: 0 } }}
          onClick={() => read(card)}
        >
          {openLabel}
        </Button>
        {unread && (
          <Button
            sx={{ minHeight: 44, px: 1.25, flexGrow: { xs: 1, sm: 0 } }}
            onClick={() => mark(card)}
          >
            {t('followMark')}
          </Button>
        )}
      </Stack>
    </Stack>
  );
}

export function FollowedCards({
  cards,
  read,
  mark,
  preview,
  inbox,
  simulation,
}: {
  cards: FollowedCard[];
  preview?: FollowedCard;
  inbox: InboxControl;
  simulation: boolean;
} & ReadActions) {
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const multi =
    cards.length > 1 || simulation || cards.some((card) => card.queued || card.topics?.length);
  const open = !!inbox.filter;
  const show = (value: boolean) => inbox.show(value ? 'all' : undefined);
  const [ack, setAck] = useState<string>();
  const trigger = useRef<HTMLButtonElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  if (!cards.length) return null;
  const count = cards.filter((c) => c.unread).length;
  const markOne = (card: FollowedCard) => {
    mark(card);
    setAck(card.update?.kind === 'suspended' ? 'followStillHeld' : 'followDone');
    (open ? summary.current : trigger.current)?.focus({ preventScroll: true });
  };
  return (
    <Stack component="section" aria-label={t('followTitle')} gap={1}>
      <Button
        ref={trigger}
        onClick={() => {
          setAck(undefined);
          show(true);
        }}
        aria-haspopup="dialog"
        aria-label={
          t(multi ? 'nfTitle' : 'followTitle') +
          ' · ' +
          cards.length +
          (count ? ' · ' + t('followNew', { count }) : '')
        }
        sx={{ minHeight: 44, px: 0.5, gap: 1, justifyContent: 'start' }}
      >
        <Active fontSize="small" />
        <Typography component="span" fontSize={17} fontWeight={700} color="text.primary">
          {t(multi ? 'nfTitle' : 'followTitle')}
        </Typography>
        <Box component="span" sx={{ ml: 'auto', fontSize: 14 }}>
          {count
            ? t('followNew', { count })
            : multi
              ? cards.some((card) => card.queued)
                ? t('followList', { n: cards.length })
                : t('nfAllRead')
              : t('followList', { n: cards.length })}
        </Box>
        <Next fontSize="small" />
      </Button>
      <Box role="status" sx={{ '&:empty': { display: 'none' } }}>
        {ack && !open && (
          <Typography variant="body2" color="text.secondary">
            {t(ack)}
          </Typography>
        )}
      </Box>
      {preview && multi && (
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, overflow: 'hidden' }}>
          <NotificationRow
            card={preview}
            read={(card) => {
              show(true);
              read(card);
            }}
          />
        </Box>
      )}
      {preview && !multi && (
        <SectionCard>
          <UpdateRow card={preview} read={read} mark={markOne} />
        </SectionCard>
      )}
      <Dialog
        open={open}
        fullScreen={small}
        fullWidth
        maxWidth="sm"
        onClose={() => show(false)}
        aria-labelledby="followed-title"
        sx={{
          '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        }}
      >
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Stack gap={0.25}>
              <Typography
                component="h2"
                fontWeight={700}
                fontSize={multi ? 25 : 21}
                lineHeight={1.3}
                id="followed-title"
              >
                {t(multi ? 'nfTitle' : 'followTitle')}
              </Typography>
              {multi && (
                <Typography variant="body2" color="text.secondary">
                  {t('nfCount', { count: cards.length })} · {t('sim')}
                </Typography>
              )}
            </Stack>
            <IconButton
              aria-label={t('close')}
              sx={{ width: 44, height: 44 }}
              onClick={() => show(false)}
            >
              <Close />
            </IconButton>
          </Stack>
        </DialogTitle>
        {multi ? (
          <NotificationInbox cards={cards} read={read} mark={mark} inbox={inbox} />
        ) : (
          <>
            <DialogContent dividers sx={{ px: 2.5, py: 2 }}>
              <Stack gap={2} divider={<Divider />}>
                <Typography
                  ref={summary}
                  tabIndex={-1}
                  variant="body2"
                  color="text.secondary"
                  role="status"
                >
                  {ack ? t(ack) : count ? t('followNew', { count }) : t('followQuiet')}
                </Typography>
                {cards.map((card) => (
                  <UpdateRow
                    inList
                    key={card.question.key}
                    card={card}
                    read={read}
                    mark={markOne}
                  />
                ))}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 2 }}>
              <Typography color="text.secondary" variant="body2">
                {t('followSession')}
              </Typography>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}
