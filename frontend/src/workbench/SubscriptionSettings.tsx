import { useRef, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Urgent from '@mui/icons-material/NotificationsActiveOutlined';
import { useCopy } from './useCopy';
import type { Follow } from './cardFollowing';
import type { Question } from './model';
import { coverage, type Preferences } from './subscriptions';

export function SubscriptionSettings({
  questions,
  follows,
  preferences,
  save,
  close,
}: {
  questions: Question[];
  follows: Follow[];
  preferences: Preferences;
  save: (value: Preferences) => void;
  close: () => void;
}) {
  const { t, lang } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const schedule = useRef<HTMLDivElement>(null);
  const [topics, setTopics] = useState(preferences.topics);
  const [weekly, setWeekly] = useState(preferences.weekday !== undefined);
  const [day, setDay] = useState(preferences.weekday ?? 1);
  const choices = [...new Set(questions.flatMap((q) => q.subscriptionTopics ?? []))];
  const cards = coverage(questions, topics, follows);
  const shared = cards.filter((c) => c.matched.length > 1);
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'long' });
  return (
    <Dialog
      open
      fullScreen={small}
      fullWidth
      maxWidth="xs"
      onClose={close}
      aria-labelledby="subscription-title"
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2.5, py: 1.75 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography id="subscription-title" component="h2" fontSize={24} fontWeight={700}>
            {t('subTitle')}
          </Typography>
          <IconButton aria-label={t('close')} sx={{ width: 44, height: 44 }} onClick={close}>
            <Close />
          </IconButton>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {t('subScope')}
        </Typography>
      </DialogTitle>
      <DialogContent dividers sx={{ px: 2.5, py: 2 }}>
        <Stack gap={2.25}>
          <Stack gap={0.75} role="group" aria-labelledby="topic-label">
            <Typography id="topic-label" component="h3" fontSize={18} fontWeight={700}>
              {t('subTopics')}
            </Typography>
            {choices.map((topic) => (
              <Stack key={topic} direction="row" gap={1} alignItems="center">
                <FormControlLabel
                  sx={{ flex: 1, m: 0, ml: -1.25, minHeight: 46 }}
                  control={
                    <Checkbox
                      checked={topics.includes(topic)}
                      onChange={(_, checked) =>
                        setTopics(
                          checked ? [...topics, topic] : topics.filter((item) => item !== topic),
                        )
                      }
                    />
                  }
                  label={t(topic)}
                />
                <Typography variant="body2" color="text.secondary">
                  {t('subCards', {
                    count: questions.filter((q) => q.subscriptionTopics?.includes(topic)).length,
                  })}
                </Typography>
              </Stack>
            ))}
            <Box aria-live="polite" sx={{ bgcolor: 'background.default', p: 1.5, borderRadius: 2 }}>
              {cards.length ? (
                <Stack gap={0.45}>
                  <Box component="details">
                    <Typography
                      component="summary"
                      fontWeight={700}
                      color="primary"
                      sx={{ cursor: 'pointer', minHeight: 44, display: 'list-item', py: 0.75 }}
                    >
                      {t('nfCount', { count: cards.length })}
                    </Typography>
                    {cards.map(({ question, pinned }) => (
                      <Typography key={question.key} variant="body2" mb={0.75}>
                        {t(question.notificationTitle ?? question.title)}
                        {pinned && ' · ' + t('subDirect')}
                      </Typography>
                    ))}
                  </Box>
                  {!!shared.length && (
                    <Typography variant="body2">
                      {shared.length === 1 && shared[0].matched.length === 2
                        ? t('subOverlap', {
                            name: t(
                              shared[0].question.notificationTitle ?? shared[0].question.title,
                            ),
                          })
                        : t('subOneNotice')}
                    </Typography>
                  )}
                </Stack>
              ) : (
                <Typography variant="body2">{t('subEmpty')}</Typography>
              )}
            </Box>
          </Stack>
          <Divider />
          <Stack gap={0.5}>
            <Typography id="delivery-label" component="h3" fontWeight={700} fontSize={18}>
              {t('subReceipt')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('subOrdinary')}
            </Typography>
            <RadioGroup
              aria-labelledby="delivery-label"
              value={weekly ? 'weekly' : 'immediate'}
              onChange={(_, value) => {
                setWeekly(value === 'weekly');
                if (value === 'weekly')
                  requestAnimationFrame(() =>
                    schedule.current?.scrollIntoView?.({ block: 'nearest' }),
                  );
              }}
            >
              {['immediate', 'weekly'].map((value, i) => (
                <FormControlLabel
                  key={value}
                  sx={{ minHeight: 46 }}
                  value={value}
                  control={<Radio />}
                  label={t(i ? 'subWeekly' : 'subImmediate')}
                />
              ))}
            </RadioGroup>
            {weekly && (
              <Stack
                ref={schedule}
                direction="row"
                alignItems="center"
                flexWrap="wrap"
                gap={1.5}
                mt={1}
                sx={{ scrollMarginBottom: 16 }}
              >
                <TextField
                  select
                  size="small"
                  sx={{
                    flex: '1 0 165px',
                    '& select': { minHeight: 28, textTransform: 'capitalize' },
                  }}
                  slotProps={{ select: { native: true }, htmlInput: { 'aria-label': t('subDay') } }}
                  label={t('subDay')}
                  value={day}
                  onChange={(event) => setDay(Number(event.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <option key={d} value={d}>
                      {weekday.format(new Date(2024, 0, d || 7))}
                    </option>
                  ))}
                </TextField>
                <Typography variant="body2" color="text.secondary">
                  {t('subTime')}
                </Typography>
              </Stack>
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions
        disableSpacing
        sx={{ px: 2.5, py: 1.75, flexDirection: 'column', alignItems: 'stretch', gap: 1.75 }}
      >
        <Stack direction="row" gap={1.2} alignItems="flex-start">
          <Urgent color="error" sx={{ mt: 0.25 }} />
          <Stack gap={0.5}>
            <Typography sx={{ '@media(max-width:359px)': { fontSize: 14 } }} fontWeight={700}>
              {t('subUrgent')}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ '@media(max-height:600px)': { display: 'none' } }}
            >
              {t('subBypass')}
            </Typography>
          </Stack>
        </Stack>
        <Button
          fullWidth
          variant="contained"
          sx={{ minHeight: 48 }}
          onClick={() => save({ topics, weekday: weekly ? day : undefined })}
        >
          {t('subSave')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
