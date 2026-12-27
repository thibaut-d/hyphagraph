import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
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
import { researchGraphs } from '../../api/researchGraphs';
import { findingRequests, type FindingRequest } from '../../api/findingRequests';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { FrozenEvidence, RecordedField } from './Contribute';
import { ResolvedSummary } from './WorkSummary';
import { RequestReview } from './RequestReview';
import { GraphPreparation } from './GraphPreparation';

export function Dossiers() {
  const { t } = useTranslation();
  const library = useAsyncResource({ deps: [], load: researchGraphs.all });
  return (
    <SectionCard title={t('journeys.dossiers')}>
      <ReadingState request={library} />
      <Stack divider={<Divider />}>
        {library.data?.map((item) => (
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
      <Button component={RouterLink} to="/">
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
      const [snapshot, reading] = await Promise.all([
        researchGraphs.read(id, version.number),
        getInferenceForEntity(version.entity_id),
      ]);
      if (snapshot.entity_id !== reading.entity_id || snapshot.graph_id !== id)
        throw new Error('Dossier mismatch');
      return { snapshot, reading };
    },
  });
  if (!request.data || request.loading) return <ReadingState request={request} />;
  const { snapshot, reading } = request.data;
  return (
    <>
      <Typography variant="h4" component="h1">
        {snapshot.name}
      </Typography>
      <Typography>
        {t('savedGraphs.version', { number: snapshot.number })} · {t('journeys.private')}
      </Typography>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <RequestReview
          version={{ id, name: snapshot.name, number: snapshot.number, latest: snapshot.number }}
        />
        <Button
          component={RouterLink}
          to={'/?topic=' + snapshot.entity_id + '&work=1&resume=' + id}
        >
          {t('journeys.edit')}
        </Button>
      </Stack>
      <SectionCard>
        <GraphPreparation version={snapshot} />
      </SectionCard>
      <Box id="selected-evidence" sx={{ scrollMarginTop: 10 }}>
        <ResolvedSummary reading={reading} pins={snapshot.pins} personalGraph={id} saved />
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
      <RequestDetail item={item} reload={list.reload} />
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

function RequestDetail({ item, reload }: { item: FindingRequest; reload: () => Promise<void> }) {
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
      <Alert severity="info">{t('journeys.frozen')}</Alert>
      <SectionCard>
        <Stack gap={1.5}>
          <Typography color="primary" fontWeight={700}>
            {t(item.received ? 'reviewGraph.received' : 'reviewGraph.sent')} ·{' '}
            {new Date(item.created_at).toLocaleString(i18n.language)}
          </Typography>
          <RecordedField evidence={item.evidence} />
          {item.proposal && (
            <Stack
              gap={0.25}
              sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 1.5, overflowWrap: 'anywhere' }}
            >
              <Typography variant="body2" fontWeight={700} color="primary">
                {t('journeys.suggestion')}
              </Typography>
              <Typography>{item.proposal}</Typography>
            </Stack>
          )}
          <Typography sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
            {item.reason}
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
      {item.response ? (
        <SectionCard title={t('journeys.answered')}>
          <Typography>{item.response}</Typography>
          {item.answered_at && (
            <Typography variant="body2">
              {new Date(item.answered_at).toLocaleString(i18n.language)}
            </Typography>
          )}
        </SectionCard>
      ) : item.received ? (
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
      )}
    </>
  );
}
