import { useState } from 'react';
import {
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { StatusBadge } from '../components/ui';
import { DocumentLink } from './ClinicalBrief';
import { readingFile } from './publication';
import type { GraphFile } from './graphSubmission';
import { ReviewFrame } from './ReviewFrame';
import { ReappraisalEvidence, ReappraisalSources, ConsensusChange } from './ReappraisalEvidence';
import {
  canDecide,
  recordReappraisal,
  publishReappraisal,
  reappraisalStatus,
  type Reappraisal,
  type ReappraisalInput,
} from './reappraisal';
import { useCopy } from './useCopy';

type Action = ReappraisalInput['action'];
const titles = {
  study: 'raPaper',
  sources: 'raSources',
  graph: 'cgGraph',
  adjudicate: 'raScience',
  card: 'edHeader',
  decide: 'raDecision',
  handoff: 'raOpened',
  draft: 'raWriting',
  sent: 'raEvent_submit',
  sign: 'srCheckCard',
  done: 'raSummary',
  publication: 'pcPublishTitle',
  live: 'pcLive',
  history: 'rcEvents',
  held: 'raHeld',
};
type Page = keyof typeof titles;
const choices = {
  adjudicate: ['adopt', 'hold'],
  decide: ['revise', 'retain'],
  sign: ['approve', 'return'],
} as const;

function DecisionForm({
  page,
  input,
  change,
}: {
  page: keyof typeof choices;
  input: ReappraisalInput;
  change: (v: ReappraisalInput) => void;
}) {
  const { t } = useCopy();
  return (
    <Stack gap={1.6}>
      <Typography color="primary" fontWeight={700} variant="body2">
        {t('raCase')}
      </Typography>
      <Typography fontSize={18} fontWeight={700}>
        {t(
          page === 'adjudicate'
            ? 'raRevised'
            : page === 'decide'
              ? 'raDecisionQuestion'
              : 'raCheck',
        )}
      </Typography>
      <RadioGroup value={input.action} aria-label={t(titles[page])}>
        {choices[page].map((action) => (
          <FormControlLabel
            key={action}
            value={action}
            control={<Radio />}
            label={t('raChoice_' + action)}
            onChange={() => change({ action, reason: '' })}
            sx={{ m: 0, py: 0.6, minHeight: 48 }}
          />
        ))}
      </RadioGroup>
      {(choices[page] as readonly Action[]).includes(input.action) && (
        <>
          {input.action === 'adopt' && (
            <FormControlLabel
              sx={{ m: 0, alignItems: 'flex-start' }}
              label={t('raCaveat')}
              control={
                <Checkbox
                  checked={!!input.checked}
                  onChange={(_, checked) => change({ ...input, checked })}
                />
              }
            />
          )}
          <TextField
            required
            multiline
            minRows={3}
            label={t('srReasonLabel')}
            value={input.reason}
            onChange={(e) => change({ ...input, reason: e.target.value })}
          />
          <Typography variant="body2" color="text.secondary">
            {t(input.action === 'revise' ? 'raNext' : 'raLocal')}
          </Typography>
        </>
      )}
    </Stack>
  );
}

function DecisionLog({ file }: { file: Reappraisal }) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={1.5} divider={<Divider />}>
      {file.history
        .slice()
        .reverse()
        .map((entry, i) => (
          <Stack key={i} gap={0.6}>
            <Typography variant="body2" color="text.secondary">
              {t(entry.actor === 'review' ? 'deltaActor' : 'srAuthor')} ·{' '}
              {new Date(entry.at).toLocaleString(lang)}
            </Typography>
            <Typography fontWeight={700}>{t('raEvent_' + entry.action)}</Typography>
            {entry.reason && (
              <Typography sx={{ whiteSpace: 'pre-line' }}>{entry.reason}</Typography>
            )}
            {entry.wording && (
              <Typography sx={{ whiteSpace: 'pre-line' }}>{entry.wording}</Typography>
            )}
          </Stack>
        ))}
    </Stack>
  );
}

