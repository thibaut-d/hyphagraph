import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Link,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import OpenInNew from '@mui/icons-material/OpenInNewRounded';
import {
  researchReviews,
  type FieldReview,
  type ReviewDetail,
  type CardAssessment,
  type ReviewAction,
} from '../../api/researchReviews';
import type { GraphFieldEdit } from '../../api/researchGraphs';
import { articleUrl } from './readingTrail';

const k = 'fieldCheck.';
type PriorCard = FieldReview['prior_cards'][number];

function PriorText({ card }: { card: PriorCard }) {
  const { t } = useTranslation();
  return (
    <Stack gap={1}>
      <Typography variant="body2" color="text.secondary">
        {t(k + 'version', { card: card.number, graph: card.graph_version })}
      </Typography>
      <Typography fontWeight={700}>{card.question}</Typography>
      <Typography variant="body2">{card.scope}</Typography>
      <Typography>{card.wording}</Typography>
      <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5 }}>
        <Typography variant="body2" fontWeight={700}>
          {t(k + 'limits')}
        </Typography>
        <Typography>{card.limits}</Typography>
      </Box>
    </Stack>
  );
}

export function CardOutcome({ context }: { context: FieldReview }) {
  const { t } = useTranslation();
  return (
    <>
      {context.prior_cards.map((card) => {
        const assessment = context.recorded?.assessments.find((a) => a.draft === card.id);
        if (!assessment) return null;
        return (
          <Stack gap={1} key={card.id}>
            <Divider />
            <Typography fontWeight={700}>
              {t(k + 'result.' + assessment.verdict, {
                card: card.number,
                graph: card.graph_version,
              })}
            </Typography>
            <Typography>{assessment.reason}</Typography>
            <Box component="details">
              <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 0.5 }}>
                {t(k + 'show')}
              </Box>
              <PriorText card={card} />
            </Box>
          </Stack>
        );
      })}
      <Typography color="text.secondary" variant="body2">
        {t(k + 'boundary')}
      </Typography>
    </>
  );
}

function Original({
  edit,
  fragments,
}: {
  edit: GraphFieldEdit;
  fragments: FieldReview['fragments'][string];
}) {
  const { t } = useTranslation();
  const ref = edit.evidence.transcription_ref;
  const href = ref?.pmcid
    ? articleUrl(ref.pmcid) + (edit.support.block ?? '')
    : edit.evidence.passage?.url;
  return (
    <Stack gap={1.5}>
      <Typography fontWeight={700}>{edit.evidence.title}</Typography>
      <Typography variant="body2">{edit.support.label}</Typography>
      {fragments.map((fragment) => (
        <Box key={fragment.row} sx={{ pl: 1.5, borderLeft: 3, borderColor: 'primary.main' }}>
          <Typography variant="body2" fontWeight={700}>
            {fragment.row}
          </Typography>
          <Typography component="q" lang="en">
            {fragment.excerpt}
          </Typography>
        </Box>
      ))}
      {href && (
        <Link href={href} target="_blank" rel="noopener noreferrer">
          {t(k + 'open')} <OpenInNew sx={{ fontSize: 17, verticalAlign: 'middle' }} />
        </Link>
      )}
      <Divider />
      <Typography variant="body2" color="text.secondary">
        {t('graphEdit.' + edit.field)} · {t('graphEdit.value')}
      </Typography>
      <Typography>{edit.value}</Typography>
    </Stack>
  );
}

