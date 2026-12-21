import { useState } from 'react';
import {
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
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import Back from '@mui/icons-material/ArrowBackRounded';
import Next from '@mui/icons-material/ArrowForwardRounded';
import History from '@mui/icons-material/HistoryRounded';
import { StatusBadge } from '../components/ui';
import { ConsensusDiagram } from './ConsensusDiagram';
import { ConsensusEvidence, type Inspection } from './ConsensusEvidence';
import {
  ArticlePanel,
  Citation,
  ContributionEvidence,
  ReviewEstimate,
} from './ContributionEvidence';
import { ReviewedWording } from './ReviewedWording';
import { useCopy } from './useCopy';
import { reportLabel } from './reportSets';
import { editionDate } from './cardVersions';
import {
  canRecordContribution,
  contributionStatus,
  incomingCoverage,
  inspectAddition,
  recordContribution,
  type ContributionFile,
  type ReviewInput,
} from './contributionReview';
import type { ReviewMap } from './model';

function Decisions({ file }: { file: ContributionFile }) {
  const { t, lang } = useCopy();
  const { coverage, step, deferred } = contributionStatus(file);
  return (
    <Stack gap={1.6}>
      <StatusBadge
        tone={step === 'approved' ? 'success' : 'warning'}
        label={t(deferred ? 'deltaHeld' : 'deltaStep_' + step)}
      />
      <Typography component="h3" variant="h6">
        {t('deltaJournal')}
      </Typography>
      {step === 'approved' && <Typography>{t('deltaNoRelease')}</Typography>}
      <Stack divider={<Divider />}>
        {file.journal
          .slice()
          .reverse()
          .map((entry, i) => {
            const paper =
              entry.action === 'inspect' && coverage.added.find((p) => p.key === entry.key);
            return (
              <Stack key={i} py={1.35} gap={0.6}>
                <Typography variant="body2" color="text.secondary">
                  {t('deltaActor')} · {new Date(entry.at).toLocaleString(lang)}
                </Typography>
                <Typography fontWeight={700}>
                  {t(
                    entry.action === 'defer'
                      ? 'deltaWait_' + entry.step
                      : 'deltaEvent_' + entry.action,
                  )}
                </Typography>
                <Typography>
                  {entry.action === 'inspect' ? paper && reportLabel(paper.report) : entry.reason}
                </Typography>
              </Stack>
            );
          })}
        <Stack py={1.4} gap={0.75}>
          <Typography variant="body2" color="text.secondary">
            {editionDate(file.at, lang)} · {file.snapshot}
          </Typography>
          <Typography fontWeight={700}>{t('deltaImport')}</Typography>
          <Citation text="Zheng & Zhou (2022) · Figure 3A" url={coverage.incoming.url} />
        </Stack>
      </Stack>
    </Stack>
  );
}

type Page = 'graph' | 'papers' | 'result' | 'card' | 'sign' | 'history';
type Editor = { file: ContributionFile; save: (file: ContributionFile) => void };
type Props = { close: () => void } & (
  | { editor: Editor; map?: never }
  | { editor?: never; map: ReviewMap }
);
const now = () => new Date().toISOString();
export function ReviewContribution(props: Props) {
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const { editor, close } = props;
  const file = editor?.file;
  const map = props.editor ? props.editor.file.study.map : props.map;
  const status = file && contributionStatus(file);
  const data = status?.coverage ?? incomingCoverage(map);
  const { step, pending, examined } = status ?? {};
  const initial: Page = !file
    ? 'papers'
    : step === 'approved'
      ? 'history'
      : step === 'card'
        ? 'card'
        : 'graph';
  const [page, show] = useState<Page>(initial);
  const [article, open] = useState<string>();
  const [branch, inspect] = useState<Inspection>();
  const [defer, hold] = useState(false);
  const [reason, write] = useState('');
  const [checked, confirm] = useState(false);
  const [origin, remember] = useState<Page>(initial);
  const extra = !!article || !!branch;
  const reviewing = step === 'graph';
  const signing = page === 'sign';
  const input: ReviewInput = {
    action: defer ? 'defer' : reviewing ? 'context' : 'approve',
    reason,
    checked,
  };
  function go(next: Page) {
    inspect(undefined);
    open(undefined);
    show(next);
  }
  function back() {
    if (extra) {
      go(page);
      return;
    }
    if (page === 'history' || signing) {
      go(origin);
      return;
    }
    if (page === 'result') {
      go('papers');
      return;
    }
    if (page === 'papers' && file) {
      go('graph');
      return;
    }
    if (page === 'graph' && !reviewing && file) {
      go('card');
      return;
    }
    close();
  }
  function form(wait: boolean) {
    remember(page);
    hold(wait);
    write('');
    confirm(false);
    go('sign');
  }
  function record() {
    if (!editor) throw new Error('Review requires an editorial file');
    editor.save(recordContribution(editor.file, input, now()));
    remember(reviewing ? 'graph' : 'card');
    go(input.action === 'context' ? 'card' : 'history');
  }
  const due = article && pending?.some((item) => item.key === article);
  const finished = step === 'approved';
  const history = () => {
    remember(page);
    show('history');
  };
  const title = extra
    ? article
      ? 'deltaPaper'
      : 'cgTrace'
    : signing
      ? defer
        ? 'deltaPause'
        : reviewing
          ? 'deltaGraphDecision'
          : 'deltaCardDecision'
      : 'deltaPage_' + page;
  const primary = () => {
    if (extra) {
      if (editor && article && due)
        return {
          label: 'deltaMark',
          run: () => {
            editor.save(inspectAddition(editor.file, article, now()));
            go(page);
          },
        };
      return {
        label: article ? (page === 'result' ? 'deltaBackResult' : 'ovBack') : 'cgReturn',
        run: back,
      };
    }
    if (signing && file)
      return {
        label: defer ? 'deltaPause' : reviewing ? 'deltaKeep' : 'deltaApprove',
        run: record,
        disabled: !canRecordContribution(file, input),
      };
    if (page === 'history')
      return {
        label: finished ? 'deltaSigned' : 'deltaResume',
        run: () =>
          go(finished ? 'card' : status?.deferred ? (reviewing ? 'graph' : 'card') : origin),
      };
    if (page === 'graph') return { label: 'deltaCompare', run: () => go('papers') };
    if (page === 'papers') return { label: 'deltaReadResult', run: () => go('result') };
    if (page === 'result') {
      if (!file) return { label: 'ovBack', run: back };
      if (!reviewing)
        return { label: finished ? 'deltaSigned' : 'deltaBackCard', run: () => go('card') };
      if (pending?.length)
        return {
          label: 'deltaNext',
          run: () => {
            go('papers');
            open(pending[0].key);
          },
        };
      return { label: 'deltaRule', run: () => form(false) };
    }
    return finished
      ? { label: 'deltaClose', run: close }
      : { label: 'deltaDecision', run: () => form(false) };
  };
  const action = primary();
  const mayBack = extra || page !== initial;
  return (
    <Dialog
      open
      fullWidth
      fullScreen={small}
      maxWidth="sm"
      onClose={close}
      aria-labelledby="delta-head"
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 44 },
        '& .MuiIconButton-root': { width: 44, height: 44 },
        '& summary': {
          cursor: 'pointer',
          color: 'primary.main',
          fontWeight: 700,
          fontSize: 15,
          py: 1.55,
          minHeight: 48,
        },
      }}
    >
      <DialogTitle component="div" sx={{ px: 2, py: 1.2 }}>
        <Stack direction="row" gap={0.7} alignItems="center">
          {mayBack && (
            <IconButton aria-label={t('back')} edge="start" onClick={back}>
              <Back />
            </IconButton>
          )}
          <Stack flex={1} gap={0.3}>
            <Typography variant="body2" fontWeight={700} color="primary">
              {t(file ? 'deltaSimulation' : 'ovContext')}
            </Typography>
            <Typography
              id="delta-head"
              component="h2"
              fontSize={19}
              fontWeight={700}
              lineHeight={1.25}
            >
              {t(title)}
            </Typography>
          </Stack>
          {file && !extra && !signing && page !== 'history' && (
            <IconButton aria-label={t('deltaJournal')} onClick={history}>
              <History />
            </IconButton>
          )}
          <IconButton edge="end" aria-label={t('close')} onClick={close}>
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers key={article ?? branch ?? page} sx={{ p: { xs: 2.1, sm: 3 } }}>
        {article ? (
          <ArticlePanel map={map} data={data} id={article} />
        ) : branch && file ? (
          <ConsensusEvidence group={file.group} study={file.study} detail={branch} />
        ) : page === 'graph' && file ? (
          <Stack gap={1.5}>
            <ConsensusDiagram
              group={file.group}
              study={file.study}
              inspect={inspect}
              candidate={
                <Button
                  onClick={() => go('papers')}
                  sx={{
                    border: 1.5,
                    borderStyle: 'dashed',
                    borderColor: 'primary.main',
                    px: 1.7,
                    py: 1.5,
                    textAlign: 'left',
                    justifyContent: 'space-between',
                    borderRadius: 2,
                  }}
                  endIcon={<Next />}
                >
                  <Stack component="span" gap={0.65}>
                    <Typography component="span" variant="body2" color="primary" fontWeight={700}>
                      {t(reviewing ? 'deltaImport' : 'deltaKept')}
                    </Typography>
                    <Typography
                      component="span"
                      fontWeight={700}
                      fontSize={17}
                      color="text.primary"
                    >
                      {t('deltaImpact', { old: data.repeated.length, added: data.added.length })}
                    </Typography>
                    <Typography component="span" variant="body2" color="text.secondary">
                      {t('deltaSeparate')}
                    </Typography>
                  </Stack>
                </Button>
              }
            />
          </Stack>
        ) : page === 'papers' ? (
          <ContributionEvidence data={data} map={map} open={open} examined={examined} />
        ) : page === 'result' ? (
          <Stack gap={1.5}>
            <ReviewEstimate data={data} map={map} open={open} />
            {reviewing && pending && pending.length > 0 && (
              <Typography color="text.secondary" role="status">
                {t('deltaPending', { n: pending.length })}
              </Typography>
            )}
          </Stack>
        ) : page === 'card' && file ? (
          <Stack gap={1.6}>
            <StatusBadge
              tone={finished ? 'success' : 'info'}
              label={t(finished ? 'deltaStep_approved' : 'deltaUnchanged')}
            />
            <ReviewedWording file={file} />
            <Button variant="outlined" onClick={() => go('graph')}>
              {t('deltaShowGraph')}
            </Button>
          </Stack>
        ) : page === 'history' && file ? (
          <Decisions file={file} />
        ) : signing && file ? (
          <Stack gap={2}>
            <Typography component="h3" variant="h6">
              {t(defer ? 'deltaPauseTitle' : reviewing ? 'deltaKeepTitle' : 'deltaValidateTitle')}
            </Typography>
            <Typography>
              {t(defer ? 'deltaPauseBody' : reviewing ? 'deltaKeepBody' : 'deltaValidateBody')}
            </Typography>
            {!defer && (
              <FormControlLabel
                control={<Checkbox checked={checked} onChange={(_, v) => confirm(v)} />}
                label={t(reviewing ? 'deltaConfirmGraph' : 'deltaConfirmCard')}
              />
            )}
            <TextField
              required
              multiline
              minRows={3}
              label={t('deltaReason')}
              value={reason}
              onChange={(event) => write(event.target.value)}
            />
            <Typography variant="body2" color="text.secondary">
              {t('deltaPrivate')}
            </Typography>
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 2, pt: 1.2, pb: 'calc(12px + env(safe-area-inset-bottom))' }}>
        <Stack width="100%" gap={0.4}>
          {file && !extra && !finished && !signing && page !== 'history' && (
            <Button onClick={() => form(true)}>{t('deltaPause')}</Button>
          )}
          <Button
            variant="contained"
            disabled={action.disabled}
            onClick={action.run}
            endIcon={<Next />}
          >
            {t(action.label)}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
