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
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import {
  findingRequests,
  type CorrectionField,
  type FindingDraft,
  type FindingRequest,
  type Preview,
  type Target,
} from '../../api/findingRequests';
import { OriginalPassage } from './OriginalPassage';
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
                  <CorrectionChoice
                    key={pin.revision}
                    revision={account ? pin.revision : undefined}
                    available={!!assertionText(row.relation)}
                    start={() => setMode('request')}
                  />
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

function CorrectionChoice({
  revision,
  available,
  start,
}: {
  revision?: string;
  available: boolean;
  start: () => void;
}) {
  const { t } = useTranslation();
  const lookup = useAsyncResource({
    enabled: !!revision,
    deps: [revision],
    load: () => (revision ? findingRequests.activity(revision) : Promise.resolve(null)),
  });
  if (revision && (lookup.loading || !lookup.data)) return <ReadingState request={lookup} />;
  const activity = revision ? lookup.data : null;
  if (activity?.draft_version)
    return (
      <>
        <Typography variant="body2">
          {t('draftCorrection.saved', { number: activity.draft_number })} ·{' '}
          {t('draftCorrection.onlyMe')}
        </Typography>
        <Button
          component={RouterLink}
          variant="contained"
          to={'/?prepare=&draft=' + activity.draft_version}
        >
          {t('draftCorrection.continue')}
        </Button>
      </>
    );
  return (
    <>
      {activity?.request_id ? (
        <>
          <Typography variant="body2">
            {t(activity.answered ? 'correctionReply.received' : 'reviewGraph.waiting')}
          </Typography>
          <Button
            component={RouterLink}
            variant="contained"
            to={'/?prepare=&request=' + activity.request_id}
          >
            {t(activity.answered ? 'correctionReply.read' : 'correctionReply.pending')}
          </Button>
          {activity.answered && available && (
            <Button onClick={start}>{t('correctionReply.independent')}</Button>
          )}
        </>
      ) : (
        <>
          <Typography variant="body2">{t('draftCorrection.start')}</Typography>
          <Button variant="contained" disabled={!available} onClick={start}>
            {t('journeys.request')}
          </Button>
        </>
      )}
      {!available && <Alert severity="info">{t('journeys.noText')}</Alert>}
    </>
  );
}

const fields = {
  timeframe: 'articleMatch.time',
  comparator: 'articleMatch.comparator',
  outcome_measure: 'articleMatch.measure',
} as const;

type Evidence = FindingRequest['evidence'];

export function ChangedFocus({
  before,
  after,
}: {
  before: Evidence['focus'];
  after: Evidence['focus'];
}) {
  const { t } = useTranslation();
  if ((before ?? null) === (after ?? null)) return null;
  return (
    <Typography variant="body2">
      {t('correctionReply.focusChange', {
        before: t(before ? fields[before] : 'journeys.whole'),
        after: t(after ? fields[after] : 'journeys.whole'),
      })}
    </Typography>
  );
}

export function RecordedField({
  evidence,
  focus = evidence.focus,
}: {
  evidence: Evidence;
  focus?: CorrectionField | null;
}) {
  const { t } = useTranslation();
  if (!focus || !evidence.context?.[focus]) return null;
  return (
    <Stack gap={0.25} sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body2" fontWeight={700}>
        {t(fields[focus])} · {t('journeys.extracted')}
      </Typography>
      <Typography>{evidence.context[focus]}</Typography>
    </Stack>
  );
}

