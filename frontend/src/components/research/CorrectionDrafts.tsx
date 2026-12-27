import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Divider, ListItemButton, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { findingRequests, type FindingDraft } from '../../api/findingRequests';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { ErrorCode } from '../../utils/errorHandler';
import { SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { CorrectionForm, FrozenEvidence, RecordedField } from './Contribute';

export function CorrectionDrafts({ version }: { version?: string }) {
  const { t, i18n } = useTranslation();
  const list = useAsyncResource({ deps: [], load: findingRequests.drafts });
  if (list.loading || !list.data) return <ReadingState request={list} />;
  if (version) {
    const row = list.data.find((item) => item.id === version);
    return row ? (
      <EditDraft draft={row} />
    ) : (
      <Alert severity="warning">{t('draftCorrection.unavailable')}</Alert>
    );
  }
  if (!list.data.length) return null;
  return (
    <SectionCard title={t('draftCorrection.title')} subtitle={t('draftCorrection.onlyMe')}>
      <Stack divider={<Divider />}>
        {list.data.map((draft) => (
          <ListItemButton
            component={RouterLink}
            key={draft.id}
            sx={{ px: 0, py: 1.5 }}
            to={'/?prepare=&draft=' + draft.id}
          >
            <Stack gap={0.5} minWidth={0}>
              <Typography
                fontWeight={700}
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {draft.reason}
              </Typography>
              <Typography variant="body2">{draft.evidence.title}</Typography>
              <Typography variant="body2" color="primary">
                {t('draftCorrection.resume')} · {t('savedGraphs.version', { number: draft.number })}{' '}
                · {new Date(draft.created_at).toLocaleDateString(i18n.language)}
              </Typography>
            </Stack>
          </ListItemButton>
        ))}
      </Stack>
    </SectionCard>
  );
}

function EditDraft({ draft }: { draft: FindingDraft }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [failed, setFailed] = useState(false);
  const { entity_id, pin } = draft.evidence;
  const origin = useAsyncResource({
    enabled: !!draft.based_on_request_id,
    deps: [draft.based_on_request_id],
    load: async () => {
      const item = (await findingRequests.list()).find(
        (r) => r.id === draft.based_on_request_id && !r.received,
      );
      if (!item?.response) throw new Error('Prior request unavailable');
      return item;
    },
  });
  const check = useAsyncResource({
    deps: [draft.id],
    load: async () => {
      try {
        const now = await findingRequests.preview({ entity_id, pin });
        return now.fingerprint === draft.fingerprint;
      } catch (error) {
        if (
          error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === ErrorCode.VALIDATION_ERROR
        )
          return false;
        throw error;
      }
    },
  });
  async function archive() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await findingRequests.archive(draft.id);
      navigate('/?prepare=', { replace: true });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <SectionCard
      title={t('draftCorrection.saved', { number: draft.number })}
      subtitle={t('draftCorrection.onlyMe')}
    >
      <Stack gap={2}>
        <ReadingState request={origin} />
        {origin.data && (
          <Stack gap={0.75} sx={{ pl: 1.5, borderLeft: 3, borderColor: 'primary.main' }}>
            <Typography variant="body2" color="primary" fontWeight={700}>
              {t('correctionReply.feedback')}
            </Typography>
            <Typography sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {origin.data.response}
            </Typography>
            <Button
              component={RouterLink}
              sx={{ alignSelf: 'start' }}
              to={'/?prepare=&request=' + origin.data.id}
            >
              {t('correctionReply.exchange')}
            </Button>
          </Stack>
        )}
        <ReadingState request={check} />
        {check.data === true && (!draft.based_on_request_id || origin.data) ? (
          <CorrectionForm
            draft={draft}
            snapshot={draft}
            previous={origin.data ?? undefined}
            busy={busy}
            setBusy={setBusy}
          />
        ) : (
          <>
            {check.data === false && (
              <Alert severity="warning">{t('draftCorrection.changed')}</Alert>
            )}
            <RecordedField evidence={draft.evidence} />
            <DraftText draft={draft} />
            <FrozenEvidence evidence={draft.evidence} />
          </>
        )}
        <Divider />
        <Button
          component={RouterLink}
          to={
            '/?' +
            new URLSearchParams({ topic: entity_id, claim: pin.claim, relation: pin.relation })
          }
        >
          {t('journeys.current')}
        </Button>
        {draft.number > 1 && <PreviousVersions draft={draft} />}
        {failed && <Alert severity="error">{t('draftCorrection.failed')}</Alert>}
        {confirm ? (
          <Stack gap={1}>
            <Typography>{t('draftCorrection.confirm')}</Typography>
            <Button color="warning" disabled={busy} onClick={archive}>
              {t('draftCorrection.archive')}
            </Button>
            <Button disabled={busy} onClick={() => setConfirm(false)}>
              {t('savedGraphs.cancel')}
            </Button>
          </Stack>
        ) : (
          <Button disabled={busy} color="inherit" onClick={() => setConfirm(true)}>
            {t('draftCorrection.archive')}
          </Button>
        )}
      </Stack>
    </SectionCard>
  );
}

function DraftText({ draft }: { draft: FindingDraft }) {
  const { t } = useTranslation();
  return (
    <Stack gap={0.5} whiteSpace="pre-line">
      <Typography>{draft.reason}</Typography>
      {draft.proposal && (
        <Typography>
          {t('journeys.suggestion')} · {draft.proposal}
        </Typography>
      )}
    </Stack>
  );
}

function PreviousVersions({ draft }: { draft: FindingDraft }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const history = useAsyncResource({
    enabled: open,
    deps: [draft.draft_id],
    load: () => findingRequests.history(draft.draft_id),
  });
  return (
    <Box component="details" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <Box component="summary" sx={{ cursor: 'pointer', py: 1.5, color: 'primary.main' }}>
        {t('draftCorrection.history')}
      </Box>
      <ReadingState request={history} />
      {history.data
        ?.filter((item) => item.number < draft.number)
        .map((item) => (
          <Stack key={item.id} gap={1} mb={2}>
            <Typography fontWeight={700}>
              {t('savedGraphs.version', { number: item.number })} ·{' '}
              {new Date(item.created_at).toLocaleString(i18n.language)}
            </Typography>
            <RecordedField evidence={item.evidence} />
            <DraftText draft={item} />
          </Stack>
        ))}
    </Box>
  );
}
