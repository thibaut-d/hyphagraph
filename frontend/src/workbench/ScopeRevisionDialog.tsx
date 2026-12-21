import { useState } from 'react';
import {
  Button,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ReviewFrame } from './ReviewFrame';
import { StatusBadge } from '../components/ui';
import { ConsensusDiagram } from './ConsensusDiagram';
import { ConsensusEvidence, type Inspection } from './ConsensusEvidence';
import { ScopeGraph, ScopeCard, TrialEvidence } from './ScopeEvidence';
import { RequestedEdits, ScopeHistory, RevisionDraft } from './RevisionDraft';
import {
  canRequest,
  canReturn,
  requestChanges,
  returnCorrections,
  scopeStatus,
  signCorrection,
  type ScopeFile,
} from './scopeRevision';
import { useCopy } from './useCopy';

const titles = {
  study: 'srStudy',
  graph: 'cgGraph',
  card: 'edHeader',
  order: 'srOrder',
  sent: 'srSent',
  inbox: 'srInbox',
  draft: 'srDraft',
  returned: 'srReturned',
  log: 'rcEvents',
  baseline: 'srBaselineTitle',
  inspect: 'srBaselineTitle',
  signGraph: 'srCheckGraph',
  signCard: 'srCheckCard',
  done: 'srDone',
};
type Page = keyof typeof titles;

