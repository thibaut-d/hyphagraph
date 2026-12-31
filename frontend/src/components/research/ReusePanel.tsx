import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  FormControlLabel,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  reuse,
  type Action,
  type Candidate,
  type Manifest,
  type Meaning,
  type Mode,
  type Workspace,
} from '../../api/reuse';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { useAsyncResource } from '../../hooks/useAsyncResource';

const last = (item: Candidate) => item.events[item.events.length - 1];
const fields = ['wording', 'scope', 'comparator', 'timeframe', 'uncertainty'] as const;
const summaryStyle = { cursor: 'pointer', paddingBlock: 10, fontWeight: 700 };

export function ReusePanel({ id, back }: { id: string; back: string }) {
  const { t } = useTranslation();
  const request = useAsyncResource({ deps: [id], load: () => reuse.workspace(id) });
  return (
    <>
      <Button component={RouterLink} sx={{ alignSelf: 'start' }} to={back}>
        {t('reviewGraph.back')}
      </Button>
      <Typography variant="h4" component="h1">
        {t('reuse.title')}
      </Typography>
      {request.error ? (
        <Alert
          severity="warning"
          action={<Button onClick={request.reload}>{t('research.retry')}</Button>}
        >
          {t('reuse.stale')}
        </Alert>
      ) : request.data && !request.loading ? (
        <Selection id={id} workspace={request.data} reload={request.reload} />
      ) : (
        <ReadingState request={request} />
      )}
    </>
  );
}

