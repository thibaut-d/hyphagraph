import { useState } from 'react';
import { ImpactDetails } from './EvidenceImpact';
import { FieldChanges } from './GraphField';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  researchReviews,
  reviewPath,
  type ReviewDetail,
  type CardRevision,
  type CitedCardText,
  type CardCommand,
  type EditorialAction,
} from '../../api/researchReviews';
import type { InferenceRead } from '../../types/inference';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { SectionCard } from '../ui';
import { FindingDirection, OriginalPassage } from './OriginalPassage';
import { formatClaimStatement } from '../../utils/claimPresentation';
import { ReadingState } from './ReadingState';
import { GraphPreparation } from './GraphPreparation';
import { CitationEditor, ReadingSources } from './SelectionReadings';
import { publicationPath } from './physicianLinks';
import type { CareEntry } from '../../api/physicianExamples';
import {
  directionSummary,
  firstUnseenDirection,
  resolveSelection,
  type SelectionGroup,
} from './workGraph';

interface Props {
  item: ReviewDetail;
  reading: InferenceRead;
  reload: () => Promise<void>;
}

const fields = [
  ['question', 240],
  ['scope', 500],
  ['wording', 1200],
  ['limits', 900],
] as const;
const key = 'practitionerCard.';

export function PractitionerCard({ item, reading, reload }: Props) {
  const { t } = useTranslation();
  const evidence = useAsyncResource({
    deps: [reading, item.version.pins, item.version.field_edits],
    load: () => resolveSelection(reading, item.version.pins, item.version.field_edits),
  });
  const [latest, ...older] = item.cards;
  const [editing, setEditing] = useState(!latest);
  const [aiRun, setAiRun] = useState(latest?.ai_run_id);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState<CitedCardText>({
    question: latest?.question ?? '',
    scope: latest?.scope ?? '',
    wording: latest?.wording ?? '',
    limits: latest?.limits ?? '',
    citations: latest?.citations,
  });
  const [action, setAction] = useState<EditorialAction | ''>('');
  const [human, setHuman] = useState(false);
  const [entry, setEntry] = useState<CareEntry | ''>(
    latest?.suggested_entry ?? item.publication?.entry ?? '',
  );
  const [publishing, setPublishing] = useState(false);
  const [reason, setReason] = useState('');
  async function send(command: CardCommand) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await researchReviews.card(item.id, command);
      await reload();
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  if (!evidence.data || evidence.loading) return <ReadingState request={evidence} />;
  const blocked =
    item.changed ||
    item.passage_hold ||
    evidence.data.stale.length > 0 ||
    !evidence.data.rows.length;
  const pending = !!latest?.submitted_at && !latest.decision;
  const canApprove = pending && latest.qualification_current === true;
  const canEdit = !item.received && !pending && !blocked;
  const writing = editing && canEdit;
  return (
    <>
      <Stack direction="row" flexWrap="wrap" alignItems="baseline" gap={1}>
        <Typography variant="body2" fontWeight={700}>
          {t(key + 'title')}
        </Typography>
        <Typography variant="body2">
          {t(key + 'graph', { number: item.version.number })}
          {latest && ' · ' + t(key + 'revision', { number: latest.number })}
        </Typography>
      </Stack>
      {item.version.changes?.length ? (
        <ImpactDetails
          snapshot={item.version}
          detail={item}
          refresh={reload}
          card={latest}
          received={item.received}
        />
      ) : blocked ? (
        <Alert severity="warning">{t(key + 'blocked')}</Alert>
      ) : (
        <Typography
          variant="body2"
          fontWeight={700}
          color={item.card_stage === 'revise' ? 'warning.main' : 'text.secondary'}
        >
          {item.publication?.number === latest?.number && item.publication
            ? t('publication.live', {
                number: item.publication.number,
                entry: t('care.' + item.publication.entry),
              })
            : t(key + 'status.' + (item.card_stage ?? 'private'))}
        </Typography>
      )}
      <FieldChanges edits={item.version.field_edits} accepted={!item.changed} />
      {item.correction && (
        <SectionCard>
          <Stack gap={1}>
            <Typography fontWeight={700}>{t('correction.accepted')}</Typography>
            {item.correction.items.map(({ relation, wording, passage }) => (
              <Box key={relation}>
                <Typography variant="body2" color="text.secondary">
                  DOI · {passage.doi} · {passage.locator}
                </Typography>
                <Typography sx={{ whiteSpace: 'pre-wrap' }}>{wording}</Typography>
              </Box>
            ))}
          </Stack>
        </SectionCard>
      )}
      {latest?.decision?.action === 'revise' && <Rationale card={latest} />}
      {latest?.decision?.action === 'approve' && !latest.qualification_current && (
        <Alert severity="warning">{t('qualification.historical')}</Alert>
      )}
      {writing ? (
        <SectionCard>
          <Stack gap={2}>
            <Typography component="h1" variant="h5">
              {t(key + (latest ? 'edit' : 'start'))}
            </Typography>
            <Typography variant="body2">{t(key + 'hint')}</Typography>
            <CitationEditor
              readings={item.version.readings}
              text={text}
              setText={setText}
              busy={busy}
            />
            {fields.map(([name, maxLength]) => (
              <Stack key={name} gap={2}>
                <TextField
                  multiline
                  required
                  minRows={name === 'wording' ? 3 : 1}
                  label={t(key + name)}
                  value={text[name]}
                  disabled={busy}
                  slotProps={{ htmlInput: { maxLength } }}
                  onChange={(event) => setText({ ...text, [name]: event.target.value })}
                />
                {name === 'question' && (
                  <GraphPreparation
                    version={item.version}
                    editorQuestion={text.question}
                    disabled={busy}
                    onApply={(card, run) => {
                      setText(card);
                      setAiRun(run);
                    }}
                  />
                )}
              </Stack>
            ))}
            <Button
              variant="contained"
              disabled={busy || fields.some(([name]) => !text[name].trim())}
              onClick={() =>
                send({
                  ...text,
                  action: 'save',
                  previous: latest?.id ?? null,
                  ...(aiRun && { ai_run_id: aiRun }),
                })
              }
            >
              {t(key + 'save')}
            </Button>
            {latest && (
              <Button disabled={busy} onClick={() => setEditing(false)}>
                {t('savedGraphs.cancel')}
              </Button>
            )}
          </Stack>
        </SectionCard>
      ) : (
        latest && (
          <SectionCard>
            <Wording card={latest} />
            <ReadingSources card={latest} item={item} />
          </SectionCard>
        )
      )}
      {latest?.decision?.action === 'approve' && !writing && <Rationale card={latest} />}
      {!item.received && latest && !writing && (
        <Stack gap={1.25}>
          {item.publication && (
            <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
              {!blocked && (
                <Link component={RouterLink} to={publicationPath(item.publication)}>
                  {t('publication.open', {
                    number: item.publication.number,
                    entry: t('care.' + item.publication.entry),
                  })}
                </Link>
              )}
              <Button
                disabled={busy}
                onClick={() => send({ action: 'withdraw', publication_id: item.publication!.id })}
              >
                {t('publication.withdraw', { number: item.publication.number })}
              </Button>
            </Stack>
          )}
          {!blocked &&
            latest.decision?.action !== 'revise' &&
            item.publication?.number !== latest.number &&
            (!item.publishable ? (
              <Typography variant="body2">{t('publication.held')}</Typography>
            ) : !publishing ? (
              <Button
                variant="contained"
                sx={{ alignSelf: 'start' }}
                disabled={busy}
                onClick={() => setPublishing(true)}
              >
                {t('publication.start')}
              </Button>
            ) : (
              <SectionCard title={t('publication.start')}>
                <Stack gap={1.5}>
                  <Typography variant="body2">{t('publication.explain')}</Typography>
                  {item.publication && (
                    <Typography variant="body2">
                      {t('publication.replace', { number: item.publication.number })}
                    </Typography>
                  )}
                  <TextField
                    select
                    label={t('publication.entry')}
                    value={entry}
                    disabled={busy}
                    onChange={(event) => setEntry(event.target.value as CareEntry)}
                  >
                    {(['diagnosis', 'treatment', 'referral', 'followup'] as const).map((value) => (
                      <MenuItem value={value} key={value}>
                        {t('care.' + value)}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Stack direction="row" gap={1} flexWrap="wrap">
                    <Button
                      disabled={!entry || busy}
                      variant="contained"
                      onClick={() =>
                        entry &&
                        send({
                          action: 'publish',
                          draft_id: latest.id,
                          entry,
                          replaces: item.publication?.id ?? null,
                        })
                      }
                    >
                      {t('publication.confirm', { number: latest.number })}
                    </Button>
                    <Button disabled={busy} onClick={() => setPublishing(false)}>
                      {t('savedGraphs.cancel')}
                    </Button>
                  </Stack>
                </Stack>
              </SectionCard>
            ))}
        </Stack>
      )}
      {canEdit && latest && !editing && (
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {!latest.submitted_at && (
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => send({ action: 'submit', draft_id: latest.id })}
            >
              {t(key + 'submit')}
            </Button>
          )}
          <Button
            variant="outlined"
            disabled={busy}
            onClick={() => {
              const { question, scope, wording, limits } = latest;
              setText({ question, scope, wording, limits, citations: latest.citations });
              setAiRun(latest.ai_run_id);
              setEditing(true);
            }}
          >
            {t(key + 'edit')}
          </Button>
        </Stack>
      )}
      {failed && (
        <Alert
          severity="error"
          ref={(node) => node?.scrollIntoView?.({ block: 'center' })}
          action={<Button onClick={reload}>{t('reviewGraph.refresh')}</Button>}
        >
          {t(key + 'error')}
        </Alert>
      )}
      <CardEvidence groups={evidence.data.groups} item={item} writing={writing} />
      {latest && !writing && <Attribution card={latest} />}
      {older.length > 0 && (
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 1 }}>
            {t(key + 'history')}
          </Box>
          <Stack divider={<Divider />} gap={2}>
            {older.map((card) => (
              <Stack key={card.id} gap={1}>
                <Typography fontWeight={700}>
                  {t(key + 'revision', { number: card.number })}
                </Typography>
                <Rationale card={card} />
                <Wording card={card} historical />
                <ReadingSources card={card} item={item} />
                <Attribution card={card} />
              </Stack>
            ))}
          </Stack>
        </Box>
      )}
      {item.received && pending && !blocked && (
        <SectionCard>
          <Stack gap={1.5}>
            <Typography component="h2" fontWeight={700} id="editorial-choice">
              {t(key + 'decision', { number: latest.number })}
            </Typography>
            {canApprove ? (
              <Typography variant="body2">{t('qualification.available')}</Typography>
            ) : (
              <Alert severity="info" sx={{ overflowWrap: 'anywhere' }}>
                {t('qualification.required')}
                <Typography variant="body2">
                  {t('qualification.topic')} · {item.version.entity_id}
                </Typography>
                <Typography variant="body2">
                  {t('qualification.draft')} · {latest.id}
                </Typography>
                <Button onClick={reload} disabled={busy}>
                  {t('reviewGraph.refresh')}
                </Button>
              </Alert>
            )}
            <RadioGroup
              aria-labelledby="editorial-choice"
              value={action}
              onChange={(event) => setAction(event.target.value as EditorialAction)}
            >
              <FormControlLabel
                disabled={busy}
                value="revise"
                control={<Radio />}
                label={t(key + 'revise')}
              />
              <FormControlLabel
                disabled={busy || !canApprove}
                value="approve"
                control={<Radio />}
                label={t(key + 'approve')}
              />
            </RadioGroup>
            {canApprove && action === 'approve' && (
              <FormControlLabel
                label={t('publication.confirmHuman', { number: latest.number })}
                control={
                  <Checkbox
                    disabled={busy}
                    checked={human}
                    onChange={(e) => setHuman(e.target.checked)}
                  />
                }
              />
            )}
            <Typography variant="body2">{t(key + 'warning')}</Typography>
            <TextField
              label={t('reviewGraph.reason')}
              disabled={busy}
              multiline
              minRows={2}
              value={reason}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              variant="contained"
              disabled={busy || !action || !reason.trim() || (action === 'approve' && !canApprove)}
              onClick={() =>
                action &&
                send({
                  action,
                  draft_id: latest.id,
                  reason: reason.trim(),
                  ...(action === 'approve' && human && { human_confirmed: true }),
                })
              }
            >
              {t(key + 'record')}
            </Button>
          </Stack>
        </SectionCard>
      )}
    </>
  );
}

