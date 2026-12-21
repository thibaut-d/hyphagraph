import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogActions,
  IconButton,
  Stack,
  Typography,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import Close from '@mui/icons-material/CloseRounded';
import ArrowBack from '@mui/icons-material/ArrowBackRounded';
import ArrowForward from '@mui/icons-material/ArrowForwardRounded';
import Add from '@mui/icons-material/AddRounded';
import Article from '@mui/icons-material/ArticleOutlined';
import Tree from '@mui/icons-material/AccountTreeOutlined';
import { useCopy } from './useCopy';
import type { GraphDecision } from './graphSubmission';
import type { Source, Corpus } from './model';
import { ConsensusJourney } from './ConsensusJourney';
import {
  type ManualDraft,
  type ManualLink,
  type ManualPassage,
  beginLink,
  fixedEndpoints,
  hasParallel,
  isReviewPassage,
  canAssess,
  recordComparison,
  recordIssue,
  recordLink,
  usablePassage,
} from './manual';
import { PassageCard, PassageEditor } from './ManualPassage';
import { ManualGraph } from './ManualGraph';
import { OriginPicker } from './ManualNetwork';
import { ComparisonEditor } from './ManualReadings';
import { ContextEditor } from './ManualContext';
import { ManualMatches } from './ManualMatches';

function QuestionEditor({ draft, update }: DraftProps) {
  const { t } = useCopy();
  return (
    <Stack gap={2.75}>
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={6}
        required
        label={t('authorQuestionField')}
        value={draft.question}
        onChange={(event) => update({ ...draft, question: event.target.value })}
      />
      <Stack gap={2.25} sx={{ p: 2.25, borderRadius: 2, bgcolor: 'background.default' }}>
        <Stack direction="row" gap={1.5}>
          <Article color="primary" />
          <Box>
            <Typography fontWeight={700}>{t('authorStepSource')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('authorStepSourceText')}
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" gap={1.5}>
          <Tree color="primary" />
          <Box>
            <Typography fontWeight={700}>{t('authorStepLink')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('authorStepLinkText')}
            </Typography>
          </Box>
        </Stack>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t('authorLifetime')}
      </Typography>
    </Stack>
  );
}

