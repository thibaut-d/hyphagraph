import { useState } from 'react';
import {
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import type { Action, EvidenceScope, Pair, Question, Revision, Source } from './model';
import { BriefPreview } from './BriefPreview';
import { briefTarget, planBriefChange } from './briefImpact';
import { latest } from './reviewCase';
import { useCopy } from './useCopy';

export function DecisionEditor({
  pair: p,
  source,
  events,
  append,
  evidenceScope,
  impact,
}: {
  pair: Pair;
  source: Source;
  events: Revision[];
  append: (event: Revision) => void;
  evidenceScope: EvidenceScope;
  impact?: { q: Question; inspect: (id: string) => void };
}) {
  const { t, lang } = useCopy();
  const [include, setInclude] = useState(false);
  const [verified, verify] = useState(false);
  const [reason, setReason] = useState('');
  const [text, setText] = useState('');
  const [action, choose] = useState<Action>('defer');
  const previous = latest(events, p.id);
  const original = p.human ? t(p.human) : undefined;
  const before = previous ? previous.after : original;
  const modified = action === 'correct' || action === 'add';
  const after = modified
    ? text.trim()
    : action === 'accept'
      ? t(p.machine!)
      : action === 'reject' || action === 'keep'
        ? original
        : action === 'undo'
          ? previous?.before
          : before;
  const target = impact && briefTarget(impact.q, p.id, evidenceScope);
  const canOffer = target && (modified || action === 'accept');
  const change = target
    ? planBriefChange(
        previous?.briefChange,
        action,
        canOffer && include && after ? { text: after, lang } : undefined,
      )
    : undefined;
  const actions: Action[] = ['defer', 'correct'];
  if (p.human && !p.machine) actions.push('keep');
  if (p.machine) actions.push('reject');
  if (p.machine && !p.fault && p.match !== 'unknown') actions.push('accept');
  if (!p.human) actions.push('add');
  if (previous && previous.action !== 'undo') actions.push('undo');
  const commit = () => {
    append({
      sequence: events.length + 1,
      id: p.id,
      evidenceScope,
      action,
      verified,
      reason: reason.trim(),
      before,
      after,
      at: new Date().toISOString(),
      actor: 'SIM-01',
      supersedes: previous?.sequence,
      ...(change && { briefChange: change }),
    });
    setReason('');
    setText('');
    verify(false);
    setInclude(false);
    choose('defer');
  };

  return (
    <>
      <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
        {actions.map((k) => (
          <Button
            sx={{ minHeight: 44 }}
            key={k}
            aria-pressed={action === k}
            variant={action === k ? 'contained' : 'outlined'}
            onClick={() => {
              if (action !== k) setInclude(false);
              choose(k);
            }}
          >
            {t(k)}
          </Button>
        ))}
      </Stack>
      {modified && (
        <TextField
          label={t('replacement')}
          multiline
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      {target && modified && !text && (
        <Button
          sx={{ minHeight: 44, alignSelf: 'start' }}
          onClick={() => setText(t(target.example))}
        >
          {t('insertExample')}
        </Button>
      )}
      {(!modified || !impact) && (
        <Typography sx={{ overflowWrap: 'anywhere' }}>
          {t('preview')} · H1 → {after || t('absent')}
        </Typography>
      )}
      {impact && (
        <Stack gap={0.75}>
          {canOffer && (
            <FormControlLabel
              sx={{ mr: 0, minHeight: 44 }}
              control={
                <Switch
                  slotProps={{ input: { role: 'switch' } }}
                  checked={include}
                  onChange={(_, checked) => setInclude(checked)}
                />
              }
              label={t('offerBrief')}
            />
          )}
          {canOffer && include && !after && (
            <Typography variant="body2" role="status">
              {t('impactNoProposal')}
            </Typography>
          )}
          {change?.before && !change.after && (
            <Typography variant="body2" role="status">
              {t('impactRemovalWarning')}
            </Typography>
          )}
          <BriefPreview
            {...impact}
            id={p.id}
            action={action}
            events={events}
            evidenceScope={evidenceScope}
            change={change}
          />
        </Stack>
      )}
      <Typography variant="body2" lang={source.language}>
        “{source.excerpt}”
      </Typography>
      <FormControlLabel
        control={<Checkbox checked={verified} onChange={(e) => verify(e.target.checked)} />}
        label={t('verified')}
      />
      <TextField
        label={t('reason')}
        multiline
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button
        variant="contained"
        sx={{ alignSelf: 'start' }}
        disabled={
          !reason.trim() ||
          (modified && !text.trim()) ||
          (!verified && action !== 'defer' && action !== 'undo')
        }
        onClick={commit}
      >
        {t('record')}
      </Button>
    </>
  );
}