function Wording({ card, historical = false }: { card: CardRevision; historical?: boolean }) {
  const { t } = useTranslation();
  return (
    <Stack gap={1.25} sx={{ whiteSpace: 'pre-wrap' }}>
      {card.ai_run_id && !(card.decision?.human_confirmed && card.qualification_current) && (
        <Alert severity="warning">{t('care.warning')}</Alert>
      )}
      <Typography
        component={historical ? 'h3' : 'h1'}
        variant="h5"
        sx={{ lineHeight: 1.28, textWrap: 'balance', fontSize: { xs: 21, sm: 24 } }}
      >
        {card.question}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {card.scope}
      </Typography>
      <Typography>{card.wording}</Typography>
      <Divider />
      <Typography variant="body2">
        <strong>{t(key + 'limits')}</strong> · {card.limits}
      </Typography>
    </Stack>
  );
}

function Attribution({ card }: { card: CardRevision }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Box component="details" sx={{ overflowWrap: 'anywhere' }}>
      <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 1 }}>
        {t('reviewGraph.trace')}
      </Box>
      <Typography variant="body2">
        {t('reviewGraph.author')} · {date.format(new Date(card.created_at))} ·{' '}
        {card.author_id ?? t('reviewGraph.removed')}
      </Typography>
      {card.ai_run_id && (
        <>
          <Typography variant="body2">
            {t('preparation.run')} · {card.ai_model && `${card.ai_model} · `}
            {card.ai_run_id}
          </Typography>
          {card.ai_changed_fields && (
            <Typography variant="body2">
              {card.ai_changed_fields.length
                ? t(key + 'changedFields') +
                  ' · ' +
                  card.ai_changed_fields.map((field) => t(key + field)).join(', ')
                : t(key + 'unchanged')}
            </Typography>
          )}
        </>
      )}
      {card.decision && (
        <Typography variant="body2">
          {t('reviewGraph.reviewer')} · {card.decision.actor_id ?? t('reviewGraph.removed')}
        </Typography>
      )}
      <Typography variant="body2">
        {t('reviewGraph.ready')} · {card.clearance_id}
      </Typography>
    </Box>
  );
}