function RecommendationDiff({ file, openGraph }: { file: Reappraisal; openGraph: () => void }) {
  const { t } = useCopy();
  const { sent, adopted } = reappraisalStatus(file);
  return (
    <Stack gap={1.8}>
      <Typography variant="body2" color="primary" fontWeight={700}>
        {t('raCase')}
      </Typography>
      <Stack gap={0.7}>
        <Typography color="text.secondary" fontWeight={700} variant="body2">
          {t('raOriginal')}
        </Typography>
        <Typography fontSize={18} fontWeight={700} lineHeight={1.4}>
          {file.oldText}
        </Typography>
      </Stack>
      <Stack gap={0.8} sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.75 }}>
        <Typography color="primary" fontWeight={700} variant="body2">
          {t(sent ? 'raReturned' : 'raReplacement')}
        </Typography>
        <Typography fontSize={18} lineHeight={1.4} fontWeight={700} sx={{ whiteSpace: 'pre-line' }}>
          {sent?.wording ?? file.draft}
        </Typography>
      </Stack>
      <Stack gap={0.8}>
        <Typography fontWeight={700}>{t('raWhy')}</Typography>
        <Typography>{adopted?.reason}</Typography>
        <Button variant="outlined" onClick={openGraph}>
          {t('raReadGraph')}
        </Button>
      </Stack>
      <Divider />
      <Typography variant="body2" color="text.secondary">
        {t('raLocal')}
      </Typography>
    </Stack>
  );
}

