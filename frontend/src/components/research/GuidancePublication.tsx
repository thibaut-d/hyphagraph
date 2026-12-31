import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import {
  hasPublications,
  type GuidanceCommand,
  type GuidanceTask,
} from '../../api/hasPublications';
import type { CareEntry, PublicationRef } from '../../api/physicianExamples';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { publicationPath } from './physicianLinks';

export function PublishGuidance({
  run,
  suggested,
  active,
  busy,
  execute,
}: {
  run: string;
  suggested: CareEntry;
  active?: PublicationRef | null;
  busy: boolean;
  execute: (action: () => Promise<void>) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [entry, setEntry] = useState(suggested);
  const [confirming, setConfirming] = useState(false);
  const [published, setPublished] = useState(active);
  if (published)
    return (
      <Stack gap={1}>
        <Link component={RouterLink} to={publicationPath(published)}>
          {t('publication.open', { number: published.number, entry: t('care.' + published.entry) })}
        </Link>
        <Link component={RouterLink} to="/?prepare=">
          {t('hasPublish.manage')}
        </Link>
      </Stack>
    );
  if (!confirming)
    return (
      <Button variant="outlined" disabled={busy} onClick={() => setConfirming(true)}>
        {t('publication.start')}
      </Button>
    );
  return (
    <Stack gap={1.5}>
      <Alert severity="info">
        {t('publication.explain')} {t('hasPublish.optional')}
      </Alert>
      <TextField
        select
        label={t('publication.entry')}
        value={entry}
        disabled={busy}
        onChange={(e) => setEntry(e.target.value as CareEntry)}
      >
        {['diagnosis', 'treatment', 'referral', 'followup'].map((key) => (
          <MenuItem key={key} value={key}>
            {t('care.' + key)}
          </MenuItem>
        ))}
      </TextField>
      <Button
        variant="contained"
        disabled={busy}
        onClick={() =>
          execute(async () => {
            setPublished(await hasPublications.publish(run, entry));
          })
        }
      >
        {t('hasPublish.confirm', { entry: t('care.' + entry) })}
      </Button>
      <Button disabled={busy} onClick={() => setConfirming(false)}>
        {t('common.cancel')}
      </Button>
    </Stack>
  );
}

export function GuidanceQueue({ preparing }: { preparing: boolean }) {
  const { t } = useTranslation();
  const request = useAsyncResource({
    deps: [preparing],
    load: () => hasPublications.tasks(preparing),
  });
  if (request.error || request.loading) return <ReadingState request={request} />;
  if (!request.data?.length) return null;
  return (
    <SectionCard title={t(preparing ? 'hasPublish.mine' : 'hasPublish.review')}>
      <Stack gap={1.25} divider={<Divider />}>
        {request.data.map((item) => (
          <Task key={item.id} item={item} reload={request.reload} />
        ))}
      </Stack>
    </SectionCard>
  );
}

function Task({ item, reload }: { item: GuidanceTask; reload: () => Promise<void> }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [value, setValue] = useState('');
  const [expiry, setExpiry] = useState('');
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const { status, role, reviewer_id: reviewer } = item;
  const admin = role === 'admin';
  const live = status !== 'stale' && status !== 'revise';
  async function send(command: GuidanceCommand) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await hasPublications.update(item.id, command);
      await reload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack gap={0.75} sx={{ overflowWrap: 'anywhere' }}>
      {live ? (
        <Link
          component={RouterLink}
          to={publicationPath(item)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {item.question}
        </Link>
      ) : (
        <Typography>{item.question}</Typography>
      )}
      <Typography variant="body2">
        {t('care.' + item.entry)} · {t('practitionerCard.revision', { number: item.number })} ·{' '}
        {t('hasPublish.' + status)}
      </Typography>
      {item.correction && <Alert severity="warning">{item.correction}</Alert>}
      {status !== 'revise' && (
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 0.75 }}>
            {t(
              admin
                ? 'qualification.title'
                : role === 'author'
                  ? 'hasPublish.manage'
                  : 'hasPublish.reviewText',
            )}
          </Box>
          <Stack gap={1.5} mt={1}>
            {reviewer && (
              <Typography variant="body2">
                {t('reviewGraph.reviewer')} · {reviewer}
              </Typography>
            )}
            {item.expires_at && (
              <Typography variant="body2">
                {t('qualification.expiry')} ·{' '}
                {new Date(item.expires_at).toLocaleString(i18n.language)}
              </Typography>
            )}
            {role === 'author' && (
              <>
                {status === 'published' && (
                  <>
                    <TextField
                      label={t('reviewGraph.reviewer')}
                      helperText={t('hasPublish.invite')}
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                    />
                    <Button
                      disabled={busy || !value.trim()}
                      variant="outlined"
                      onClick={() => send({ action: 'submit', reviewer_id: value.trim() })}
                    >
                      {t('practitionerCard.submit')}
                    </Button>
                  </>
                )}
                <Button disabled={busy} color="error" onClick={() => send({ action: 'withdraw' })}>
                  {t('publication.withdraw', { number: item.number })}
                </Button>
              </>
            )}
            {admin && reviewer && !item.reference && (
              <>
                <TextField
                  label={t('qualification.reference')}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 240 } }}
                />
                <TextField
                  type="datetime-local"
                  label={t('qualification.expiry')}
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <FormControlLabel
                  control={<Checkbox checked={checked} onChange={(_, v) => setChecked(v)} />}
                  label={t('qualification.confirm')}
                />
                <Button
                  disabled={busy || !checked || !value.trim() || !(Date.parse(expiry) > Date.now())}
                  onClick={() =>
                    send({
                      action: 'verify',
                      reviewer_id: reviewer,
                      reference: value.trim(),
                      expires_at: new Date(expiry).toISOString(),
                    })
                  }
                >
                  {t('qualification.verify')}
                </Button>
              </>
            )}
            {admin && item.reference && (
              <Typography>
                {t('qualification.reference')} · {item.reference}
              </Typography>
            )}
            {role === 'reviewer' && status === 'ready' && (
              <>
                <FormControlLabel
                  control={<Checkbox checked={checked} onChange={(_, v) => setChecked(v)} />}
                  label={t('publication.confirmHuman', { number: item.number })}
                />
                <Button
                  variant="contained"
                  disabled={busy || !checked}
                  onClick={() => send({ action: 'approve', human_confirmed: true })}
                >
                  {t('practitionerCard.approve')}
                </Button>
              </>
            )}
            {(role === 'reviewer' || (admin && item.reference && status !== 'revoked')) && (
              <>
                <TextField
                  multiline
                  label={t(admin ? 'qualification.reason' : 'hasPublish.correction')}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                />
                <Button
                  disabled={busy || !reason.trim()}
                  color="error"
                  onClick={() =>
                    send({ action: admin ? 'revoke' : 'revise', reason: reason.trim() })
                  }
                >
                  {t(admin ? 'qualification.revoke' : 'hasPublish.reviseButton')}
                </Button>
              </>
            )}
            {failed && (
              <Alert severity="error">
                {t('hasPublish.failed')} <Button onClick={reload}>{t('research.retry')}</Button>
              </Alert>
            )}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
