import { useState } from 'react';
import { SelectionReadings } from './SelectionReadings';
import { ImpactDetails, ImpactQueue } from './EvidenceImpact';
import { researchGraphs } from '../../api/researchGraphs';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Divider,
  FormControlLabel,
  ListItemButton,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Back from '@mui/icons-material/ArrowBackRounded';
import { getInferenceForEntity } from '../../api/inferences';
import {
  researchReviews,
  reviewPath,
  type ReviewEntry,
  type ReviewDetail,
  type ReviewAction,
} from '../../api/researchReviews';
import { useAuthContext } from '../../auth/AuthContext';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ProtectedRoute } from '../ProtectedRoute';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { ResolvedSummary } from './WorkSummary';
import { PractitionerCard } from './PractitionerCard';
import { ReviewCorrection } from './ReviewCorrection';
import { ReusePanel } from './ReusePanel';
import { FieldChanges } from './GraphField';
import { CheckCorrection, CardOutcome } from './CheckCorrection';
import { Dossier, Dossiers, Requests } from './EditorialTasks';
import { CorrectionDrafts } from './CorrectionDrafts';
import { PublicationPreparation } from './PublicationPreparation';
import { GuidanceQueue } from './GuidancePublication';

export function Reviews({ id }: { id: string }) {
  const [params] = useSearchParams();
  const preparing = params.has('prepare') && !id;
  const graph = preparing ? params.get('prepare') : null;
  const request = params.get('request');
  const draft = preparing ? params.get('draft') : null;
  const detail = graph || request || draft;
  const { user } = useAuthContext();
  const { t } = useTranslation();
  return (
    <ProtectedRoute>
      <Stack
        key={user?.id}
        gap={id ? 1.25 : 2}
        sx={{ mx: 'auto', maxWidth: 880, overflowWrap: 'anywhere' }}
      >
        <Button
          component={RouterLink}
          startIcon={<Back />}
          sx={{ alignSelf: 'start' }}
          to={detail ? (preparing ? '/?prepare=' : '/?review=') : '/'}
        >
          {t(detail ? (preparing ? 'journeys.prepare' : 'journeys.review') : 'menu.home')}
        </Button>
        {user &&
          (id ? (
            <ReviewPage key={id} id={id} />
          ) : graph ? (
            <Dossier key={graph} id={graph} />
          ) : draft ? (
            <CorrectionDrafts key={draft} version={draft} />
          ) : request ? (
            <Requests key={request} id={request} preparing={preparing} />
          ) : (
            <Inbox key={String(preparing)} preparing={preparing} account={user.id} />
          ))}
      </Stack>
    </ProtectedRoute>
  );
}

function Stamp({ item }: { item: ReviewEntry }) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
    new Date(item.submitted_at),
  );
  return (
    <Stack gap={0.5}>
      <Typography variant="body2">
        {item.version.name} · {t('savedGraphs.version', { number: item.version.number })} · {date}
      </Typography>
      <Typography
        variant="body2"
        fontWeight={700}
        color={
          item.version.changes?.length || item.action === 'revise' ? 'warning.main' : 'primary.main'
        }
      >
        {item.version.changes?.length
          ? t('impact.archived')
          : item.card_stage
            ? t('practitionerCard.inbox.' + item.card_stage)
            : t('reviewGraph.' + (item.action ?? (item.received ? 'pending' : 'waiting')))}
      </Typography>
    </Stack>
  );
}