function Rationale({ card }: { card: CardRevision }) {
  const { t, i18n } = useTranslation();
  const decision = card.decision;
  if (!decision) return <Typography variant="body2">{t(key + 'unshared')}</Typography>;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <Box sx={{ borderLeft: 2, borderColor: 'divider', pl: 1.5 }}>
      <Typography variant="caption">
        {t(key + 'past.' + decision.action)} · {date.format(new Date(decision.created_at))}
      </Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
        {decision.reason}
      </Typography>
    </Box>
  );
}

function CardEvidence({
  groups,
  item,
  writing,
}: {
  groups: SelectionGroup[];
  item: ReviewDetail;
  writing: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  return (
    <Stack gap={1}>
      <Typography component="h2" fontWeight={700}>
        {t(key + 'evidence')}
      </Typography>
      {groups.map(({ claim, rows, omitted }) => {
        const unseen = firstUnseenDirection(rows, omitted);
        const mixed = directionSummary(rows);
        return (
          <Stack key={claim.claim_id} gap={0.75}>
            <Typography variant="body2" fontWeight={700}>
              {formatClaimStatement(claim, t, i18n.language)}
            </Typography>
            {rows.map(({ source, relation }) => {
              const label =
                (source.source_authors?.[0] || source.source_title || t('research.unknown')) +
                ' ' +
                (source.source_year ?? '');
              return (
                <Stack
                  key={relation.id}
                  direction="row"
                  flexWrap="wrap"
                  alignItems="center"
                  gap={1}
                >
                  {writing ? (
                    <Typography variant="body2">{label}</Typography>
                  ) : (
                    <Link
                      component={RouterLink}
                      to={'/sources/' + source.source_id}
                      state={{
                        reading: {
                          query: params.toString(),
                          members: [...claim.participants, ...claim.comparators],
                          sourceId: source.source_id,
                          focusId: relation.id,
                        },
                      }}
                    >
                      {label}
                    </Link>
                  )}
                  <FindingDirection relation={relation} />
                  <OriginalPassage relation={relation} />
                </Stack>
              );
            })}
            {mixed && <Typography variant="body2">{t(mixed)}</Typography>}
            {omitted.length > 0 && (
              <Typography variant="body2" color="warning.main">
                {t('workGraph.omitted', { count: omitted.length })}
                {unseen && ' ' + t('workGraph.unseen.' + unseen.relation.direction)}
              </Typography>
            )}
          </Stack>
        );
      })}
      {!writing && (
        <Button component={RouterLink} to={reviewPath(item)} sx={{ alignSelf: 'start' }}>
          {t(key + 'graphLink')}
        </Button>
      )}
    </Stack>
  );
}
