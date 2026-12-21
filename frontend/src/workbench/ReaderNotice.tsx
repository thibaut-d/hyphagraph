import { useState } from 'react';
import { alpha } from '@mui/material/styles';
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
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Warning from '@mui/icons-material/WarningAmberRounded';
import Pause from '@mui/icons-material/PauseCircleOutlineRounded';
import Arrow from '@mui/icons-material/ArrowForwardRounded';
import Close from '@mui/icons-material/CloseRounded';
import { currentEdition, currentNotice, releasedCard } from './editorialCard';
import { editionDate } from './cardVersions';
import { resolvedNotice } from './publication';
import { issueNotice, noticeStudy } from './acupunctureNotice';
import type { GraphFile, ReaderNotice } from './graphSubmission';
import { PassageCard } from './ManualPassage';
import { useCopy } from './useCopy';

export function NoticeLabel({ notice }: { notice: Pick<ReaderNotice, 'kind'> }) {
  const { t } = useCopy();
  const paused = notice.kind === 'suspended';
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={0.75}
      color={paused ? 'error.main' : 'warning.main'}
    >
      {paused ? <Pause fontSize="small" /> : <Warning fontSize="small" />}
      <Typography variant="body2" fontWeight={700}>
        {t(paused ? 'noticePaused' : 'noticeCaution')}
      </Typography>
    </Stack>
  );
}

export function ReaderNoticePanel({ file, inspect }: { file: GraphFile; inspect: () => void }) {
  const { t, lang } = useCopy();
  const notice = currentNotice(file)!;
  const paused = notice.kind === 'suspended';
  const tone = paused ? 'error' : 'warning';
  const Icon = paused ? Pause : Warning;
  return (
    <Stack gap={1.85} role="alert" data-notice={notice.kind}>
      <Stack direction="row" alignItems="center" gap={1.25}>
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            borderRadius: '50%',
            width: 46,
            height: 46,
            flexShrink: 0,
            bgcolor: (theme) => alpha(theme.palette[tone].main, 0.11),
            color: tone + '.main',
          }}
        >
          <Icon sx={{ fontSize: 29 }} />
        </Box>
        <Stack gap={0.25}>
          <Typography
            color={tone + '.main'}
            fontWeight={700}
            fontSize={19}
            component="h2"
            lineHeight={1.2}
          >
            {t(paused ? 'noticeHeldTitle' : 'noticeCaution')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('pubEdition', { n: notice.edition })} · {editionDate(notice.at, lang)}
          </Typography>
        </Stack>
      </Stack>
      <Stack gap={1} sx={{ pl: 1.75, borderLeft: 3, borderColor: tone + '.main' }}>
        <Typography fontSize={17} fontWeight={700} lineHeight={1.4}>
          {t(paused ? 'noticeStop' : 'noticeUncertain')}
        </Typography>
        <Typography>{notice.reason}</Typography>
      </Stack>
      {paused && (
        <Stack gap={0.5}>
          <Typography fontWeight={700}>{t('noticePopulation')}</Typography>
          <Typography>{releasedCard(currentEdition(file)!).text.population}</Typography>
        </Stack>
      )}
      {paused && (
        <Stack gap={0.5}>
          <Typography fontWeight={700}>{t('noticeNext')}</Typography>
          <Typography>{t('noticeNextText')}</Typography>
        </Stack>
      )}
      <Button
        variant="outlined"
        endIcon={<Arrow />}
        sx={{ minHeight: 46, alignSelf: { sm: 'start' } }}
        onClick={inspect}
      >
        {t(paused ? 'noticeWhyHeld' : 'noticeWhy')}
      </Button>
      {paused && (
        <Typography variant="body2" color="text.secondary">
          {t('noticeScope')}
        </Typography>
      )}
    </Stack>
  );
}

