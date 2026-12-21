import { useId, type ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import Close from '@mui/icons-material/CloseRounded';
import History from '@mui/icons-material/HistoryRounded';
import { useCopy } from './useCopy';

export function ReviewFrame({
  page,
  title,
  close,
  back,
  history,
  author,
  reader,
  action,
  secondary,
  children,
}: {
  page: string;
  title: string;
  close: () => void;
  back?: () => void;
  history?: () => void;
  author?: boolean;
  reader?: boolean;
  action: { key: string; run: () => void; disabled?: boolean };
  secondary?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useCopy();
  const id = useId();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby={id}
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root, & .MuiToggleButton-root': { minHeight: 44 },
        '& .MuiIconButton-root': { width: 44, height: 44 },
        '& summary': {
          cursor: 'pointer',
          color: 'primary.main',
          fontWeight: 700,
          fontSize: 15,
          py: 1.5,
          minHeight: 48,
        },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2, py: 1.15 }}>
        <Stack direction="row" alignItems="center" gap={0.6}>
          {back && (
            <IconButton edge="start" onClick={back} aria-label={t('back')}>
              <Back />
            </IconButton>
          )}
          <Stack flex={1}>
            <Typography variant="body2" color="primary" fontWeight={700}>
              {t(reader ? 'pcReader' : author ? 'srContribution' : 'deltaSimulation')}
            </Typography>
            <Typography id={id} component="h2" fontSize={19} fontWeight={700} lineHeight={1.3}>
              {t(title)}
            </Typography>
          </Stack>
          {history && (
            <IconButton aria-label={t('rcEvents')} onClick={history}>
              <History />
            </IconButton>
          )}
          <IconButton edge="end" aria-label={t('close')} onClick={close}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent key={page} dividers sx={{ p: { xs: 2.1, sm: 3 } }}>
        <Stack gap={2}>{children}</Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, pt: 1.4, pb: 'max(12px, env(safe-area-inset-bottom))' }}>
        <Stack gap={0.5} width="100%">
          <Button fullWidth variant="contained" disabled={action.disabled} onClick={action.run}>
            {t(action.key)}
          </Button>
          {secondary}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
