import { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { findingRequests, type FindingRequest, type Target } from '../../api/findingRequests';
import { researchGraphs } from '../../api/researchGraphs';
import { ErrorCode } from '../../utils/errorHandler';
import type { Finding } from './comparison';
import { assertionText } from './readingTrail';
import { reference } from './workGraph';
import { useSelection } from './selectionContext';
import { ReadingState } from './ReadingState';

export function Contribute({
  entity,
  claim,
  row,
}: {
  entity: string;
  claim: string;
  row: Finding;
}) {
  const { t } = useTranslation();
  const pin = reference(claim, row);
  const [mode, setMode] = useState<'choose' | 'request' | 'dossier'>();
  const { account, pins } = useSelection();
  const location = useLocation();
  const navigate = useNavigate();
  const [include, setInclude] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!pin) return null;
  const others = pins.filter((p) => p.relation !== pin.relation);
  const selected = include ? [pin, ...others] : [pin];
  async function create() {
    setBusy(true);
    setFailed(false);
    try {
      const saved = await researchGraphs.create(entity, name.trim(), selected);
      navigate('/?prepare=' + saved.graph_id);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <>
      <Button sx={{ alignSelf: 'start' }} onClick={() => setMode('choose')} variant="outlined">
        {t('journeys.contribute')}
      </Button>
      {mode && (
        <Dialog
          open
          fullWidth
          maxWidth="xs"
          onClose={busy ? undefined : () => setMode(undefined)}
          aria-labelledby="contributeTitle"
        >
          <DialogTitle id="contributeTitle">
            {t('journeys.' + (mode === 'choose' ? 'contribute' : mode))}
          </DialogTitle>
          <DialogContent>
            <Stack gap={2} mt={1} sx={{ overflowWrap: 'anywhere' }}>
              {mode === 'choose' ? (
                <>
                  <Typography fontWeight={700}>{row.source.source_title}</Typography>
                  <Typography variant="body2">{t('journeys.requestHint')}</Typography>
                  <Button
                    variant="contained"
                    disabled={!assertionText(row.relation)}
                    onClick={() => setMode('request')}
                  >
                    {t('journeys.request')}
                  </Button>
                  {!assertionText(row.relation) && (
                    <Alert severity="info">{t('journeys.noText')}</Alert>
                  )}
                  <Typography variant="body2">{t('journeys.dossierHint')}</Typography>
                  <Button variant="outlined" onClick={() => setMode('dossier')}>
                    {t('journeys.dossier')}
                  </Button>
                </>
              ) : !account ? (
                <>
                  <Typography>{t('journeys.login')}</Typography>
                  <Button
                    variant="contained"
                    component={RouterLink}
                    to="/account"
                    state={{ returnTo: location.pathname + location.search }}
                  >
                    {t('journeys.signIn')}
                  </Button>
                </>
              ) : mode === 'request' ? (
                <Send target={{ entity_id: entity, pin }} setBusy={setBusy} busy={busy} />
              ) : (
                <>
                  <Typography fontWeight={700}>{row.source.source_title}</Typography>
                  <Typography variant="body2">{t('journeys.private')}</Typography>
                  {!!others.length && (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={include}
                          disabled={busy}
                          onChange={(_, v) => setInclude(v)}
                        />
                      }
                      label={t('journeys.include', { count: others.length })}
                    />
                  )}
                  <TextField
                    label={t('journeys.name')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={busy}
                    slotProps={{ htmlInput: { maxLength: 120 } }}
                  />
                  {failed && <Alert severity="error">{t('savedGraphs.changed')}</Alert>}
                  <Button variant="contained" onClick={create} disabled={!name.trim() || busy}>
                    {t('journeys.create', { count: selected.length })}
                  </Button>
                </>
              )}
              <Button disabled={busy} onClick={() => setMode(undefined)}>
                {t('savedGraphs.cancel')}
              </Button>
            </Stack>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

export function FrozenEvidence({ evidence }: { evidence: FindingRequest['evidence'] }) {
  const { t } = useTranslation();
  const { pin, passage } = evidence;
  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <Typography fontWeight={700}>{evidence.title}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t('journeys.original')}
      </Typography>
      <Typography variant="body2">{evidence.original}</Typography>
      {passage ? (
        <>
          <Typography
            component="blockquote"
            lang="en"
            sx={{ m: 0, p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}
          >
            {passage.excerpt}
          </Typography>
          <Button href={passage.url} target="_blank" rel="noopener noreferrer">
            {t('passage.open')} · {passage.locator}
          </Button>
        </>
      ) : (
        <Typography variant="body2">{t('passage.missing')}</Typography>
      )}
      <details>
        <summary style={{ cursor: 'pointer' }}>{t('passage.versions')}</summary>
        <Typography variant="body2">
          {t('workGraph.revision')} · {pin.revision}
        </Typography>
        <Typography variant="body2">
          {t('passage.source')} · {evidence.source_revision}
        </Typography>
        <Button component={RouterLink} to={'/sources/' + pin.source}>
          {t('research.sources')}
        </Button>
      </details>
    </Stack>
  );
}

function Send({
  target,
  busy,
  setBusy,
}: {
  target: Target;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [reason, setReason] = useState('');
  const [proposal, setProposal] = useState('');
  const [error, setError] = useState('');
  const preview = useAsyncResource({
    deps: [target.entity_id, target.pin.revision],
    load: () => findingRequests.preview(target),
  });
  async function send() {
    if (!preview.data || busy) return;
    setBusy(true);
    setError('');
    try {
      const sent = await findingRequests.send({
        ...target,
        fingerprint: preview.data.fingerprint,
        reason: reason.trim(),
        proposal: proposal.trim() || null,
        reviewer_id: code.trim(),
      });
      navigate('/?prepare=&request=' + sent.id);
    } catch (e) {
      setError(
        e &&
          typeof e === 'object' &&
          'code' in e &&
          e.code === ErrorCode.DATABASE_CONSTRAINT_VIOLATION
          ? 'journeys.duplicate'
          : 'reviewGraph.failure',
      );
      setBusy(false);
    }
  }
  if (!preview.data) return <ReadingState request={preview} />;
  return (
    <>
      <FrozenEvidence evidence={preview.data.evidence} />
      <TextField
        disabled={busy}
        label={t('journeys.reason')}
        multiline
        minRows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 1500 } }}
      />
      <TextField
        disabled={busy}
        label={t('journeys.proposal')}
        multiline
        value={proposal}
        onChange={(e) => setProposal(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 1500 } }}
      />
      <TextField
        disabled={busy}
        label={t('reviewGraph.reviewer')}
        helperText={t('journeys.code')}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <Typography variant="body2">{t('journeys.requestHint')}</Typography>
      {error && (
        <Alert severity="error">
          {t(error)}{' '}
          <Button component={RouterLink} to="/?prepare=">
            {t('journeys.prepare')}
          </Button>
        </Alert>
      )}
      <Button disabled={busy || !code.trim() || !reason.trim()} variant="contained" onClick={send}>
        {t('journeys.send')}
      </Button>
    </>
  );
}