export function NoticeHistory({ file, edition }: { file: GraphFile; edition: number }) {
  const { t, lang } = useCopy();
  const log = file.notices?.filter((n) => n.edition === edition);
  if (!log?.length) return null;
  const replacement = file.publications?.find((item) => item.number === edition + 1);
  const resolution = replacement && resolvedNotice(file, replacement);
  return (
    <Stack gap={1.5}>
      <Typography fontWeight={700} component="h3">
        {t('noticeLog')}
      </Typography>
      {replacement && resolution && (
        <Stack gap={0.4}>
          <Typography fontWeight={700} color="success.main">
            {t(resolution, {
              n: replacement.number,
            })}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('handoffReviewer')} · {editionDate(replacement.at, lang)}
          </Typography>
          <Typography>{replacement.reason}</Typography>
        </Stack>
      )}
      {log
        .slice()
        .reverse()
        .map((n) => (
          <Stack key={n.kind} gap={0.4}>
            <NoticeLabel notice={n} />
            <Typography variant="body2" color="text.secondary">
              {t('handoffReviewer')} ·{' '}
              {new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(
                new Date(n.at),
              )}
            </Typography>
            <Typography>{n.reason}</Typography>
          </Stack>
        ))}
    </Stack>
  );
}

export function NoticeEvidence({ source }: { source: ReaderNotice['source'] }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.25}>
      <Typography fontWeight={700} fontSize={18} lineHeight={1.35}>
        {t('noticeQuestion')}
      </Typography>
      <Typography>{t('noticeFinding')}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t('noticeSourceType')}
      </Typography>
      <PassageCard passage={{ origin: 'library', source }} showTitle={false} />
    </Stack>
  );
}

export function NoticeDecision({
  file,
  files,
  close,
  save,
}: {
  file: GraphFile;
  files: GraphFile[];
  close: () => void;
  save: (next: GraphFile) => void;
}) {
  const { t, lang } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const edition = currentEdition(file)!;
  const source = noticeStudy(file)!;
  const warned = !!currentNotice(file);
  const [kind, setKind] = useState<ReaderNotice['kind'] | undefined>(
    warned ? 'suspended' : undefined,
  );
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const paused = kind === 'suspended';
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby="notice-title"
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 46 },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="body2" fontWeight={700} color="primary">
              {t('handoffReviewer')} · {t('pubEdition', { n: edition.number })}
            </Typography>
            <Typography
              component="h2"
              fontSize={21}
              id="notice-title"
              lineHeight={1.25}
              fontWeight={700}
            >
              {t(kind ? (paused ? 'noticeSuspend' : 'noticeWarn') : 'noticeAssess')}
            </Typography>
          </Box>
          <IconButton aria-label={t('close')} onClick={close} sx={{ height: 44, width: 44 }}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent key={kind ?? 'study'} dividers sx={{ px: 2.5, py: 2 }}>
        <Stack gap={2}>
          <Typography fontWeight={700} fontSize={18} lineHeight={1.35}>
            {edition.graph.question}
          </Typography>
          {!kind ? (
            <>
              <Typography sx={{ borderLeft: 3, borderColor: 'divider', pl: 1.5 }}>
                {releasedCard(edition).text.answer}
              </Typography>
              <NoticeEvidence source={source} />
              <Divider />
              <Typography variant="body2">{t('noticeScope')}</Typography>
            </>
          ) : (
            <>
              <NoticeLabel notice={{ kind }} />
              <Typography>{t(paused ? 'noticeHoldEffect' : 'noticeWarnEffect')}</Typography>
              <TextField
                label={t('noticeReason')}
                multiline
                required
                minRows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <FormControlLabel
                control={
                  <Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} />
                }
                label={t('noticeChecked')}
              />
              <Divider />
              <NoticeEvidence source={source} />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5, pb: 'max(12px,env(safe-area-inset-bottom))' }}>
        <Stack width="100%" gap={1}>
          <Typography variant="body2" color="text.secondary" textAlign="center">
            {t('noticeDemo')}
          </Typography>
          {kind ? (
            <Button
              variant="contained"
              color={paused ? 'error' : 'primary'}
              disabled={!checked || !reason.trim()}
              onClick={() =>
                save(
                  issueNotice(
                    files,
                    file,
                    lang,
                    { kind, reason, checked },
                    new Date().toISOString(),
                  ),
                )
              }
            >
              {t(paused ? 'noticeConfirm' : 'noticeWarn')}
            </Button>
          ) : (
            <>
              <Button variant="contained" onClick={() => setKind('warning')}>
                {t('noticePrepare')}
              </Button>
              <Button variant="outlined" color="error" onClick={() => setKind('suspended')}>
                {t('noticeSuspend')}
              </Button>
            </>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
