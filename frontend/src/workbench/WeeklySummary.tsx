import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Calendar from '@mui/icons-material/CalendarMonthOutlined';
import Next from '@mui/icons-material/ArrowForwardRounded';
import { SectionCard } from '../components/ui';
import { NotificationRow } from './NotificationInbox';
import { useCopy } from './useCopy';
import type { FollowedCard } from './cardFollowing';
import type { DeliveryPlan } from './subscriptions';
import type { SubscriptionControl } from './useDelivery';

export function WeeklySummary({
  control,
  plan,
  read,
}: {
  control: SubscriptionControl;
  plan: DeliveryPlan;
  read: (card: FollowedCard) => void;
}) {
  const { lang, t } = useCopy();
  const { simulate, time, advance, issue, select, preferences } = control;
  const { pending, issues, inbox, next } = plan;
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const date = (at: number) =>
    new Intl.DateTimeFormat(lang, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    }).format(at);
  const active = issue !== undefined ? issues.get(issue) : undefined;
  const holds = inbox.filter((c) => c.update?.kind === 'suspended');
  const weekly = preferences.weekday !== undefined;
  if (!inbox.length || (!weekly && !preferences.topics.length)) return null;
  return (
    <>
      <SectionCard>
        <Stack gap={1.5}>
          <Stack gap={0.75}>
            <Stack direction="row" gap={1} alignItems="center">
              <Calendar color="primary" fontSize="small" />
              <Typography component="h2" fontWeight={700} fontSize={18}>
                {t(weekly ? 'subWeekly' : 'subImmediate')}
              </Typography>
            </Stack>
            {next !== undefined && (!issues.size || pending > 0) && (
              <>
                <Typography
                  fontWeight={700}
                  sx={{ '&:first-letter': { textTransform: 'uppercase' } }}
                >
                  {date(next)}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {pending
                    ? t('subDue', { count: pending })
                    : t('nfCount', { count: inbox.length })}
                </Typography>
              </>
            )}
            {!weekly && (
              <Typography color="text.secondary" variant="body2">
                {t('nfCount', { count: inbox.length })}
              </Typography>
            )}
          </Stack>
          {Array.from(issues.keys())
            .sort((a, b) => b - a)
            .map((at) => (
              <Stack key={at} gap={1.25}>
                <Typography sx={{ '&:first-letter': { textTransform: 'uppercase' } }}>
                  {date(at)}
                </Typography>
                <Button
                  variant="contained"
                  sx={{ minHeight: 46 }}
                  endIcon={<Next />}
                  onClick={() => select(at)}
                >
                  {t('subIssue')} · {issues.get(at)!.length}
                </Button>
              </Stack>
            ))}
          {simulate && time === undefined && (
            <Button variant="outlined" sx={{ minHeight: 46 }} onClick={simulate}>
              {t(weekly ? 'subTry' : 'subTryNow')}
            </Button>
          )}
          {time !== undefined && pending > 0 && next !== undefined && (
            <Button
              sx={{ minHeight: 46, px: 1 }}
              variant="contained"
              onClick={() => {
                advance(next);
                select(next);
              }}
            >
              {t('subNext', {
                date: new Intl.DateTimeFormat(lang, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }).format(next),
              })}
            </Button>
          )}
          {time !== undefined && !pending && !issues.size && !inbox.some((card) => card.update) && (
            <Typography>{t('subNoChanges')}</Typography>
          )}
        </Stack>
      </SectionCard>
      {active && issue !== undefined && (
        <Dialog
          open
          fullWidth
          fullScreen={small}
          maxWidth="sm"
          onClose={() => select()}
          aria-labelledby="summary-title"
          sx={{
            '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
          }}
        >
          <DialogTitle component="div" sx={{ px: 2.5, py: 2 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography
                id="summary-title"
                component="h2"
                fontWeight={700}
                fontSize={23}
                lineHeight={1.3}
              >
                {t('subWeekly')}
              </Typography>
              <IconButton
                aria-label={t('close')}
                sx={{ width: 44, height: 44 }}
                onClick={() => select()}
              >
                <Close />
              </IconButton>
            </Stack>
            <Typography
              color="text.secondary"
              sx={{ '&:first-letter': { textTransform: 'uppercase' } }}
            >
              {date(issue)}
            </Typography>
            <Typography variant="body2" mt={0.65} color="text.secondary">
              {t('subCards', { count: active.length })} · {t('sim')}
            </Typography>
          </DialogTitle>
          <DialogContent dividers sx={{ p: 0 }}>
            <Stack divider={<Divider />}>
              {active.map((card) => (
                <NotificationRow key={card.question.key} card={card} read={read} digest />
              ))}
              {!!holds.length && (
                <Stack gap={0.5} px={2.5} py={2}>
                  <Typography variant="body2" fontWeight={700}>
                    {t('subUrgentSent', { count: holds.length })}
                  </Typography>
                  {holds.map((card) => (
                    <Button
                      key={card.question.key}
                      color="error"
                      endIcon={<Next />}
                      sx={{
                        minHeight: 46,
                        pl: 0,
                        pr: 1,
                        justifyContent: 'start',
                        textAlign: 'left',
                      }}
                      onClick={() => read(card)}
                    >
                      {t(card.question.notificationTitle ?? card.question.title)} · {t('nfActive')}
                    </Button>
                  ))}
                </Stack>
              )}
            </Stack>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