export function CheckCorrection({
  item,
  context,
  reload,
}: {
  item: ReviewDetail;
  context: FieldReview;
  reload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [step, setStep] = useState(-1);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [action, setAction] = useState<ReviewAction | ''>('');
  const [reason, setReason] = useState('');
  const [answers, setAnswers] = useState<Record<string, Partial<CardAssessment>>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const edits = item.version.field_edits ?? [];
  const cards = context.prior_cards;
  const source = step === 0;
  const graph = step === 1;
  const final = step === 2 || (graph && (action === 'revise' || !cards.length));
  const confirmed = edits.every((edit) => checked[edit.evidence.pin.relation]);
  const complete = cards.every(
    (card) => answers[card.id]?.verdict && answers[card.id]?.reason?.trim(),
  );
  const canProceed = source
    ? confirmed
    : graph
      ? action && reason.trim() && (action === 'revise' || confirmed)
      : complete;
  const close = () => {
    if (!busy) setStep(-1);
  };
  async function submit() {
    if (!action || !canProceed || busy) return;
    if (!final) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      if (action === 'ready') {
        const ids = edits.map((edit) => edit.evidence.pin.relation);
        await researchReviews.decide(
          item.id,
          action,
          reason.trim(),
          item.correction?.parent_id,
          item.version.readings?.map((r) => r.evidence.pin.relation),
          ids,
          {
            token: context.token,
            checked_relations: ids,
            assessments: cards.map((card) => ({
              draft: card.id,
              verdict: answers[card.id].verdict!,
              reason: answers[card.id].reason!.trim(),
            })),
          },
        );
      } else await researchReviews.decide(item.id, action, reason.trim());
      await reload();
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  const title = source ? 'source' : graph ? 'graph' : 'card';
  return (
    <>
      <Button variant="contained" sx={{ alignSelf: 'start' }} onClick={() => setStep(0)}>
        {t(k + 'start')}
      </Button>
      <Dialog
        open={step >= 0}
        fullScreen={mobile}
        maxWidth="sm"
        fullWidth
        onClose={close}
        aria-labelledby="check-title"
      >
        <DialogTitle id="check-title">
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography variant="body2" color="primary.main" fontWeight={700}>
              {t(k + 'step', { n: step + 1, total: cards.length ? 3 : 2 })}
            </Typography>
            <Button size="small" disabled={busy} onClick={close}>
              {t(k + 'close')}
            </Button>
          </Stack>
          {t(k + title, { n: item.version.number })}
        </DialogTitle>
        <DialogContent dividers key={step} sx={{ overflowWrap: 'anywhere' }}>
          <Stack gap={1.5}>
            {source &&
              edits.map((edit) => {
                const id = edit.evidence.pin.relation;
                return (
                  <Stack gap={1.5} key={id}>
                    <Original edit={edit} fragments={context.fragments[id]} />
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={!!checked[id]}
                          onChange={(_, value) => setChecked({ ...checked, [id]: value })}
                        />
                      }
                      label={t(k + 'confirm')}
                    />
                  </Stack>
                );
              })}
            {source && (
              <Button
                sx={{ alignSelf: 'start' }}
                onClick={() => {
                  setAction('revise');
                  setStep(1);
                }}
              >
                {t(k + 'doubt')}
              </Button>
            )}
            {graph && (
              <>
                {edits.map((edit) => (
                  <Stack key={edit.evidence.pin.relation} gap={1}>
                    <Typography variant="body2" color="text.secondary">
                      {t('graphEdit.' + edit.field)} · {t('graphEdit.original')}
                    </Typography>
                    <Typography>{edit.original}</Typography>
                    <Typography fontWeight={700} color="primary.main">
                      {t('graphEdit.value')}
                    </Typography>
                    <Typography>{edit.value}</Typography>
                    {edit.evidence.context?.statistical_support && (
                      <Typography variant="body2">
                        {t('graphEdit.same')} · {edit.evidence.context.statistical_support}
                      </Typography>
                    )}
                  </Stack>
                ))}
                {item.version.readings?.map((r) => (
                  <Typography key={r.evidence.pin.relation}>{r.wording}</Typography>
                ))}
                {item.correction?.items.map((r) => (
                  <Typography key={r.relation}>{r.wording}</Typography>
                ))}
                <Divider />
                <RadioGroup
                  aria-label={t(k + 'graph', { n: item.version.number })}
                  value={action}
                  onChange={(e) => setAction(e.target.value as ReviewAction)}
                >
                  <FormControlLabel
                    disabled={busy || !confirmed}
                    value="ready"
                    control={<Radio />}
                    label={t(k + 'ready')}
                  />
                  <FormControlLabel
                    disabled={busy}
                    value="revise"
                    control={<Radio />}
                    label={t('reviewGraph.ask')}
                  />
                </RadioGroup>
                <TextField
                  multiline
                  minRows={2}
                  label={t(k + 'why')}
                  value={reason}
                  disabled={busy}
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                  onChange={(e) => setReason(e.target.value)}
                />
              </>
            )}
            {step === 2 &&
              cards.map((card) => {
                const answer = answers[card.id] ?? {};
                const update = (patch: Partial<CardAssessment>) =>
                  setAnswers({ ...answers, [card.id]: { ...answer, ...patch } });
                return (
                  <Stack key={card.id} gap={1.5}>
                    <PriorText card={card} />
                    <Divider />
                    <RadioGroup
                      aria-label={card.question}
                      value={answer.verdict ?? ''}
                      onChange={(e) =>
                        update({ verdict: e.target.value as CardAssessment['verdict'] })
                      }
                    >
                      {(['retain', 'revise', 'uncertain'] as const).map((value) => (
                        <FormControlLabel
                          key={value}
                          disabled={busy}
                          value={value}
                          control={<Radio />}
                          label={t(k + value)}
                        />
                      ))}
                    </RadioGroup>
                    <TextField
                      multiline
                      minRows={2}
                      label={t(k + 'whyCard')}
                      value={answer.reason ?? ''}
                      disabled={busy}
                      slotProps={{ htmlInput: { maxLength: 1200 } }}
                      onChange={(e) => update({ reason: e.target.value })}
                    />
                  </Stack>
                );
              })}
            {final && action === 'ready' && (
              <Typography variant="body2" color="text.secondary">
                {t(k + 'boundary')}
              </Typography>
            )}
            {failed && (
              <Alert
                severity="error"
                action={<Button onClick={reload}>{t('reviewGraph.refresh')}</Button>}
              >
                {t('reviewGraph.retry')}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, py: 1.5 }}>
          {!source && (
            <Button disabled={busy} onClick={() => setStep(step - 1)}>
              {t(k + 'back')}
            </Button>
          )}
          <Button
            variant="contained"
            disabled={busy || failed || !canProceed}
            onClick={() => (source ? setStep(1) : submit())}
          >
            {t(
              k +
                (source
                  ? 'toGraph'
                  : !final
                    ? 'toCard'
                    : action === 'revise'
                      ? 'sendBack'
                      : 'record'),
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
