import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { ErrorCode } from '../../utils/errorHandler';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Divider,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { getInferenceForEntity } from '../../api/inferences';
import { researchGraphs, type GraphVersion } from '../../api/researchGraphs';
import { ImpactDetails } from './EvidenceImpact';
import { FieldChanges } from './GraphField';
import { researchReviews, reviewPath } from '../../api/researchReviews';
import { findingRequests, type FindingRequest } from '../../api/findingRequests';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { ChangedFocus, FrozenEvidence, RecordedField } from './Contribute';
import { ResolvedSummary } from './WorkSummary';
import { RequestReview } from './RequestReview';
import { GraphPreparation } from './GraphPreparation';
import { AttachProposal, SelectionReadings } from './SelectionReadings';
import { discoveryPath } from './discovery';

export function Dossiers({ versions }: { versions: GraphVersion[] }) {
  const { t } = useTranslation();
  return (
    <SectionCard title={t('journeys.dossiers')}>
      <Stack divider={<Divider />}>
        {versions.map((item) => (
          <ListItemButton
            sx={{ px: 0, py: 1.5 }}
            key={item.graph_id}
            component={RouterLink}
            to={'/?prepare=' + item.graph_id}
          >
            <Stack>
              <Typography fontWeight={700}>{item.name}</Typography>
              <Typography variant="body2">
                {t('savedGraphs.version', { number: item.number })} ·{' '}
                {t('research.counts', { count: item.count })}
              </Typography>
            </Stack>
          </ListItemButton>
        ))}
      </Stack>
      <Button component={RouterLink} to={discoveryPath(false)}>
        {t('journeys.start')}
      </Button>
    </SectionCard>
  );
}

export function Dossier({ id }: { id: string }) {
  const { t } = useTranslation();
  const request = useAsyncResource({
    deps: [id],
    load: async () => {
      const [version] = await researchGraphs.history(id);
      const [snapshot, reading, reviews] = await Promise.all([
        researchGraphs.read(id, version.number),
        getInferenceForEntity(version.entity_id),
        version.based_on ? researchReviews.list() : Promise.resolve([]),
      ]);
      if (snapshot.entity_id !== reading.entity_id || snapshot.graph_id !== id)
        throw new Error('Dossier mismatch');
      const previous = reviews.find(
        (r) =>
          r.version.graph_id === id &&
          r.version.number === snapshot.based_on &&
          r.version.changes?.length,
      );
      const submitted = reviews.some(
        (r) => r.version.graph_id === id && r.version.number === snapshot.number,
      );
      return {
        snapshot,
        reading,
        previous: submitted || snapshot.changes?.length ? undefined : previous,
      };
    },
  });
  if (!request.data || request.loading) return <ReadingState request={request} />;
  const { snapshot, reading, previous } = request.data;
  return (
    <>
      <Typography variant="h4" component="h1">
        {snapshot.name}
      </Typography>
      <Typography>
        {t('savedGraphs.version', { number: snapshot.number })} · {t('journeys.private')}
      </Typography>
      {previous && !snapshot.field_edits?.length && (
        <Stack gap={0.75} sx={{ pl: 1.5, borderLeft: 3, borderColor: 'primary.main' }}>
          <Typography fontWeight={700}>{t('impact.reopened')}</Typography>
          <Typography variant="body2">{t('impact.next')}</Typography>
          <Button
            sx={{ alignSelf: 'start' }}
            component={RouterLink}
            to={reviewPath(previous) + (previous.has_card ? '&card=1' : '')}
          >
            {t(previous.has_card ? 'impact.priorCard' : 'impact.priorReview', {
              number: previous.version.number,
            })}
          </Button>
        </Stack>
      )}
      <ImpactDetails snapshot={snapshot} reload={request.reload} />
      <FieldChanges edits={snapshot.field_edits} />
      <SelectionReadings
        snapshot={snapshot}
        reload={snapshot.changes?.length ? undefined : request.reload}
      />
      <Stack direction="row" gap={1} flexWrap="wrap">
        {!snapshot.changes?.length && (
          <RequestReview
            version={{
              id,
              name: snapshot.name,
              number: snapshot.number,
              latest: snapshot.number,
              hasReadings: !!snapshot.readings?.length,
              hasEdits: !!snapshot.field_edits?.length,
            }}
          />
        )}
        <Button
          component={RouterLink}
          to={'/?topic=' + snapshot.entity_id + '&work=1&resume=' + id}
        >
          {t('journeys.edit')}
        </Button>
      </Stack>
      {!snapshot.changes?.length && (
        <SectionCard>
          <GraphPreparation version={snapshot} />
        </SectionCard>
      )}
      <Box id="selected-evidence" sx={{ scrollMarginTop: 10 }}>
        <ResolvedSummary
          reading={reading}
          pins={snapshot.pins}
          edits={snapshot.field_edits}
          personalGraph={id}
          saved
        />
      </Box>
    </>
  );
}