export function RecommendationReview({
  file,
  save,
  close,
  queue,
  graphs,
  home,
}: {
  graphs: GraphFile[];
  home?: () => void;
  file: Reappraisal;
  save: (next: Reappraisal) => void;
  close: () => void;
  queue: (lane: 'review' | 'contribute') => void;
}) {
  const { t, lang } = useCopy();
  const { stage, adopted, instruction, last } = reappraisalStatus(file);
  const conflict = !!readingFile(graphs, file.study.q.key, lang);
  const [note, setNote] = useState(() => t('pcDefaultNote'));
  const [confirmed, confirm] = useState(false);
  const [path, setPath] = useState<Page[]>([
    (
      {
        assess: 'study',
        held: 'held',
        card: 'card',
        draft: 'draft',
        returned: 'card',
        approved: 'done',
        published: 'live',
        retained: 'done',
      } as const
    )[stage],
  ]);
  const [input, change] = useState<ReappraisalInput>({ action: 'submit', reason: '' });
  const [version, setVersion] = useState('2024');
  const page = path[path.length - 1];
  const push = (p: Page) => {
    setPath([...path, p]);
    if (p === 'adjudicate' || p === 'decide' || p === 'sign')
      change({ action: 'submit', reason: '' });
  };
  const back = () => setPath(path.slice(0, -1));
  const submit = (value: ReappraisalInput) => {
    const next = recordReappraisal(file, value, new Date().toISOString());
    save(next);
    setPath([
      (
        {
          adopt: 'card',
          hold: 'held',
          retain: 'done',
          revise: 'handoff',
          submit: 'sent',
          approve: 'done',
          return: 'handoff',
        } as const
      )[value.action],
    ]);
  };
  const action = () => {
    const goBack = { key: 'back', run: back };
    switch (page) {
      case 'study':
        return path.length > 1 ? goBack : { key: 'raInspectGraph', run: () => push('graph') };
      case 'graph':
        return adopted
          ? goBack
          : version === '2019'
            ? { key: 'raInspectGraph', run: () => setVersion('2024') }
            : { key: 'raAssess', run: () => push('adjudicate') };
      case 'adjudicate':
      case 'decide':
      case 'sign':
        return {
          key: input.action === 'submit' ? 'raPick' : 'raConfirm_' + input.action,
          disabled: input.action === 'submit' || !canDecide(file, input),
          run: () => submit(input),
        };
      case 'card':
        return stage === 'returned'
          ? { key: 'srCheckCard', run: () => push('sign') }
          : { key: 'raDecide', run: () => push('decide') };
      case 'handoff':
        return { key: 'srAsAuthor', run: () => queue('contribute') };
      case 'draft': {
        const send = { action: 'submit', reason: '' } as const;
        return { key: 'srReturn', disabled: !canDecide(file, send), run: () => submit(send) };
      }
      case 'sent':
        return { key: 'srAsReviewer', run: () => queue('review') };
      case 'held':
        return { key: 'raResume', run: () => setPath(['study']) };
      case 'done':
        return stage === 'approved' && !conflict
          ? {
              key: 'pcPrepare',
              run: () => {
                confirm(false);
                push('publication');
              },
            }
          : { key: 'deltaClose', run: close };
      case 'publication':
        return {
          key: 'pcPublish',
          disabled: conflict || !confirmed || !note.trim(),
          run: () => {
            save(publishReappraisal(file, lang, graphs, note, confirmed, new Date().toISOString()));
            setPath(['live']);
          },
        };
      case 'live':
        return home ? { key: 'pcToHome', run: home } : { key: 'deltaClose', run: close };
      default:
        return goBack;
    }
  };
  const graph = () => push('graph');
  const sources = () => push('sources');
  const author = path[0] === 'draft' || path[0] === 'sent';
  return (
    <ReviewFrame
      action={action()}
      page={page}
      title={titles[page]}
      close={close}
      author={author}
      history={file.history.length && page !== 'history' ? () => push('history') : undefined}
      back={path.length > 1 ? back : undefined}
    >
      {page === 'study' && <ReappraisalEvidence file={file} open={sources} />}
      {page === 'sources' && <ReappraisalSources file={file} />}
      {page === 'graph' && (
        <ConsensusChange
          file={file}
          adopted={!!adopted}
          inspect={sources}
          results={() => push('study')}
          version={version}
          setVersion={setVersion}
        />
      )}
      {page === 'card' && <RecommendationDiff file={file} openGraph={graph} />}
      {(page === 'adjudicate' || page === 'decide' || page === 'sign') && (
        <DecisionForm page={page} input={input} change={change} />
      )}
      {(page === 'handoff' || page === 'draft') && instruction && (
        <>
          {page === 'draft' && <StatusBadge tone="warning" label={t('raOpened')} />}
          <Typography color="primary" fontWeight={700} variant="body2">
            {t('raCase')}
          </Typography>
          <Stack gap={0.5}>
            <Typography fontWeight={700}>{t('raEvent_' + instruction.action)}</Typography>
            <Typography>{instruction.reason}</Typography>
          </Stack>
          <Typography color="text.secondary">
            {t('raOriginal')} · {file.oldText}
          </Typography>
          {page === 'draft' ? (
            <TextField
              multiline
              required
              label={t('raDraft')}
              value={file.draft}
              onChange={(e) => save({ ...file, draft: e.target.value })}
            />
          ) : (
            <Stack gap={0.75}>
              <Typography color="primary" fontWeight={700} variant="body2">
                {t('raReplacement')}
              </Typography>
              <Typography fontWeight={700}>{file.draft}</Typography>
            </Stack>
          )}
          <Button variant="outlined" onClick={graph}>
            {t('raReadGraph')}
          </Button>
          <Typography variant="body2">{t('raLocal')}</Typography>
        </>
      )}
      {page === 'sent' && (
        <>
          <Typography>{last.wording}</Typography>
          <Typography>{t('raLocal')}</Typography>
        </>
      )}
      {page === 'held' && (
        <>
          <Typography fontWeight={700}>{t('srReasonLabel')}</Typography>
          <Typography>{last.reason}</Typography>
          <Button variant="outlined" onClick={sources}>
            {t('raToSources')}
          </Button>
        </>
      )}
      {page === 'publication' && (
        <>
          <Typography color="primary" fontWeight={700} variant="body2">
            {t('raCase')}
          </Typography>
          <Stack gap={0.65}>
            <Typography variant="body2" color="text.secondary" fontWeight={700}>
              {t('pcSigned')}
            </Typography>
            <Typography fontSize={18} fontWeight={700} lineHeight={1.4}>
              {last.wording}
            </Typography>
          </Stack>
          <Divider />
          <TextField
            required
            multiline
            minRows={2}
            label={t('pcPublicNote')}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              confirm(false);
            }}
          />
          <Typography>{t('pcAudience')}</Typography>
          <FormControlLabel
            sx={{ m: 0, alignItems: 'flex-start' }}
            label={t('pcConfirm')}
            control={<Checkbox checked={confirmed} onChange={(_, checked) => confirm(checked)} />}
          />
          <Typography color="text.secondary" variant="body2">
            {t('pcLocalOnly')}
          </Typography>
        </>
      )}
      {page === 'live' && file.release && (
        <>
          <StatusBadge tone="success" label={t('pcEdition', { n: file.release.number })} />
          <Typography fontSize={18} fontWeight={700}>
            {file.release.wording}
          </Typography>
          <Typography fontWeight={700}>{t('pcPublicNote')}</Typography>
          <Typography>{file.release.note}</Typography>
          <Typography>{t(conflict ? 'pubConflict' : 'pcAudience')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('pcLocalOnly')}
          </Typography>
        </>
      )}
      {page === 'done' && (
        <>
          <StatusBadge tone="success" label={t('raEvent_' + last.action)} />
          <Typography>{last.wording}</Typography>
          <Typography variant="body2">
            {t(stage === 'approved' && conflict ? 'pubConflict' : 'raLocal')}
          </Typography>
          <Button variant="outlined" onClick={graph}>
            {t('raReadGraph')}
          </Button>
          <Divider />
          <Typography fontWeight={700}>{t('raLater')}</Typography>
          <Typography>{t('acuPosition')}</Typography>
          <DocumentLink {...file.guidance} />
        </>
      )}
      {page === 'history' && <DecisionLog file={file} />}
    </ReviewFrame>
  );
}
