import { useState } from 'react';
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
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import { Statement } from './ManualGraph';
import { ContextSummary } from './ManualContext';
import { PassageCard } from './ManualPassage';
import { currentComparisons, currentLinks, type ManualRevision } from './manual';
import {
  canSubmit,
  checkRelation,
  decideGraph,
  latestSubmission,
  relationChanged,
  reviewedAll,
  submitGraph,
  type GraphFile,
  type Submission,
} from './graphSubmission';
import { useCopy } from './useCopy';

function Claim({ link }: { link: ManualRevision['link'] }) {
  const { t } = useCopy();
  return (
    <Typography fontWeight={700} fontSize={15}>
      {link.subject} · {link.predicate} · {link.object}
      {link.alternative && ' ' + t('networkOr') + ' ' + link.alternative}
    </Typography>
  );
}

export function Wording({
  revision,
  detailsOnly,
}: {
  revision: ManualRevision;
  detailsOnly?: boolean;
}) {
  const { t } = useCopy();
  const { link } = revision;
  return (
    <Stack gap={0.5}>
      {!detailsOnly && <Claim link={link} />}
      {link.condition && <Typography fontSize={15}>{link.condition}</Typography>}
      {link.exception && (
        <Typography fontSize={15}>
          {t('authorException')} · {link.exception}
        </Typography>
      )}
      {link.context && <ContextSummary context={link.context} />}
    </Stack>
  );
}

function Relationship({
  revision,
  previous,
  compare,
}: {
  revision: ManualRevision;
  previous?: ManualRevision;
  compare: boolean;
}) {
  const { t } = useCopy();
  const changed = previous && relationChanged(previous, revision);
  const { link } = revision;
  const shareClaim =
    !!previous &&
    !!link.condition &&
    !!previous.link.condition &&
    previous.link.subject === link.subject &&
    previous.link.predicate === link.predicate &&
    previous.link.object === link.object &&
    previous.link.alternative === link.alternative;
  return (
    <Stack gap={1.4}>
      <Typography fontWeight={700} color="primary" variant="body2">
        {t('handoffRelation', { id: revision.id })} · {t('authorVersion')} {revision.version}
        {compare && !changed && ' · ' + t(previous ? 'handoffUnchanged' : 'handoffAdded')}
      </Typography>
      {changed ? (
        <>
          {shareClaim && <Claim link={link} />}
          <Box sx={{ borderLeft: 3, borderColor: 'divider', pl: 1.5, color: 'text.secondary' }}>
            <Typography variant="body2" fontWeight={700} mb={0.5}>
              {t('handoffBefore')}
            </Typography>
            <Wording revision={previous} detailsOnly={shareClaim} />
            {JSON.stringify(previous.passage) !== JSON.stringify(revision.passage) && (
              <Box component="details">
                <summary>{t('handoffPriorSource')}</summary>
                <PassageCard passage={previous.passage} />
              </Box>
            )}
          </Box>
          <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
            <Typography variant="body2" fontWeight={700} color="primary" mb={0.5}>
              {t('handoffAfter')}
            </Typography>
            <Wording revision={revision} detailsOnly={shareClaim} />
          </Box>
        </>
      ) : (
        <>
          <Statement revision={revision} />
          {revision.link.context && <ContextSummary context={revision.link.context} />}
        </>
      )}
      <PassageCard passage={revision.passage} showTitle={false} />
    </Stack>
  );
}

export function Comparisons({ items }: { items: Submission['comparisons'] }) {
  const { t } = useCopy();
  return items.length ? (
    <Stack gap={1}>
      <Typography fontWeight={700}>{t('handoffCompared')}</Typography>
      {items.map((item) => (
        <Box key={item.ids.join('-')}>
          <Typography fontWeight={700}>
            M{item.ids[0]} ↔ M{item.ids[1]} ·{' '}
            {t(item.stale ? 'pairStale' : 'pairKind_' + item.kind)}
          </Typography>
          <Typography>{item.reason}</Typography>
        </Box>
      ))}
    </Stack>
  ) : null;
}