export function Requests({ preparing, id }: { preparing: boolean; id?: string }) {
  const { t, i18n } = useTranslation();
  const list = useAsyncResource({ deps: [], load: findingRequests.list });
  if (!list.data || list.loading) return <ReadingState request={list} />;
  const items = list.data.filter((i) => i.received !== preparing);
  if (id) {
    const item = items.find((r) => r.id === id);
    return item ? (
      <RequestDetail
        key={item.id}
        item={item}
        reload={list.reload}
        previous={items.find((other) => other.id === item.previous_request_id)}
      />
    ) : (
      <Alert severity="warning">{t('research.invalid')}</Alert>
    );
  }
  if (!items.length) return null;
  return (
    <SectionCard title={t('journeys.requests')}>
      <Stack divider={<Divider />}>
        {items.map((item) => (
          <ListItemButton
            sx={{ px: 0, py: 1.5 }}
            key={item.id}
            component={RouterLink}
            to={(preparing ? '/?prepare=' : '/?review=') + '&request=' + item.id}
          >
            <Stack gap={0.5}>
              <Typography fontWeight={700}>{item.reason}</Typography>
              <Typography variant="body2">{item.evidence.title}</Typography>
              <Typography color="primary" variant="body2">
                {t(
                  item.response
                    ? 'journeys.answered'
                    : preparing
                      ? 'reviewGraph.waiting'
                      : 'reviewGraph.pending',
                )}{' '}
                · {new Date(item.created_at).toLocaleDateString(i18n.language)}
              </Typography>
            </Stack>
          </ListItemButton>
        ))}
      </Stack>
    </SectionCard>
  );
}

function Revise({ item }: { item: FindingRequest }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const revision = item.evidence.pin.revision;
  const activity = useAsyncResource({
    deps: [revision],
    load: () => findingRequests.activity(revision),
  });
  async function revise() {
    setBusy(true);
    setFailure('');
    try {
      const draft = await findingRequests.revise(item.id);
      navigate('/?prepare=&draft=' + draft.id);
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
      setFailure(
        code === ErrorCode.VALIDATION_ERROR
          ? 'draftCorrection.changed'
          : code === ErrorCode.DATABASE_CONSTRAINT_VIOLATION
            ? 'draftCorrection.conflict'
            : 'draftCorrection.failed',
      );
      setBusy(false);
    }
  }
  if (!activity.data || activity.loading) return <ReadingState request={activity} />;
  const { draft_version, request_id } = activity.data;
  if (request_id && request_id !== item.id)
    return (
      <Button component={RouterLink} to={'/?prepare=&request=' + request_id}>
        {t('correctionReply.latest')}
      </Button>
    );
  if (draft_version)
    return (
      <Button component={RouterLink} to={'/?prepare=&draft=' + draft_version}>
        {t('draftCorrection.continue')}
      </Button>
    );
  return (
    <Stack gap={1} mt={1.5}>
      <Button variant="contained" disabled={busy} onClick={revise}>
        {t('correctionReply.revise')}
      </Button>
      <Typography variant="body2" color="text.secondary">
        {t('correctionReply.hint')}
      </Typography>
      {item.proposal && <AttachProposal item={item} disabled={busy} />}
      {failure && <Alert severity="error">{t(failure)}</Alert>}
    </Stack>
  );
}