function Inbox({ account, preparing }: { account: string; preparing: boolean }) {
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const list = useAsyncResource({ deps: [account], load: researchReviews.list });
  const library = useAsyncResource({
    deps: [account],
    enabled: preparing,
    load: researchGraphs.all,
  });
  const items = list.data?.filter((item) => item.received !== preparing);
  return (
    <>
      <Typography variant="h4" component="h1">
        {t(preparing ? 'journeys.prepare' : 'journeys.review')}
      </Typography>
      <Typography color="text.secondary">
        {t(preparing ? 'journeys.prepareHint' : 'journeys.reviewHint')}
      </Typography>
      <Button
        component={RouterLink}
        sx={{ alignSelf: 'start' }}
        to={preparing ? '/?review=' : '/?prepare='}
      >
        {t(preparing ? 'journeys.review' : 'journeys.prepare')}
      </Button>
      <ReadingState request={list} />
      {preparing && <ReadingState request={library} />}
      {items && <ImpactQueue items={items} library={preparing ? (library.data ?? []) : []} />}
      {preparing ? (
        <>
          <CorrectionDrafts />
          <PublicationPreparation />
          {library.data && <Dossiers versions={library.data} />}
        </>
      ) : (
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 1 }}>
            {t('reviewGraph.myCode')}
          </Box>
          <Typography variant="body2">{t('reviewGraph.share')}</Typography>
          <TextField
            fullWidth
            size="small"
            sx={{ mt: 1.5 }}
            label={t('reviewGraph.reviewer')}
            value={account}
            onFocus={(e) => e.target.select()}
            slotProps={{ input: { readOnly: true } }}
          />
        </Box>
      )}
      {(!preparing || !params.has('publication')) && <GuidanceQueue preparing={preparing} />}
      <Requests preparing={preparing} />
      {items?.length === 0 && (
        <Typography variant="body2">
          {t(preparing ? 'journeys.noSent' : 'journeys.noReceived')}
        </Typography>
      )}
      {!!items?.length && (
        <SectionCard>
          <Typography component="h2" fontWeight={700}>
            {t(preparing ? 'reviewGraph.sent' : 'reviewGraph.received')}
          </Typography>
          <Stack divider={<Divider />}>
            {items.map((item) => (
              <ListItemButton
                component={RouterLink}
                to={
                  reviewPath(item) +
                  (item.reuse_pending ? '&reuse=1' : item.card_stage ? '&card=1' : '')
                }
                key={item.id}
                sx={{ px: 0, py: 1.5 }}
              >
                <Stack gap={0.75}>
                  <Typography fontWeight={700}>{item.question}</Typography>
                  <Stamp item={item} />
                  {!!item.reuse_pending && (
                    <Typography fontWeight={700} color="primary">
                      {t(item.received ? 'reuse.inspect' : 'reuse.status.return')} ·{' '}
                      {item.reuse_pending}
                    </Typography>
                  )}
                </Stack>
              </ListItemButton>
            ))}
          </Stack>
        </SectionCard>
      )}
    </>
  );
}

function ReviewPage({ id }: { id: string }) {
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const request = useAsyncResource({
    deps: [id],
    load: async () => {
      const item = await researchReviews.read(id);
      const reading = await getInferenceForEntity(item.version.entity_id);
      if (item.id !== id || reading.entity_id !== item.version.entity_id)
        throw new Error('Review mismatch');
      return { item, reading };
    },
  });
  if (!request.data || request.loading) return <ReadingState request={request} />;
  const { item, reading } = request.data;
  const { version, decision } = item;
  const checking =
    !!version.field_edits?.length &&
    item.received &&
    !decision &&
    !item.changed &&
    !item.passage_hold &&
    !!item.field_review;
  const eligible = !item.changed && item.action !== 'revise' && !version.field_edits?.length;
  if (eligible && params.has('reuse')) return <ReusePanel id={id} back={reviewPath(item)} />;
  const hasCard = item.cards.length > 0;
  const canOpen =
    decision?.action === 'ready' &&
    (hasCard || (!item.received && !item.changed && !item.passage_hold));
  if (canOpen && params.get('card') === '1') {
    return <PractitionerCard item={item} reading={reading} reload={request.reload} />;
  }
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <>
      <Typography component="h1" variant="h4" sx={{ fontSize: { xs: 21, sm: 28 } }}>
        {item.question}
      </Typography>
      <Stamp item={item} />
      <Button
        sx={{ alignSelf: 'start' }}
        component={RouterLink}
        to={item.received ? '/?review=' : '/?prepare='}
      >
        {t(item.received ? 'journeys.review' : 'journeys.prepare')}
      </Button>
      {version.changes?.length ? (
        <ImpactDetails
          snapshot={version}
          detail={item}
          refresh={request.reload}
          received={item.received}
          card={item.cards[0]}
          review={item}
        />
      ) : (
        item.changed && <Alert severity="warning">{t('reviewGraph.changed')}</Alert>
      )}
      {item.passage_hold && !decision && <Alert severity="warning">{t('passage.hold')}</Alert>}
      {checking && item.field_review && (
        <CheckCorrection item={item} context={item.field_review} reload={request.reload} />
      )}
      {decision && (
        <SectionCard>
          <Stack gap={1}>
            <Typography variant="body2" color="text.secondary">
              {t('reviewGraph.reason')} · {date.format(new Date(decision.created_at))}
            </Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{decision.reason}</Typography>
            {item.field_review?.recorded && <CardOutcome context={item.field_review} />}
            {decision.action === 'ready' && !item.field_review?.recorded && (
              <Typography variant="body2">{t('reviewGraph.limit')}</Typography>
            )}
          </Stack>
        </SectionCard>
      )}
      <FieldChanges
        edits={version.field_edits}
        accepted={item.action === 'ready' && !item.changed}
      />
      <SelectionReadings
        snapshot={version}
        received={item.received}
        accepted={item.action === 'ready' && !item.changed}
      />
      <ReviewCorrection item={item} reading={reading} reload={request.reload} />
      {eligible && (
        <Button
          sx={{ alignSelf: 'start' }}
          variant="outlined"
          component={RouterLink}
          to={reviewPath(item) + '&reuse=1'}
        >
          {t(item.received ? 'reuse.reviewEntry' : 'reuse.entry')}
        </Button>
      )}
      {canOpen && !version.changes?.length && (
        <Button
          variant="contained"
          component={RouterLink}
          to={reviewPath(item) + '&card=1'}
          sx={{ alignSelf: 'start' }}
        >
          {t(hasCard ? 'practitionerCard.open' : 'practitionerCard.start')}
        </Button>
      )}
      <Box component="details">
        <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 0.5 }}>
          {t('reviewGraph.trace')}
        </Box>
        <Typography variant="body2">
          {t('reviewGraph.author')} · {item.author_id}
        </Typography>
        <Typography variant="body2">
          {t('reviewGraph.reviewer')} · {item.reviewer_id ?? t('reviewGraph.removed')}
        </Typography>
        {version.pins.map((pin) => (
          <Typography key={pin.relation} variant="body2" sx={{ mt: 1 }}>
            {t('workGraph.revision')} · {pin.revision}
          </Typography>
        ))}
      </Box>
      {!item.received && (
        <Button
          component={RouterLink}
          variant="outlined"
          sx={{ alignSelf: 'start' }}
          to={'/?' + new URLSearchParams({ topic: version.entity_id, work: '1' })}
        >
          {t('reviewGraph.workspace')}
        </Button>
      )}
      <ResolvedSummary
        reading={reading}
        pins={version.pins}
        edits={version.field_edits}
        correction={item.changed ? null : item.correction}
      >
        {item.received && !decision && !item.changed && !checking && (
          <DecisionForm item={item} reload={request.reload} />
        )}
      </ResolvedSummary>
      {item.received && !decision && item.changed && (
        <DecisionForm item={item} reload={request.reload} />
      )}
    </>
  );
}

