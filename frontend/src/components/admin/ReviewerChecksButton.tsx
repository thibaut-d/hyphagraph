import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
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
} from '@mui/material';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import { reviewerChecks } from '../../api/reviewerChecks';
import { useAsyncResource } from '../../hooks/useAsyncResource';

type Account = { id: string; email: string; is_active: boolean; is_verified: boolean };

export function ReviewerChecksButton({ user }: { user: Account }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        title={t('qualification.title')}
        aria-label={t('qualification.title')}
        size="small"
        onClick={() => setOpen(true)}
      >
        <VerifiedUserOutlined fontSize="small" />
      </IconButton>
      {open && <ChecksDialog key={user.id} user={user} close={() => setOpen(false)} />}
    </>
  );
}

function ChecksDialog({ user, close }: { user: Account; close: () => void }) {
  const { t, i18n } = useTranslation();
  const history = useAsyncResource({
    deps: [user.id],
    load: () => reviewerChecks.list(user.id),
    onError: () => t('qualification.loadError'),
  });
  const [draft, setDraft] = useState('');
  const [topic, setTopic] = useState('');
  const [reference, setReference] = useState('');
  const [expiry, setExpiry] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<'saved' | 'withdrawn' | 'error' | null>(null);
  const date = (value: string) => new Date(value).toLocaleString(i18n.language);
  const valid =
    draft.trim() &&
    topic.trim() &&
    reference.trim() &&
    confirmed &&
    new Date(expiry).getTime() > Date.now();

  async function submit(id?: string) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      if (id) {
        await reviewerChecks.revoke(user.id, id, reason.trim());
        setTarget('');
        setReason('');
        setMessage('withdrawn');
      } else {
        await reviewerChecks.verify(user.id, {
          draft_id: draft.trim(),
          topic_id: topic.trim(),
          reference: reference.trim(),
          expires_at: new Date(expiry).toISOString(),
        });
        setDraft('');
        setTopic('');
        setReference('');
        setExpiry('');
        setConfirmed(false);
        setMessage('saved');
      }
      await history.reload();
    } catch {
      setMessage('error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={busy ? undefined : close}>
      <DialogTitle>{t('qualification.title')}</DialogTitle>
      <DialogContent dividers sx={{ overflowWrap: 'anywhere' }}>
        <Stack gap={2}>
          <Typography fontWeight={700}>{user.email}</Typography>
          <Typography variant="caption">{user.id}</Typography>
          {message && (
            <Alert severity={message === 'error' ? 'error' : 'success'}>
              {t('qualification.' + message)}
            </Alert>
          )}
          {history.loading ? (
            <Typography role="status">{t('qualification.loading')}</Typography>
          ) : history.error ? (
            <Alert severity="error">{history.error}</Alert>
          ) : (
            <>
              {user.is_active && user.is_verified ? (
                <>
                  <Typography variant="body2">{t('qualification.instructions')}</Typography>
                  <TextField
                    label={t('qualification.topic')}
                    multiline
                    maxRows={3}
                    value={topic}
                    disabled={busy}
                    onChange={(e) => {
                      setTopic(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                  <TextField
                    label={t('qualification.draft')}
                    multiline
                    maxRows={3}
                    value={draft}
                    disabled={busy}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                  <TextField
                    label={t('qualification.reference')}
                    value={reference}
                    disabled={busy}
                    slotProps={{ htmlInput: { maxLength: 240 } }}
                    onChange={(e) => {
                      setReference(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                  <TextField
                    label={t('qualification.expiry')}
                    value={expiry}
                    disabled={busy}
                    type="datetime-local"
                    slotProps={{ inputLabel: { shrink: true } }}
                    onChange={(e) => {
                      setExpiry(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                  <FormControlLabel
                    label={t('qualification.confirm')}
                    control={
                      <Checkbox
                        checked={confirmed}
                        disabled={busy}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                    }
                  />
                  <Button
                    variant="contained"
                    disabled={busy || !valid || !!target}
                    onClick={() => submit()}
                  >
                    {t('qualification.verify')}
                  </Button>
                </>
              ) : (
                <Alert severity="warning">{t('qualification.inactive')}</Alert>
              )}
              <Divider />
              <Typography component="h3" fontWeight={700}>
                {t('qualification.history')}
              </Typography>
              {!history.data?.length && <Typography>{t('qualification.empty')}</Typography>}
              {history.data?.map((row) => (
                <Stack key={row.id} gap={1}>
                  <Typography fontWeight={700}>{row.reference}</Typography>
                  <Typography variant="body2">
                    {t('qualification.topic')} · {row.topic_id}
                  </Typography>
                  <Typography variant="body2">
                    {t('qualification.draft')} · {row.draft_id}
                  </Typography>
                  <Typography variant="body2">
                    {t('qualification.by')} · {date(row.created_at)} · {row.verified_by}
                  </Typography>
                  <Typography variant="body2">
                    {t('qualification.expiry')} · {date(row.expires_at)}
                  </Typography>
                  {row.decision_id && (
                    <Typography variant="body2">
                      {t('qualification.decision')} · {row.decision_id}
                    </Typography>
                  )}
                  {row.revoked_at ? (
                    <Typography variant="body2">
                      {t('qualification.withdrawn')} · {date(row.revoked_at)} · {row.revoked_by} ·{' '}
                      {row.revocation_reason}
                    </Typography>
                  ) : target === row.id ? (
                    <>
                      <TextField
                        label={t('qualification.reason')}
                        disabled={busy}
                        value={reason}
                        slotProps={{ htmlInput: { maxLength: 500 } }}
                        onChange={(e) => setReason(e.target.value)}
                      />
                      <Button
                        color="error"
                        disabled={busy || !reason.trim()}
                        onClick={() => submit(row.id)}
                      >
                        {t('qualification.confirmRevoke')}
                      </Button>
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setTarget('');
                          setReason('');
                        }}
                      >
                        {t('qualification.cancel')}
                      </Button>
                    </>
                  ) : (
                    <Button
                      color="error"
                      disabled={busy || !!target}
                      onClick={() => setTarget(row.id)}
                    >
                      {t('qualification.revoke')}
                    </Button>
                  )}
                  <Divider />
                </Stack>
              ))}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button
          disabled={busy || history.loading}
          onClick={() => {
            setMessage(null);
            void history.reload();
          }}
        >
          {t('reviewGraph.refresh')}
        </Button>
        <Button disabled={busy} onClick={close}>
          {t('qualification.close')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