export function ScopeRevisionDialog({
  file,
  save,
  close,
  queue,
}: {
  file: ScopeFile;
  save: (next: ScopeFile) => void;
  close: () => void;
  queue: (lane: 'review' | 'contribute') => void;
}) {
  const { t } = useCopy();
  const { stage, submitted, request } = scopeStatus(file);
  const [path, setPath] = useState<Page[]>([
    (
      {
        assess: 'study',
        changes: 'inbox',
        submitted: 'graph',
        wording: 'card',
        approved: 'done',
      } as const
    )[stage],
  ]);
  const [detail, setDetail] = useState<Inspection>('trace');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState(true);
  const page = path[path.length - 1];
  const push = (p: Page) => {
    setPath([...path, p]);
    if (p === 'graph' || p === 'card') setPreview(true);
  };
  const back = () => setPath(path.slice(0, -1));
  const move = (next: ScopeFile, p: Page) => {
    save(next);
    setPath([p]);
    setReason('');
    setPreview(true);
  };
  const author = stage === 'changes' ? path[0] !== 'sent' : path[0] === 'returned';
  const reviewing = stage === 'submitted' || stage === 'wording';
  const proposal = stage === 'assess';
  const edit = stage === 'changes';
  const now = () => new Date().toISOString();
  const label = proposal
    ? 'srSuggested'
    : edit
      ? 'srInDraft'
      : stage === 'approved'
        ? 'srAccepted'
        : 'srSubmitted';
  const changes = () => push('order');
  const signing = page === 'signGraph' || page === 'signCard';
  const next = (): { key: string; run: () => void; disabled?: boolean } => {
    switch (page) {
      case 'study':
        return path.length > 1
          ? { key: 'back', run: back }
          : { key: 'srToGraph', run: () => push('graph') };
      case 'graph':
        if (proposal) return { key: 'srToCard', run: () => push('card') };
        if (edit && !file.draft.branch)
          return {
            key: 'srAdopt',
            run: () => {
              save({ ...file, draft: { ...file.draft, branch: file.incoming } });
              back();
            },
            disabled: !preview,
          };
        if (stage === 'submitted')
          return { key: 'srCheckGraph', run: () => push('signGraph'), disabled: !preview };
        return { key: 'back', run: back };
      case 'card':
        if (proposal) return { key: 'srPrepare', run: changes };
        if (stage === 'wording')
          return { key: 'srCheckCard', run: () => push('signCard'), disabled: !preview };
        return { key: 'back', run: back };
      case 'order':
        return {
          key: 'srSend',
          run: () => move(requestChanges(file, now()), 'sent'),
          disabled: !canRequest(file),
        };
      case 'sent':
        return { key: 'srAsAuthor', run: () => queue('contribute') };
      case 'inbox':
        return { key: 'srWork', run: () => push('draft') };
      case 'draft':
        return {
          key: 'srReturn',
          run: () => move(returnCorrections(file, now()), 'returned'),
          disabled: !canReturn(file),
        };
      case 'returned':
        return { key: 'srAsReviewer', run: () => queue('review') };
      case 'signGraph':
        return {
          key: 'srApproveGraph',
          run: () => move(signCorrection(file, 'approveGraph', reason, now()), 'card'),
          disabled: !reason.trim(),
        };
      case 'signCard':
        return {
          key: 'srApproveCard',
          run: () => move(signCorrection(file, 'approveCard', reason, now()), 'done'),
          disabled: !reason.trim(),
        };
      case 'done':
        return { key: 'deltaClose', run: close };
      default:
        return { key: 'back', run: back };
    }
  };
  const action = next();
  const source = () => push('study');
  const graph = () => push('graph');
  const card = () => push('card');
  return (
    <ReviewFrame
      page={page}
      title={titles[page]}
      close={close}
      action={action}
      author={author}
      back={path.length > 1 ? back : undefined}
      history={file.history.length && page !== 'log' ? () => push('log') : undefined}
      secondary={
        reviewing &&
        (page === 'graph' || page === 'card') && <Button onClick={changes}>{t('srPrepare')}</Button>
      }
    >
      {page === 'study' && <TrialEvidence trial={file.incoming} />}
      {(page === 'graph' || page === 'card') && (
        <>
          <ToggleButtonGroup
            fullWidth
            exclusive
            size="small"
            value={preview ? 'new' : 'current'}
            aria-label={t('srCompare')}
            onChange={(_, value) => {
              if (value) setPreview(value === 'new');
            }}
          >
            <ToggleButton value="current">{t('srCurrent')}</ToggleButton>
            <ToggleButton value="new">{t(label)}</ToggleButton>
          </ToggleButtonGroup>
          {page === 'graph' ? (
            <ScopeGraph
              file={file}
              label={label}
              branch={preview ? (edit || proposal ? file.incoming : submitted?.branch) : undefined}
              showSource={source}
              showCurrent={() => push('baseline')}
            />
          ) : (
            <ScopeCard
              file={file}
              label={label}
              note={preview ? (edit || proposal ? file.draft.note : submitted?.note) : undefined}
              showSource={source}
            />
          )}
          {reviewing && request && (
            <Stack gap={1}>
              <Typography fontWeight={700}>{t('srAsked')}</Typography>
              <Typography>{request[page]}</Typography>
            </Stack>
          )}
        </>
      )}
      {page === 'baseline' && (
        <ConsensusDiagram
          group={file.group}
          study={file.study}
          inspect={(part) => {
            setDetail(part);
            push('inspect');
          }}
        />
      )}
      {page === 'inspect' && (
        <ConsensusEvidence group={file.group} study={file.study} detail={detail} />
      )}
      {page === 'order' && (
        <>
          <Typography fontWeight={700} color="primary">
            {file.group.subject} · {file.incoming.source.citation}
          </Typography>
          <Typography>{t('srExplain')}</Typography>
          <RequestedEdits
            value={file.instructions}
            edit={(instructions) => save({ ...file, instructions })}
          />
          <Typography variant="body2" color="text.secondary">
            {t('srNoChange')}
          </Typography>
        </>
      )}
      {(page === 'sent' || page === 'inbox') && request && (
        <>
          <StatusBadge label={t('srRequested')} tone="warning" />
          <Typography fontWeight={700} fontSize={19}>
            {file.group.subject} · {file.incoming.source.citation}
          </Typography>
          <RequestedEdits value={request} />
          <Button variant="outlined" onClick={source}>
            {t('srSource')}
          </Button>
          <Typography color="text.secondary">{t('srNoChange')}</Typography>
        </>
      )}
      {page === 'draft' && (
        <>
          {submitted && <Typography>{t('srAgain')}</Typography>}
          <RevisionDraft file={file} save={save} openGraph={graph} openCard={card} />
        </>
      )}
      {page === 'returned' && <Typography>{t('srReviewAgain')}</Typography>}
      {signing && (
        <>
          <Typography>{t(page === 'signGraph' ? 'srConfirmGraph' : 'srConfirmCard')}</Typography>
          <TextField
            multiline
            minRows={3}
            required
            label={t('srReasonLabel')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Typography variant="body2">{t('srNoChange')}</Typography>
        </>
      )}
      {page === 'done' && (
        <>
          <StatusBadge tone="success" label={t('srAccepted')} />
          <Typography>{t('deltaNoRelease')}</Typography>
          <Button variant="outlined" onClick={graph}>
            {t('cgGraph')}
          </Button>
          <Button variant="outlined" onClick={card}>
            {t('edHeader')}
          </Button>
        </>
      )}
      {(page === 'log' || page === 'done') && <ScopeHistory file={file} />}
    </ReviewFrame>
  );
}
