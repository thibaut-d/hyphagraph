import { useRef, useState } from 'react';
import {
  Box,
  Button,
  DialogContent,
  Divider,
  ListItemButton,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import Urgent from '@mui/icons-material/PauseCircleOutlineRounded';
import Caution from '@mui/icons-material/WarningAmberRounded';
import Change from '@mui/icons-material/SwapHorizRounded';
import Document from '@mui/icons-material/ArticleOutlined';
import Next from '@mui/icons-material/ChevronRightRounded';
import Read from '@mui/icons-material/DoneRounded';
import { impact, inboxGroups, type FollowedCard, type InboxFilter } from './cardFollowing';
import { useCopy } from './useCopy';

export type InboxControl = {
  filter: InboxFilter | undefined;
  show: (filter?: InboxFilter) => void;
};

const labels = {
  urgent: ['nfUrgent', Urgent, 'error.main'],
  warning: ['nfWarning', Caution, 'warning.main'],
  change: ['pcRevised', Change, 'primary.main'],
  routine: ['nfRoutine', Document, 'text.secondary'],
  edition: ['nfEdition', Document, 'primary.main'],
  quiet: ['nfQuiet', Document, 'text.secondary'],
} as const;

export function NotificationRow({
  card,
  read,
  digest,
}: {
  digest?: boolean;
  card: FollowedCard;
  read: (item: FollowedCard) => void;
}) {
  const { t, lang } = useCopy();
  const { question, update, unread } = card;
  const type = impact(update);
  const [label, Icon, color] = labels[type];
  const urgent = type === 'urgent';
  const date =
    update &&
    new Intl.DateTimeFormat(lang, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(update.at));
  return (
    <ListItemButton
      data-followed={question.key}
      onClick={() => read(card)}
      sx={{
        px: { xs: 2.25, sm: 3 },
        py: 2.1,
        alignItems: 'stretch',
        flexDirection: 'column',
        gap: 0.65,
        ...(urgent && { bgcolor: (theme) => alpha(theme.palette.error.main, 0.055) }),
      }}
    >
      <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
        <Stack direction="row" alignItems="center" color={color} gap={0.75}>
          <Icon fontSize="small" />
          <Typography fontSize={14} fontWeight={700} lineHeight={1.3}>
            {t(card.queued ? 'subPending' : (update?.resolution ?? label), {
              n: update?.number ?? 0,
            })}
          </Typography>
        </Stack>
        {update && (
          <Stack
            direction="row"
            alignItems="center"
            gap={0.65}
            color={unread ? 'primary.main' : 'text.secondary'}
          >
            {unread ? (
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'currentColor' }} />
            ) : (
              <Read sx={{ fontSize: 16 }} />
            )}
            <Typography fontSize={13} fontWeight={unread ? 700 : 500} whiteSpace="nowrap">
              {t(unread ? 'nfNew' : 'nfRead')}
            </Typography>
          </Stack>
        )}
      </Stack>
      <Stack direction="row" gap={0.5} alignItems="center" justifyContent="space-between">
        <Typography fontSize={19} fontWeight={700} lineHeight={1.3}>
          {t(question.notificationTitle ?? question.title)}
        </Typography>
        <Next fontSize="small" color="action" />
      </Stack>
      <Typography fontSize={15} lineHeight={1.43} color="text.primary">
        {urgent ? t('nfStop') : (update?.reason ?? t(question.scope))}
      </Typography>
      {update && (
        <Typography variant="body2" fontSize={13} color="text.secondary">
          {urgent && !unread && (
            <Box component="span" color="error.main" fontWeight={700}>
              {t('nfActive')} ·{' '}
            </Box>
          )}
          {digest ? (
            card.topics?.length ? (
              t('subVia', { names: card.topics.map((topic) => t(topic)).join(' · ') })
            ) : (
              t('subDirect')
            )
          ) : (
            <time dateTime={update.at}>{date}</time>
          )}
        </Typography>
      )}
    </ListItemButton>
  );
}

const filterLabels = { all: 'nfAll', unread: 'nfUnread', alerts: 'nfAlerts' };
export function NotificationInbox({
  cards,
  read,
  mark,
  inbox,
}: {
  cards: FollowedCard[];
  read: (item: FollowedCard) => void;
  mark: (item: FollowedCard) => void;
  inbox: InboxControl;
}) {
  const { t } = useCopy();
  const [marked, setMarked] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);
  const groups = inboxGroups(cards);
  const filter = inbox.filter ?? 'all';
  const shown = groups[filter];
  const hiddenAlerts = filter === 'unread' ? groups.alerts.filter((c) => !c.unread).length : 0;
  return (
    <DialogContent sx={{ px: 0, pt: 0, pb: 1 }}>
      <Stack direction="row" gap={0.5} px={{ xs: 1.75, sm: 2.5 }} pb={1.5} flexWrap="wrap">
        {(['all', 'unread', 'alerts'] as const).map((f) => (
          <Button
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              inbox.show(f);
              setMarked(false);
            }}
            sx={{
              minWidth: 0,
              minHeight: 44,
              px: { xs: 1, sm: 2 },
              fontSize: { xs: 14, sm: 15 },
              '@media(max-width:359px)': { fontSize: 13, px: 0.65 },
              bgcolor: filter === f ? (theme) => alpha(theme.palette.primary.main, 0.1) : undefined,
              color: filter === f ? 'primary.main' : 'text.secondary',
            }}
          >
            {t(filterLabels[f])} · {groups[f].length}
          </Button>
        ))}
      </Stack>
      <Divider />
      <Stack divider={<Divider />}>
        {hiddenAlerts > 0 && (
          <Button
            color="error"
            startIcon={<Urgent />}
            endIcon={<Next />}
            sx={{ minHeight: 50 }}
            onClick={() => {
              setMarked(false);
              inbox.show('alerts');
            }}
          >
            {t('nfPersistent', { count: hiddenAlerts })}
          </Button>
        )}
        {shown.map((c) => (
          <NotificationRow key={c.question.key} card={c} read={read} />
        ))}
        {!shown.length && (
          <Typography p={3} role="status">
            {t(filter === 'alerts' ? 'nfNone' : 'nfCaughtUp')}
          </Typography>
        )}
      </Stack>
      <Typography
        ref={status}
        role="status"
        tabIndex={-1}
        color="text.secondary"
        textAlign="center"
        variant="body2"
        sx={{ '&:not(:empty)': { pt: 2, px: 2 } }}
      >
        {marked && t('nfMarked')}
      </Typography>
      {groups.routine.length > 0 && filter !== 'alerts' && (
        <Box px={2} mt={1.5}>
          <Button
            fullWidth
            variant="outlined"
            sx={{ minHeight: 46, px: 1, fontSize: 14 }}
            onClick={() => {
              groups.routine.forEach(mark);
              setMarked(true);
              status.current?.focus({ preventScroll: true });
            }}
          >
            {t('nfMark')}
          </Button>
        </Box>
      )}
    </DialogContent>
  );
}