function Trail({ rounds }: { rounds: Submission[] }) {
  const { t, lang } = useCopy();
  const date = (at: string) =>
    new Date(at).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <Stack gap={1.75} divider={<Divider />}>
      {rounds.map(({ number, submittedAt, decision, links, comparisons }) => (
        <Stack key={number} gap={0.7}>
          <Typography color="primary" fontWeight={700}>
            {t('handoffRound', { n: number })}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('handoffContributor')} · {date(submittedAt)}
          </Typography>
          <Box component="details">
            <summary>{t('handoffHistoryVersion')}</summary>
            <Stack gap={2} mt={1}>
              {links.map((r) => (
                <Relationship key={r.id} revision={r} compare={false} />
              ))}
              <Comparisons items={comparisons} />
            </Stack>
          </Box>
          {decision && (
            <>
              <Typography variant="body2" color="text.secondary">
                {t('handoffReviewer')} · {date(decision.at)}
              </Typography>
              <Typography fontWeight={700}>
                {decision.kind === 'changes'
                  ? t('handoffRevise', { id: decision.relation })
                  : t('handoffApproved')}
              </Typography>
              <Typography>{decision.reason}</Typography>
            </>
          )}
        </Stack>
      ))}
    </Stack>
  );
}

type Props = {
  file: GraphFile;
  sending: boolean;
  reviewer: boolean;
  update: (file: GraphFile) => void;
  commit: (file: GraphFile) => void;
  close: () => void;
};