function RequestDetail({
  item,
  previous,
  reload,
}: {
  item: FindingRequest;
  previous?: FindingRequest;
  reload: () => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await findingRequests.reply(item.id, value.trim());
      await reload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  const { entity_id, pin } = item.evidence;
  return (
    <>
      <Typography variant="h4" component="h1">
        {t('journeys.requests')}
      </Typography>
      {item.response && (
        <SectionCard title={t('journeys.answered')}>
          <Typography sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
            {item.response}
          </Typography>
          {item.answered_at && (
            <Typography variant="body2">
              {new Date(item.answered_at).toLocaleString(i18n.language)}
            </Typography>
          )}
          {!item.received && <Revise item={item} />}
        </SectionCard>
      )}
      <SectionCard>
        <Stack gap={1.5}>
          <Typography color="primary" fontWeight={700}>
            {t(item.received ? 'correctionReply.incoming' : 'correctionReply.outgoing')} ·{' '}
            {new Date(item.created_at).toLocaleString(i18n.language)}
          </Typography>
          {previous && (
            <ChangedFocus before={previous.evidence.focus} after={item.evidence.focus} />
          )}
          <RecordedField evidence={item.evidence} />
          {previous?.proposal && previous.proposal !== item.proposal && (
            <Stack sx={{ overflowWrap: 'anywhere' }}>
              <Typography variant="body2" color="text.secondary" fontWeight={700}>
                {t('correctionReply.before')}
              </Typography>
              <Typography>{previous.proposal}</Typography>
            </Stack>
          )}
          {(item.proposal || previous?.proposal) && (
            <Stack
              gap={0.25}
              sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5, overflowWrap: 'anywhere' }}
            >
              <Typography variant="body2" fontWeight={700} color="primary">
                {t(
                  previous && previous.proposal !== item.proposal
                    ? 'correctionReply.after'
                    : 'journeys.suggestion',
                )}
              </Typography>
              <Typography>{item.proposal ?? t('correctionReply.withdrawn')}</Typography>
            </Stack>
          )}
          {previous && previous.reason !== item.reason && (
            <Stack sx={{ overflowWrap: 'anywhere' }}>
              <Typography variant="body2" color="text.secondary" fontWeight={700}>
                {t('correctionReply.questionBefore')}
              </Typography>
              <Typography>{previous.reason}</Typography>
              <Typography variant="body2" mt={1} color="primary" fontWeight={700}>
                {t('correctionReply.questionAfter')}
              </Typography>
            </Stack>
          )}
          <Typography sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
            {item.reason}
          </Typography>
          {previous && (
            <Button
              component={RouterLink}
              to={(item.received ? '/?review=' : '/?prepare=') + '&request=' + previous.id}
            >
              {t('correctionReply.exchange')}
            </Button>
          )}
          <Typography variant="body2" color="text.secondary">
            {t('journeys.frozen')}
          </Typography>
          <Divider />
          <FrozenEvidence evidence={item.evidence} />
          <Button
            component={RouterLink}
            to={
              '/?' +
              new URLSearchParams({ topic: entity_id, claim: pin.claim, relation: pin.relation })
            }
          >
            {t('journeys.current')}
          </Button>
        </Stack>
      </SectionCard>
      {!item.response &&
        (item.received ? (
          <SectionCard>
            <Stack gap={2}>
              <TextField
                multiline
                minRows={2}
                label={t('journeys.reply')}
                disabled={busy}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 1500 } }}
              />
              {failed && <Alert severity="error">{t('reviewGraph.retry')}</Alert>}
              <Button variant="contained" disabled={busy || !value.trim()} onClick={send}>
                {t('journeys.respond')}
              </Button>
            </Stack>
          </SectionCard>
        ) : (
          <Typography>{t('reviewGraph.waiting')}</Typography>
        ))}
    </>
  );
}
