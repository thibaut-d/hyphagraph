import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { researchReviews, reviewPath } from '../../api/researchReviews';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ReadingState } from './ReadingState';
import type { Draft } from './selectionContext';
import { researchGraphs } from '../../api/researchGraphs';

type Props = { version: NonNullable<Draft['base']> };

export function RequestReview({ version }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="contained" onClick={() => setOpen(true)}>
        {t(version.hasEdits ? 'graphEdit.submit' : 'reviewGraph.request')}
      </Button>
      {open && <RequestDialog version={version} close={() => setOpen(false)} />}
    </>
  );
}

function RequestDialog({ version, close }: Props & { close: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [question, setQuestion] = useState(version.hasEdits ? t('graphEdit.question') : '');
  const snapshot = useAsyncResource({
    enabled: !!version.hasEdits,
    deps: [version.id, version.number],
    load: () => researchGraphs.read(version.id, version.number),
  });
  const edits = snapshot.data?.field_edits;
  const recipient = version.hasEdits ? edits?.[0]?.reviewer_id : code.trim();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useAsyncResource({ deps: [], load: researchReviews.list });
  const sent = list.data?.find(
    (item) => item.version.graph_id === version.id && item.version.number === version.number,
  );
  const previous = list.data?.find(
    (item) => item.version.graph_id === version.id && item.action === 'revise',
  );
  async function submit() {
    setBusy(true);
    setFailed(false);
    try {
      const review = await researchReviews.submit(
        version.id,
        version.number,
        recipient ?? '',
        question.trim(),
      );
      navigate(reviewPath(review));
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : close}
      aria-labelledby="request-title"
    >
      <DialogTitle id="request-title">{t('reviewGraph.request')}</DialogTitle>
      <DialogContent>
        <Stack gap={2} mt={1} sx={{ overflowWrap: 'anywhere' }}>
          <Typography fontWeight={700}>
            {version.name} · {t('savedGraphs.version', { number: version.number })}
          </Typography>
          <ReadingState request={list} />
          {version.hasEdits && <ReadingState request={snapshot} />}
          {sent ? (
            <Button component={RouterLink} to={reviewPath(sent)}>
              {t('reviewGraph.open')}
            </Button>
          ) : (
            list.data && (
              <>
                <Typography variant="body2">{t('reviewGraph.grant')}</Typography>
                {version.hasReadings && (
                  <Typography variant="body2">{t('selectionReading.grant')}</Typography>
                )}
                {previous && (
                  <Button component={RouterLink} to={reviewPath(previous)}>
                    {t('reviewGraph.previous')}
                  </Button>
                )}
                {version.hasEdits ? (
                  <Stack gap={1}>
                    <Typography fontWeight={700}>
                      {t('graphEdit.recipient')} · {recipient?.slice(0, 8)}
                    </Typography>
                    {edits?.map((e) => (
                      <Typography key={e.evidence.pin.relation} variant="body2">
                        {t('graphEdit.' + e.field)} · {e.value}
                      </Typography>
                    ))}
                  </Stack>
                ) : (
                  <TextField
                    label={t('reviewGraph.reviewer')}
                    helperText={t('reviewGraph.codeHint')}
                    value={code}
                    disabled={busy}
                    onChange={(e) => setCode(e.target.value)}
                  />
                )}
                <TextField
                  multiline
                  minRows={2}
                  label={t('reviewGraph.question')}
                  value={question}
                  disabled={busy}
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                  onChange={(e) => setQuestion(e.target.value)}
                />
                {failed && <Alert severity="error">{t('reviewGraph.failure')}</Alert>}
              </>
            )
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={close}>
          {t('savedGraphs.cancel')}
        </Button>
        {list.data && !sent && (
          <Button
            variant="contained"
            disabled={busy || !recipient || !question.trim()}
            onClick={submit}
          >
            {t('reviewGraph.send')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