function Selection({
  id,
  workspace: w,
  reload,
}: {
  id: string;
  workspace: Workspace;
  reload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('references');
  const [relations, select] = useState<string[]>([]);
  const [editing, setEditing] = useState<Candidate>();
  const [preview, setPreview] = useState<Manifest>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function transfer() {
    setBusy(true);
    setFailed(false);
    try {
      if (preview) await reuse.download(id, { relations, mode }, preview);
      else setPreview(await reuse.preview(id, { relations, mode }));
    } catch {
      setPreview(undefined);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Typography>
        {t('savedGraphs.version', { number: w.version })} ·{' '}
        {t(w.received ? 'reuse.reviewHint' : 'reuse.authorHint')}
      </Typography>
      {!!w.missing && <Alert severity="warning">{t('reuse.missing', { count: w.missing })}</Alert>}
      {!w.received && !!w.items.length && (
        <SectionCard>
          <Stack gap={1.5}>
            <TextField
              select
              disabled={busy}
              value={mode}
              label={t('reuse.content')}
              onChange={(e) => {
                setMode(e.target.value as Mode);
                select([]);
                setFailed(false);
              }}
            >
              {['references', 'statements'].map((k) => (
                <MenuItem key={k} value={k}>
                  {t('reuse.' + k)}
                </MenuItem>
              ))}
            </TextField>
            <Typography variant="body2">{t('reuse.' + mode + 'Hint')}</Typography>
          </Stack>
        </SectionCard>
      )}
      {w.items.map((item) => {
        const { evidence: e } = item;
        const state = last(item)?.action;
        const canEdit = w.received
          ? state === 'propose' || state === 'accept'
          : !state || state === 'return' || state === 'defer';
        return (
          <SectionCard key={e.relation}>
            <Stack gap={1.25}>
              <Typography color="primary" fontWeight={700}>
                {e.document.issuer
                  ? e.document.issuer + ' · ' + e.document.jurisdiction + ' · ' + e.document.edition
                  : t('reuse.study') + ' · ' + e.document.year}
              </Typography>
              <Typography fontWeight={700} component="h2">
                {e.document.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {e.document.locator}
              </Typography>
              <Typography
                component="blockquote"
                lang={e.document.issuer ? 'fr' : 'en'}
                sx={{ m: 0, pl: 1.5, borderLeft: 3, borderColor: 'primary.main' }}
              >
                {e.excerpt}
              </Typography>
              <Link target="_blank" rel="noopener noreferrer" href={e.document.url}>
                {t('passage.open')}
              </Link>
              <Typography fontWeight={700}>{t('reuse.status.' + (state || 'unseen'))}</Typography>
              {last(item)?.reason && <Typography variant="body2">{last(item).reason}</Typography>}
              {!w.received && (mode === 'references' || state === 'accept') && (
                <FormControlLabel
                  control={
                    <Checkbox
                      disabled={busy}
                      checked={relations.includes(e.relation)}
                      onChange={(_, checked) =>
                        select(
                          checked
                            ? [...relations, e.relation]
                            : relations.filter((k) => k !== e.relation),
                        )
                      }
                    />
                  }
                  label={t(
                    mode === 'references' ? 'reuse.includeReference' : 'reuse.includeStatement',
                  )}
                />
              )}
              {mode === 'statements' && state !== 'accept' && (
                <Typography variant="body2">{t('reuse.blocked')}</Typography>
              )}
              {canEdit ? (
                <Button
                  variant={state === 'propose' ? 'contained' : 'outlined'}
                  disabled={busy}
                  onClick={() => setEditing(item)}
                >
                  {t(w.received ? 'reuse.inspect' : 'reuse.propose')}
                </Button>
              ) : (
                <details>
                  <summary style={summaryStyle}>{t('reuse.history')}</summary>
                  <Trace item={item} />
                </details>
              )}
            </Stack>
          </SectionCard>
        );
      })}
      {!w.received && !!w.items.length && (
        <>
          {failed && (
            <Alert
              severity="error"
              action={<Button onClick={reload}>{t('reviewGraph.refresh')}</Button>}
            >
              {t('reuse.stale')}
            </Alert>
          )}
          <Box
            sx={{
              position: relations.length ? 'sticky' : 'static',
              bottom: 8,
              bgcolor: 'background.paper',
              p: 1,
              borderRadius: 3,
              zIndex: 1,
            }}
          >
            <Button
              variant="contained"
              fullWidth
              disabled={busy || !relations.length}
              onClick={transfer}
            >
              {t('reuse.preview', { count: relations.length })}
            </Button>
          </Box>
        </>
      )}
      {editing && (
        <Edit
          id={id}
          item={editing}
          review={w.received}
          reload={reload}
          close={() => setEditing(undefined)}
        />
      )}
      {preview && (
        <Dialog
          fullWidth
          open
          onClose={busy ? undefined : () => setPreview(undefined)}
          aria-labelledby="preview-title"
        >
          <DialogTitle id="preview-title">{t('reuse.' + mode)}</DialogTitle>
          <DialogContent>
            <Stack gap={1.75} sx={{ overflowWrap: 'anywhere' }}>
              <Typography fontWeight={700}>
                {t('reuse.counts', {
                  nodes: preview.nodes.length,
                  links: preview.relationships.length,
                  excluded: preview.excluded,
                })}
              </Typography>
              <Alert severity="info">{t('reuse.' + mode + 'Hint')}</Alert>
              {preview.nodes
                .filter((n) => !['participant', 'locator'].includes(n.kind))
                .sort((a, b) => Number(a.kind === 'source') - Number(b.kind === 'source'))
                .map((n) => (
                  <Stack key={n.id}>
                    <Typography fontWeight={700}>{n.name}</Typography>
                    {n.direction && (
                      <>
                        <Typography>
                          {t('reuse.' + n.direction)} · {n.scope}
                        </Typography>
                        <Typography>{n.uncertainty}</Typography>
                      </>
                    )}
                  </Stack>
                ))}
              <details>
                <summary style={summaryStyle}>{t('reuse.manifest')}</summary>
                <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
                  {JSON.stringify(preview, null, 2)}
                </Box>
              </details>
              <Typography variant="body2">{t('reuse.instructions')}</Typography>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ flexWrap: 'wrap' }}>
            <Button disabled={busy} onClick={() => setPreview(undefined)}>
              {t('savedGraphs.cancel')}
            </Button>
            <Button variant="contained" onClick={transfer} disabled={busy}>
              {t('reuse.download')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}

function Trace({ item }: { item: Candidate }) {
  const { t, i18n } = useTranslation();
  const e = item.evidence;
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  return (
    <Stack divider={<Divider />} gap={1.5}>
      <Stack gap={1}>
        <Typography fontWeight={700}>
          {t('journeys.original')} · {e.model || t('reuse.unknown')}
        </Typography>
        <Typography>{e.original}</Typography>
        {e.original_direction && (
          <Typography variant="body2">
            {t('reuse.direction')} · {e.original_direction}
          </Typography>
        )}
        {e.note && (
          <Alert severity={e.assessment === 'conflict' ? 'warning' : 'info'}>{e.note[lang]}</Alert>
        )}
        {e.corrected_wording && (
          <Typography>
            {t('journeys.suggestion')} · {e.corrected_wording}
          </Typography>
        )}
        <details>
          <summary style={summaryStyle}>{t('reuse.trace')}</summary>
          {e.roles.map((r) => (
            <Typography key={r.id} variant="body2">
              {r.role} · {r.label}
            </Typography>
          ))}
          <Typography variant="body2">
            {t('workGraph.revision')} · {e.revision}
          </Typography>
          <Typography variant="body2">
            {t('passage.source')} · {e.document.revision}
          </Typography>
          {e.extractions.map((run) => (
            <Typography variant="body2" key={run.id}>
              {run.model} · {run.created_at} · {run.id}
            </Typography>
          ))}
        </details>
      </Stack>
      {item.events.map((event) => (
        <Stack gap={0.5} key={event.id}>
          <Typography fontWeight={700}>
            {t('reuse.status.' + event.action)} ·{' '}
            {new Date(event.at).toLocaleDateString(i18n.language)}
          </Typography>
          {event.meaning && (
            <>
              <Typography color="primary">{t('reuse.' + event.meaning.direction)}</Typography>
              {fields.map((k) => (
                <Typography key={k}>
                  <strong>{t('reuse.' + k)}</strong> · {event.meaning?.[k]}
                </Typography>
              ))}
            </>
          )}
          <Typography>
            {t('reuse.reason')} · {event.reason}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

function Edit({
  id,
  item,
  review,
  reload,
  close,
}: {
  id: string;
  item: Candidate;
  review: boolean;
  reload: () => Promise<void>;
  close: () => void;
}) {
  const { t } = useTranslation();
  const e = item.evidence;
  const guidance = e.category === 'guidance';
  const conflict = e.assessment === 'conflict';
  const previous = [...item.events].reverse().find((x) => x.meaning)?.meaning;
  const [meaning, setMeaning] = useState<Meaning>(
    previous ?? {
      wording: e.corrected_wording ?? (conflict ? '' : e.original),
      direction: guidance ? 'insufficient_to_recommend' : conflict ? 'uncertain' : '',
      comparator: String(e.scope?.comparator ?? ''),
      scope: String(e.scope?.guidance_scope ?? ''),
      timeframe: String(e.scope?.['subgroup.timeframe.period'] ?? ''),
      uncertainty: '',
    },
  );
  const [action, setAction] = useState<Action | ''>(review ? '' : 'propose');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save() {
    if (!action) return;
    setBusy(true);
    try {
      await reuse.record(id, {
        relation: e.relation,
        fingerprint: item.fingerprint,
        action,
        reason,
        meaning: review ? null : meaning,
      });
      await reload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  const valid =
    action &&
    reason.trim() &&
    (review ||
      (Object.values(meaning).every((v) => v.trim()) &&
        (!conflict || meaning.wording.trim() !== e.original.trim())));
  return (
    <Dialog open fullWidth onClose={busy ? undefined : close} aria-labelledby="reuse-title">
      <DialogTitle id="reuse-title">{t(review ? 'reuse.inspect' : 'reuse.propose')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
          <Link target="_blank" rel="noopener noreferrer" href={e.document.url}>
            {e.document.locator}
          </Link>
          <Typography>{e.excerpt}</Typography>
          <Trace item={item} />
          {!review ? (
            <>
              <TextField
                select
                label={t('reuse.direction')}
                value={meaning.direction}
                disabled={busy || guidance || conflict}
                onChange={(ev) => setMeaning({ ...meaning, direction: ev.target.value })}
              >
                {['supports', 'contradicts', 'uncertain', 'insufficient_to_recommend']
                  .filter((d) => guidance === (d === 'insufficient_to_recommend'))
                  .map((d) => (
                    <MenuItem key={d} value={d}>
                      {t('reuse.' + d)}
                    </MenuItem>
                  ))}
              </TextField>
              {fields.map((k) => (
                <TextField
                  key={k}
                  multiline
                  disabled={busy}
                  value={meaning[k]}
                  label={t('reuse.' + k)}
                  slotProps={{ htmlInput: { maxLength: 1000 } }}
                  onChange={(ev) => setMeaning({ ...meaning, [k]: ev.target.value })}
                />
              ))}
            </>
          ) : (
            <TextField
              select
              disabled={busy}
              label={t('reuse.decision')}
              value={action}
              onChange={(ev) => setAction(ev.target.value as Action)}
            >
              {['accept', 'return', 'exclude', 'defer']
                .filter((k) => k !== 'accept' || last(item)?.action !== 'accept')
                .map((k) => (
                  <MenuItem key={k} value={k}>
                    {t('reuse.' + k)}
                  </MenuItem>
                ))}
            </TextField>
          )}
          <TextField
            label={t('reuse.reason')}
            value={reason}
            onChange={(ev) => setReason(ev.target.value)}
            multiline
            minRows={2}
            disabled={busy}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />
          <Typography variant="body2">{t('reuse.privacy')}</Typography>
          {failed && <Alert severity="error">{t('reuse.stale')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button disabled={busy} onClick={close}>
          {t('savedGraphs.cancel')}
        </Button>
        <Button disabled={busy || !valid} variant="contained" onClick={save}>
          {t(review ? 'reviewGraph.record' : 'reuse.send')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