export function GraphHandoff({ file, sending, reviewer, update, commit, close }: Props) {
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const last = latestSubmission(file);
  if (!sending && !last) throw new Error('No submitted graph to review');
  const snapshot = sending ? undefined : last;
  const before = sending ? last : file.rounds[file.rounds.length - 2];
  const links = snapshot?.links ?? currentLinks(file.draft);
  const comparisons = snapshot?.comparisons ?? currentComparisons(file.draft);
  const number = snapshot?.number ?? file.rounds.length + 1;
  const decision = snapshot?.decision;
  const reviewing = reviewer && !sending && !decision;
  const approved = decision?.kind === 'approved';
  const checked = file.checked ?? [];
  const allChecked = !!snapshot && reviewedAll(snapshot, checked);
  const stale = comparisons.some((item) => item.stale);
  const request = before?.decision?.kind === 'changes' ? before.decision : undefined;
  const [mode, show] = useState<'graph' | 'request' | 'approve'>('graph');
  const [relation, choose] = useState(request?.relation ?? links[0].id);
  const target = links.find((r) => r.id === relation)!;
  const [reason, write] = useState('');
  function changeMode(next: typeof mode) {
    show(next);
    write('');
  }
  function decide() {
    const choice =
      mode === 'request'
        ? { kind: 'changes' as const, relation, reason }
        : { kind: 'approved' as const, reason };
    commit(decideGraph(file, number, choice, new Date().toISOString()));
  }
  const title =
    mode === 'request'
      ? 'handoffRequest'
      : mode === 'approve'
        ? 'handoffApproveTitle'
        : sending
          ? last
            ? 'handoffSubmitAgain'
            : 'handoffPreview'
          : approved
            ? 'handoffApproved'
            : reviewing
              ? request
                ? 'handoffInspectChange'
                : 'handoffInspect'
              : 'handoffReadOnly';
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={small}
      onClose={close}
      aria-labelledby="graph-handoff-title"
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 46, lineHeight: 1.25 },
        '& summary': {
          cursor: 'pointer',
          color: 'primary.main',
          fontWeight: 700,
          py: 1.5,
          minHeight: 44,
        },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2.5, py: 1.5 }}>
        <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="body2" color="primary" fontWeight={700}>
              {t(reviewer ? 'handoffReviewer' : 'handoffContributor')} ·{' '}
              {t('handoffRound', { n: number })}
            </Typography>
            <Typography
              component="h2"
              id="graph-handoff-title"
              fontSize={21}
              fontWeight={700}
              lineHeight={1.3}
            >
              {t(title)}
            </Typography>
          </Box>
          <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers key={mode} sx={{ px: 2.5, py: 2 }}>
        <Stack gap={1.75}>
          <Typography fontSize={18} lineHeight={1.38} fontWeight={700}>
            {snapshot?.question ?? file.draft.question}
          </Typography>
          {mode === 'graph' ? (
            <>
              {sending && <Typography variant="body2">{t('handoffExplain')}</Typography>}
              {reviewing && file.publications?.length && (
                <Typography variant="body2" color="primary">
                  {t('pubRecheck')}
                </Typography>
              )}
              {decision && (
                <Stack gap={0.7} sx={{ p: 1.75, bgcolor: 'background.default', borderRadius: 2 }}>
                  <Typography fontWeight={700} color={approved ? 'success.main' : 'warning.main'}>
                    {decision.kind === 'changes'
                      ? t('handoffRevise', { id: decision.relation })
                      : t('handoffApprovedReason')}
                  </Typography>
                  <Typography>{decision.reason}</Typography>
                  {approved && <Typography variant="body2">{t('handoffScope')}</Typography>}
                </Stack>
              )}
              {request && !decision && (
                <Box sx={{ p: 1.5, bgcolor: 'background.default', borderRadius: 2 }}>
                  <Typography fontWeight={700} variant="body2" color="warning.main">
                    {t('handoffRevise', { id: request.relation })}
                  </Typography>
                  <Typography fontSize={15}>{request.reason}</Typography>
                </Box>
              )}
              {approved && (
                <>
                  <Typography component="h3" fontWeight={700}>
                    {t('handoffTrail')}
                  </Typography>
                  <Trail rounds={file.rounds} />
                </>
              )}
              <Stack divider={<Divider />} gap={2.25}>
                {links.map((r) => (
                  <Stack key={r.id} gap={1}>
                    <Relationship
                      revision={r}
                      previous={before?.links.find((item) => item.id === r.id)}
                      compare={!!before}
                    />
                    {reviewing && (
                      <FormControlLabel
                        sx={{
                          m: 0,
                          minHeight: 48,
                          bgcolor: 'background.default',
                          borderRadius: 2,
                          pr: 1.25,
                        }}
                        control={
                          <Checkbox
                            checked={checked.includes(r.id)}
                            onChange={() => update(checkRelation(file, number, r.id))}
                          />
                        }
                        label={t('handoffCheck', { id: r.id })}
                      />
                    )}
                  </Stack>
                ))}
              </Stack>
              <Comparisons items={comparisons} />
              {stale && (
                <Typography role="alert" color="warning.main">
                  {t('handoffStale')}
                </Typography>
              )}
              {sending && !stale && !canSubmit(file) && (
                <Typography role="alert" color="warning.main">
                  {t('handoffNoChange')}
                </Typography>
              )}
              {!approved && !!file.rounds.length && (
                <Box component="details">
                  <summary>{t('handoffTrail')}</summary>
                  <Trail rounds={file.rounds} />
                </Box>
              )}
            </>
          ) : (
            <>
              {mode === 'request' ? (
                <>
                  {links.length > 1 && (
                    <TextField
                      select
                      label={t('handoffChoose')}
                      value={relation}
                      onChange={(event) => choose(Number(event.target.value))}
                    >
                      {links.map((r) => (
                        <MenuItem key={r.id} value={r.id} sx={{ whiteSpace: 'normal' }}>
                          M{r.id} · {r.link.object}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                  <Stack gap={1}>
                    <Typography variant="body2" color="primary" fontWeight={700}>
                      {t('handoffCurrent')} · M{target.id}
                    </Typography>
                    <Wording revision={target} />
                    <PassageCard passage={target.passage} compact />
                  </Stack>
                </>
              ) : (
                <Typography color="primary" fontWeight={700}>
                  {t('handoffChecks', { done: checked.length, total: links.length })}
                </Typography>
              )}
              <TextField
                required
                multiline
                minRows={3}
                label={t(mode === 'request' ? 'handoffAskText' : 'handoffDecisionText')}
                value={reason}
                onChange={(event) => write(event.target.value)}
              />
              <Typography variant="body2">
                {t(mode === 'request' ? 'handoffAskHelp' : 'handoffApproveHelp')}
              </Typography>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5, pb: 'max(12px,env(safe-area-inset-bottom))' }}>
        <Stack gap={1} width="100%">
          <Typography variant="caption" color="text.secondary" textAlign="center">
            {reviewing && mode === 'graph' && !allChecked ? t('handoffCheckHelp') : t('sim')}
          </Typography>
          {mode !== 'graph' ? (
            <Stack direction="row" gap={1}>
              <IconButton
                aria-label={t('handoffBack')}
                sx={{ width: 46, height: 46 }}
                onClick={() => changeMode('graph')}
              >
                <ArrowBack />
              </IconButton>
              <Button fullWidth variant="contained" disabled={!reason.trim()} onClick={decide}>
                {t(mode === 'request' ? 'handoffSendRequest' : 'handoffApproveConfirm')}
              </Button>
            </Stack>
          ) : sending ? (
            <Button
              variant="contained"
              disabled={!canSubmit(file)}
              onClick={() => commit(submitGraph(file, new Date().toISOString()))}
            >
              {t(last ? 'handoffDeliverAgain' : 'handoffDeliver')}
            </Button>
          ) : reviewing ? (
            <Stack direction="row" gap={1}>
              <Button
                sx={{ flex: 1.7, px: 1 }}
                variant="outlined"
                onClick={() => changeMode('request')}
              >
                {t('handoffRequest')}
              </Button>
              <Button
                sx={{ flex: 1, px: 1 }}
                variant="contained"
                disabled={!allChecked || stale}
                onClick={() => changeMode('approve')}
              >
                {t('handoffApprove')}
              </Button>
            </Stack>
          ) : (
            <Button onClick={close}>{t('handoffReturn')}</Button>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