function DecisionForm({ item, reload }: { item: ReviewDetail; reload: () => Promise<void> }) {
  const { t } = useTranslation();
  const [action, setAction] = useState<ReviewAction | ''>('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function record() {
    if (!action || !reason.trim() || busy) return;
    setBusy(true);
    try {
      if (item.version.readings?.length && action === 'ready') {
        await researchReviews.decide(
          item.id,
          action,
          reason.trim(),
          item.correction?.parent_id,
          item.version.readings.map((r) => r.evidence.pin.relation),
        );
      } else if (item.correction && action === 'ready') {
        await researchReviews.decide(item.id, action, reason.trim(), item.correction.parent_id);
      } else {
        await researchReviews.decide(item.id, action, reason.trim());
      }
      await reload();
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <SectionCard>
      <Stack gap={1.5}>
        <Typography id="review-action" component="h2" fontWeight={700}>
          {t('reviewGraph.decision', { number: item.version.number })}
        </Typography>
        <RadioGroup
          aria-labelledby="review-action"
          value={action}
          onChange={(e) => setAction(e.target.value as ReviewAction)}
        >
          <FormControlLabel
            disabled={busy}
            value="revise"
            control={<Radio />}
            label={t('reviewGraph.ask')}
          />
          {!item.changed && !item.passage_hold && !item.version.field_edits?.length && (
            <FormControlLabel
              disabled={busy}
              value="ready"
              control={<Radio />}
              label={t(
                item.version.readings?.length
                  ? 'selectionReading.clear'
                  : item.correction
                    ? 'correction.accept'
                    : 'reviewGraph.allow',
              )}
            />
          )}
        </RadioGroup>
        {!item.passage_hold && !item.changed && (
          <Typography variant="body2">{t('reviewGraph.limit')}</Typography>
        )}
        <TextField
          label={t('reviewGraph.reason')}
          disabled={busy}
          multiline
          minRows={2}
          value={reason}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
          onChange={(e) => setReason(e.target.value)}
        />
        {failed && (
          <Alert
            severity="error"
            action={<Button onClick={reload}>{t('reviewGraph.refresh')}</Button>}
          >
            {t('reviewGraph.retry')}
          </Alert>
        )}
        <Button variant="contained" disabled={busy || !action || !reason.trim()} onClick={record}>
          {t('reviewGraph.record')}
        </Button>
      </Stack>
    </SectionCard>
  );
}