type DraftProps = { draft: ManualDraft; update: (d: ManualDraft) => void };
function LinkEditor({ draft, update }: DraftProps) {
  const { t } = useCopy();
  const [extra, expand] = useState(!!draft.link.exception);
  const fixed = fixedEndpoints(draft);
  const choice = draft.link.alternative !== undefined;
  const parallel = hasParallel(draft);
  const finding = parallel || isReviewPassage(draft.passage);
  const field = (key: Exclude<keyof ManualLink, 'context'>, label: string, required = true) =>
    (key === 'subject' || key === 'object' || key === 'alternative') && fixed.has(key) ? (
      <Box sx={{ bgcolor: 'background.default', p: 1.5, borderRadius: 1.5 }}>
        <Typography variant="body2" color="text.secondary">
          {t('networkShared')} · {t(label)}
        </Typography>
        <Typography fontWeight={700}>{draft.link[key]}</Typography>
      </Box>
    ) : (
      <TextField
        fullWidth
        required={required}
        size="small"
        sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
        label={t(label)}
        value={draft.link[key]}
        multiline
        maxRows={5}
        onChange={(e) => update({ ...draft, link: { ...draft.link, [key]: e.target.value } })}
      />
    );
  const issue = recordIssue(draft);
  return (
    <Stack gap={2}>
      <PassageCard passage={draft.passage!} compact />
      <Typography variant="body2" color="text.secondary">
        {t(finding ? 'pairReadOwn' : 'authorWording')}
      </Typography>
      {parallel ? (
        <Box sx={{ bgcolor: 'background.default', p: 1.5, borderRadius: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            {t('pairAbout')}
          </Typography>
          <Typography fontWeight={700}>
            {draft.link.subject} → {draft.link.object}
          </Typography>
        </Box>
      ) : (
        field('subject', finding ? 'pairSubject' : 'authorSubject')
      )}
      {field('predicate', finding ? 'pairResult' : 'authorPredicate')}
      {!parallel &&
        field('object', choice ? 'networkOptionA' : finding ? 'pairOutcome' : 'authorObject')}
      {choice && (
        <>
          <Typography color="primary" textAlign="center" fontSize={14} fontWeight={700}>
            {t('networkOr').toUpperCase()}
          </Typography>
          {field('alternative', 'networkOptionB')}
        </>
      )}
      {!parallel && !fixed.has('alternative') && (
        <Button
          sx={{ alignSelf: 'start' }}
          startIcon={choice ? undefined : <Add />}
          onClick={() =>
            update({ ...draft, link: { ...draft.link, alternative: choice ? undefined : '' } })
          }
        >
          {t(choice ? 'networkRemove' : 'networkAlternative')}
        </Button>
      )}
      {field('condition', finding ? 'matchNote' : 'authorCondition', false)}
      {(!choice || draft.link.context) && <ContextEditor draft={draft} update={update} />}
      {extra ? (
        field('exception', 'authorException', false)
      ) : (
        <Button
          startIcon={<Add />}
          sx={{ alignSelf: 'start', minHeight: 44 }}
          onClick={() => expand(true)}
        >
          {t('authorAddException')}
        </Button>
      )}
      {issue && issue !== 'authorRequired' && (
        <Typography role="status" variant="body2" color="text.secondary">
          {t(issue)}
        </Typography>
      )}
      {draft.editing && fixed.size > 0 && (
        <Typography variant="body2" color="text.secondary">
          {t('networkFixed')}
        </Typography>
      )}
    </Stack>
  );
}

const stages = ['question', 'passage', 'relation'] as const;
const names = { question: 'authorQ', passage: 'authorS', relation: 'authorR' };
export function ManualWorkspace({
  versions,
  correction,
  submit,
  draft,
  update,
  sources,
  corpus,
  close,
}: DraftProps & {
  sources: Source[];
  corpus?: Corpus;
  close: () => void;
  versions?: () => void;
  correction?: Extract<GraphDecision, { kind: 'changes' }>;
  submit?: () => void;
}) {
  const { t } = useCopy();
  const small = useMediaQuery(useTheme().breakpoints.down('sm'));
  const { step, question } = draft;
  const graph = step === 'graph';
  const comparing = step === 'compare';
  const matches = step === 'matches';
  const browsing = graph || comparing || matches;
  const origin = step === 'origin';
  const canReturn = draft.revisions.length > 0;
  const stage = origin ? 0 : stages.findIndex((k) => k === step);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step, draft.overview]);
  const changePassage = (passage: ManualPassage) => {
    const personal = draft.passage?.origin === 'author' ? draft.passage : draft.personal;
    const restoring = passage.origin === 'author' && draft.passage?.origin === 'library';
    update({ ...draft, personal, passage: restoring && personal ? personal : passage });
  };
  const back = () => {
    if (comparing && draft.fromMatches)
      update({ ...draft, step: 'matches', fromMatches: undefined, assessment: undefined });
    else if (step === 'relation') update({ ...draft, step: 'passage' });
    else if (step === 'passage' && !canReturn) update({ ...draft, step: 'question' });
    else if (step === 'passage' && !draft.editing && !draft.parallelTo)
      update({ ...draft, step: 'origin' });
    else
      update({
        ...draft,
        step: 'graph',
        editing: undefined,
        parallelTo: undefined,
        originId: undefined,
        assessment: undefined,
      });
  };
  const next = () => {
    if (matches) back();
    else if (step === 'question') update({ ...draft, question: question.trim(), step: 'passage' });
    else if (step === 'passage') update({ ...draft, step: 'relation' });
    else if (step === 'relation') update(recordLink(draft, new Date().toISOString()));
    else if (comparing) update(recordComparison(draft, new Date().toISOString()));
    else if (origin) update(beginLink(draft));
    else update({ ...draft, step: 'origin' });
  };
  const allowed = comparing
    ? canAssess(draft)
    : step === 'question'
      ? !!question.trim()
      : step === 'passage'
        ? usablePassage(draft.passage)
        : origin || graph || matches || !recordIssue(draft);
  const action = matches
    ? 'matchListBack'
    : comparing
      ? 'pairSaveNote'
      : step === 'relation' && draft.parallelTo
        ? 'pairNewReading'
        : origin
          ? 'networkNew'
          : step === 'question'
            ? 'authorNextSource'
            : step === 'passage'
              ? 'authorNextLink'
              : graph
                ? 'authorAddLink'
                : draft.editing
                  ? 'authorSaveRevision'
                  : canReturn
                    ? 'authorAddTo'
                    : 'authorCreateGraph';
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={small}
      onClose={close}
      aria-labelledby="author-title"
      slotProps={{ backdrop: { sx: { bgcolor: 'background.default' } } }}
      sx={{
        '& .MuiDialog-paper': { borderRadius: small ? 0 : undefined, overflowWrap: 'anywhere' },
        '& .MuiButton-root': { minHeight: 44 },
      }}
    >
      {step === 'consensus' ? (
        <ConsensusJourney
          draft={draft}
          corpus={corpus}
          update={update}
          close={close}
          versions={versions}
        />
      ) : (
        <>
          <DialogTitle
            id="author-progress"
            component="div"
            sx={{ px: { xs: 2.5, sm: 3 }, pt: 1.5, pb: browsing ? 0 : 1 }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography
                fontWeight={700}
                fontSize={14}
                color={browsing ? 'warning.main' : 'primary.main'}
              >
                {t(browsing ? (draft.example ? 'cgExampleDraft' : 'authorDraft') : 'authorMode')}
              </Typography>
              <IconButton aria-label={t('close')} onClick={close} sx={{ width: 44, height: 44 }}>
                <Close />
              </IconButton>
            </Stack>
            {!browsing && (
              <Stack
                direction="row"
                gap={1}
                mt={1}
                component="ol"
                sx={{ listStyle: 'none', p: 0, mb: 0 }}
              >
                {stages.map((k, i) => (
                  <Box
                    key={k}
                    component="li"
                    flex={1}
                    aria-current={i === stage ? 'step' : undefined}
                  >
                    <Box
                      sx={{
                        height: 4,
                        borderRadius: 2,
                        bgcolor: i <= stage ? 'primary.main' : 'divider',
                        mb: 0.75,
                      }}
                    />
                    <Typography
                      fontSize={13}
                      fontWeight={700}
                      color={i === stage ? 'primary.main' : 'text.secondary'}
                    >
                      {i + 1} · {t(canReturn && k === 'question' ? 'networkStart' : names[k])}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </DialogTitle>
          <DialogContent
            key={step + (graph && draft.overview ? '-network' : '')}
            sx={{ px: { xs: 2.5, sm: 3 }, pb: 3 }}
          >
            <Typography
              ref={heading}
              id="author-title"
              tabIndex={-1}
              component="h2"
              fontWeight={700}
              fontSize={{ xs: step === 'question' ? 21 : 20, sm: 24 }}
              lineHeight={1.3}
              sx={{
                outline: 'none',
                mt: browsing ? 0.75 : 1.5,
                mb: graph ? 0.5 : browsing ? 1.5 : 2.75,
              }}
            >
              {step === 'question' ? t('authorAsk') : origin ? t('networkPick') : question}
            </Typography>
            {correction && draft.editing === correction.relation && (
              <Box sx={{ bgcolor: 'background.default', p: 1.75, mb: 2, borderRadius: 2 }}>
                <Typography color="warning.main" variant="body2" fontWeight={700}>
                  {t('handoffCorrection')} · M{correction.relation}
                </Typography>
                <Typography mt={0.5} fontSize={15}>
                  {correction.reason}
                </Typography>
              </Box>
            )}
            {matches ? (
              <ManualMatches draft={draft} update={update} />
            ) : comparing ? (
              <ComparisonEditor draft={draft} update={update} />
            ) : step === 'question' ? (
              <QuestionEditor draft={draft} update={update} />
            ) : origin ? (
              <OriginPicker draft={draft} update={update} />
            ) : step === 'passage' ? (
              <>
                {draft.originId && (
                  <Box sx={{ mb: 2.5, p: 1.5, bgcolor: 'background.default', borderRadius: 1.5 }}>
                    <Typography variant="body2" color="primary" fontWeight={700}>
                      {t(draft.parallelTo ? 'pairAbout' : 'networkFrom')}
                    </Typography>
                    <Typography fontWeight={700}>
                      {draft.link.subject}
                      {draft.parallelTo && ' → ' + draft.link.object}
                    </Typography>
                  </Box>
                )}
                <PassageEditor sources={sources} passage={draft.passage} change={changePassage} />
              </>
            ) : step === 'relation' ? (
              <LinkEditor draft={draft} update={update} />
            ) : (
              <ManualGraph draft={draft} update={update} />
            )}
          </DialogContent>
          <DialogActions
            sx={{
              px: { xs: 2, sm: 3 },
              py: 1.5,
              borderTop: 1,
              borderColor: 'divider',
              paddingBottom: 'max(12px,env(safe-area-inset-bottom))',
            }}
          >
            {!graph && !matches && step !== 'question' && (
              <IconButton aria-label={t('back')} onClick={back} sx={{ width: 46, height: 46 }}>
                <ArrowBack />
              </IconButton>
            )}
            {!graph && canReturn && step === 'relation' && (
              <Button
                onClick={() =>
                  update({
                    ...draft,
                    step: 'graph',
                    editing: undefined,
                    parallelTo: undefined,
                    originId: undefined,
                  })
                }
              >
                {t('authorCancel')}
              </Button>
            )}
            <Button
              fullWidth
              variant={graph && submit ? 'outlined' : 'contained'}
              sx={{ minHeight: 48, flex: 1, px: 1.5, lineHeight: 1.25 }}
              onClick={next}
              disabled={!allowed}
              startIcon={
                matches ? (
                  <ArrowBack />
                ) : graph ? (
                  <Add />
                ) : step === 'relation' ? (
                  <Tree />
                ) : undefined
              }
              endIcon={!origin && stage >= 0 && stage < 2 ? <ArrowForward /> : undefined}
            >
              {t(action)}
            </Button>
            {graph && submit && (
              <Button
                variant="contained"
                sx={{ minHeight: 48, flex: 1, px: 1, lineHeight: 1.25 }}
                onClick={submit}
              >
                {t(correction ? 'handoffResubmit' : 'handoffSubmit')}
              </Button>
            )}
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