export function FrozenEvidence({ evidence }: { evidence: Evidence }) {
  const { t } = useTranslation();
  const { pin, context, original, passage, abstract_match, transcription_ref } = evidence;
  const source = {
    frozen: { relation: pin.revision, source: evidence.source_revision },
    passage,
    abstract_match,
    transcription_ref,
    scope: context,
    evidence_context: {
      assertion_text: original,
      statistical_support: context?.statistical_support,
    },
  };
  return (
    <Stack gap={0.5} sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body2" fontWeight={700}>
        {evidence.title}
      </Typography>
      <OriginalPassage relation={source} expanded={!!passage} showMissing />
      <details open={!passage && !abstract_match && !transcription_ref}>
        <summary style={{ cursor: 'pointer', paddingBlock: 10 }}>{t('journeys.original')}</summary>
        <Typography variant="body2">{original}</Typography>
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
  const preview = useAsyncResource({
    deps: [target.entity_id, target.pin.claim, target.pin.revision],
    load: () => findingRequests.preview(target),
  });
  if (preview.loading || !preview.data) return <ReadingState request={preview} />;
  return <CorrectionForm snapshot={preview.data} busy={busy} setBusy={setBusy} />;
}

export function CorrectionForm({
  snapshot,
  draft,
  previous,
  busy,
  setBusy,
}: {
  snapshot: Preview;
  draft?: FindingDraft;
  previous?: FindingRequest;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { evidence, fingerprint } = snapshot;
  const [code, setCode] = useState('');
  const [focus, setFocus] = useState<CorrectionField | ''>(evidence.focus ?? '');
  const [reason, setReason] = useState(draft?.reason ?? '');
  const [proposal, setProposal] = useState(draft?.proposal ?? '');
  const [error, setError] = useState('');
  const changed =
    !draft ||
    focus !== (draft.evidence.focus ?? '') ||
    reason.trim() !== draft.reason ||
    proposal.trim() !== (draft.proposal ?? '');
  const unchanged =
    !!previous &&
    previous.reason === reason.trim() &&
    (previous.proposal ?? '') === proposal.trim();
  const canSend = !unchanged && (!draft || !changed);
  async function submit(save: boolean) {
    if (busy || (!save && !canSend)) return;
    setBusy(true);
    setError('');
    const data = {
      entity_id: evidence.entity_id,
      pin: evidence.pin,
      fingerprint,
      focus: focus || undefined,
      reason: reason.trim(),
      proposal: proposal.trim() || null,
    };
    try {
      if (save) {
        const saved = await findingRequests.save({ ...data, previous_id: draft?.id });
        navigate('/?prepare=&draft=' + saved.id, { replace: !!draft });
        return;
      }
      const sent = draft
        ? await findingRequests.submit(draft.id, code.trim())
        : await findingRequests.send({ ...data, reviewer_id: code.trim() });
      navigate('/?prepare=&request=' + sent.id, { replace: !!draft });
    } catch (e) {
      const conflict =
        e &&
        typeof e === 'object' &&
        'code' in e &&
        e.code === ErrorCode.DATABASE_CONSTRAINT_VIOLATION;
      setError(
        conflict
          ? save || draft
            ? 'draftCorrection.conflict'
            : 'journeys.duplicate'
          : save
            ? 'draftCorrection.failed'
            : 'reviewGraph.failure',
      );
      setBusy(false);
    }
  }
  const options = (Object.keys(fields) as CorrectionField[]).filter(
    (key) => evidence.context?.[key],
  );
  return (
    <>
      <FrozenEvidence evidence={evidence} />
      {options.length > 0 && (
        <TextField
          select
          disabled={busy}
          label={t('journeys.field')}
          value={focus || 'all'}
          onChange={(e) =>
            setFocus(e.target.value === 'all' ? '' : (e.target.value as CorrectionField))
          }
        >
          <MenuItem value="all">{t('journeys.whole')}</MenuItem>
          {options.map((key) => (
            <MenuItem key={key} value={key}>
              {t(fields[key])}
            </MenuItem>
          ))}
        </TextField>
      )}
      <RecordedField evidence={evidence} focus={focus || null} />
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
      <Button
        disabled={busy || !reason.trim() || !changed || unchanged}
        variant={changed ? 'contained' : 'outlined'}
        onClick={() => submit(true)}
      >
        {t(draft ? 'draftCorrection.update' : 'draftCorrection.save')}
      </Button>
      <Typography variant="body2" color="text.secondary">
        {t(
          unchanged
            ? 'correctionReply.editFirst'
            : draft && changed
              ? 'draftCorrection.unsaved'
              : previous
                ? 'correctionReply.private'
                : 'draftCorrection.private',
        )}
      </Typography>
      <TextField
        disabled={busy || !canSend}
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
      <Button
        disabled={busy || !code.trim() || !reason.trim() || !canSend}
        variant="contained"
        onClick={() => submit(false)}
      >
        {t('journeys.send')}
      </Button>
    </>
  );
}
