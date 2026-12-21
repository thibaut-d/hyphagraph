import { Box, Button, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { StatusBadge } from '../components/ui';
import { acupunctureDependencies, fatigueTrial as trial } from './acupunctureRetraction';
import { editionDate } from './cardVersions';
import { recoveryQueue, type RetractionCase } from './dependencies';
import { useCopy } from './useCopy';

export function TrialEvidence({ retained = false }: { retained?: boolean }) {
  const { t, lang } = useCopy();
  const format = (value: number) => value.toLocaleString(lang);
  return (
    <Stack gap={1.2}>
      {retained ? (
        <StatusBadge tone="info" label={t('rtIncluded') + ' · ' + t('rcCitation')} />
      ) : (
        <Typography variant="body2" fontWeight={700} color="primary">
          {t('rcCitation')}
        </Typography>
      )}
      <Typography>{t('rcMeasure')}</Typography>
      <Stack
        divider={<Divider />}
        sx={{ borderRadius: 2, px: 1.75, bgcolor: 'background.default' }}
      >
        {trial.arms.map((arm) => (
          <Stack key={arm.label} direction="row" gap={1} alignItems="center" py={1.25}>
            <Stack flex={1} gap={0.15}>
              <Typography fontWeight={700}>{t(arm.label)}</Typography>
              <Typography color="text.secondary" variant="body2">
                {t('rcSample', { n: arm.n })}
              </Typography>
            </Stack>
            <Typography fontSize={19} fontWeight={700} sx={{ whiteSpace: 'nowrap' }}>
              {format(arm.change)} %
            </Typography>
          </Stack>
        ))}
      </Stack>
      <Typography color="text.secondary" variant="body2">
        {t('rcRelative', { p: format(trial.p) })}
      </Typography>
      {retained && <Typography variant="body2">{t('rcLimit')}</Typography>}
      <Stack
        direction="row"
        gap={2}
        flexWrap="wrap"
        sx={{
          '& a': {
            display: 'inline-flex',
            gap: 0.5,
            minHeight: 44,
            alignItems: 'center',
            fontWeight: 700,
          },
        }}
      >
        <Link
          href={trial.table}
          hrefLang="en"
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
        >
          {t('rcTable')} <Open fontSize="small" />
        </Link>
        <Link
          href={trial.url}
          hrefLang="en"
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
        >
          PubMed · {trial.report.pmid} <Open fontSize="small" />
        </Link>
      </Stack>
    </Stack>
  );
}

export function ReplacementSource() {
  const { t } = useCopy();
  return (
    <Stack gap={1.4}>
      <StatusBadge tone="info" label={t('rcFound')} />
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t('rcMatch')}
      </Typography>
      <Typography>{t('rcScope')}</Typography>
      <TrialEvidence />
      <Divider />
      <Typography variant="body2" fontWeight={700}>
        {t('rcLimit')}
      </Typography>
      <Typography color="text.secondary" variant="body2">
        {t('rcLinkHint')}
      </Typography>
    </Stack>
  );
}

export function RevisedAnswer({ id }: { id: string }) {
  const { t } = useCopy();
  return (
    <Stack gap={1.75}>
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t('rtQuestion_' + id)}
      </Typography>
      <Typography fontSize={18} fontWeight={700} lineHeight={1.45}>
        {t('rcAnswer_' + id)}
      </Typography>
      <Stack gap={0.75}>
        <Typography fontWeight={700}>{t('rcBasis')}</Typography>
        <Typography>{t('rcBasis_' + id)}</Typography>
      </Stack>
      <Stack sx={{ bgcolor: 'background.default', p: 2, borderRadius: 2 }} gap={0.65}>
        <Typography color="primary" fontWeight={700}>
          {t('rcChange')}
        </Typography>
        <Typography>{t('rcChange_' + id)}</Typography>
      </Stack>
    </Stack>
  );
}

export function RecoveryReview({
  state,
  id,
  inspect,
}: {
  state: RetractionCase;
  id: string;
  inspect: (id: string) => void;
}) {
  const { t } = useCopy();
  const item = recoveryQueue(acupunctureDependencies, state).find((c) => c.id === id);
  if (!item || item.step === 'published' || item.step === 'blocked')
    throw new Error('Review unavailable');
  const approved = item.step === 'publish';
  return (
    <Stack gap={1.9}>
      <StatusBadge
        tone={approved ? 'success' : 'pending'}
        label={t(approved ? 'rcApproved' : 'rcPreview')}
      />
      <RevisedAnswer id={id} />
      <Button variant="outlined" onClick={() => inspect(id)}>
        {t('rtTrace')}
      </Button>
      <Typography variant="body2" color="text.secondary">
        {t(approved ? 'rcPublishHint' : 'rcApproveHint')}
      </Typography>
    </Stack>
  );
}

export function RecoveryHistory({
  state,
  inspect,
}: {
  state: RetractionCase;
  inspect: (id: string) => void;
}) {
  const { t, lang } = useCopy();
  const recovery = state.recovery;
  if (!recovery) return null;
  const queue = recoveryQueue(acupunctureDependencies, state);
  return (
    <Stack gap={1.5}>
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t('rcHistory')}
      </Typography>
      <Typography color="text.secondary" variant="body2">
        {t('rcActor')}
      </Typography>
      <Stack divider={<Divider />}>
        {queue.map((item) => (
          <Stack key={item.id} py={1.4} gap={0.75}>
            <Typography fontWeight={700}>{t('rt_' + item.id)}</Typography>
            <StatusBadge
              tone={item.published ? 'success' : item.blocked ? 'error' : 'pending'}
              label={
                item.blocked
                  ? t('rcBlocked', { card: t('rt_' + item.blocked) })
                  : t('rcStep_' + item.step)
              }
            />
          </Stack>
        ))}
      </Stack>
      <Divider />
      <Typography fontWeight={700}>{t('rcEvents')}</Typography>
      <Stack gap={1}>
        <Typography variant="body2">
          {editionDate(recovery.linkedAt, lang)} · {t('rcLinked')}
        </Typography>
        {recovery.events.map((event) => (
          <Typography key={event.card + event.action} variant="body2">
            {editionDate(event.at, lang)} · {t('rt_' + event.card)} · {t('rcEvent_' + event.action)}
          </Typography>
        ))}
      </Stack>
      <Button variant="outlined" onClick={() => inspect(trial.document)}>
        {t('rcOpenTrial')}
      </Button>
      <Box
        component="details"
        sx={{ '& summary': { cursor: 'pointer', fontWeight: 700, py: 1.4, color: 'primary.main' } }}
      >
        <summary>{t('rcOldDecisions')}</summary>
        <Stack gap={1.2}>
          {state.signature && (
            <Typography variant="body2">
              {t('rtSigned', { date: editionDate(state.signature.at, lang) })}
            </Typography>
          )}
          {acupunctureDependencies.cards.map((c) => (
            <Typography key={c.id} variant="body2">
              {t('rt_' + c.id)} · {t('rtStatus_' + state.choices[c.id])}
            </Typography>
          ))}
          <Button onClick={() => inspect(state.notice.document)}>{t('rtViewNotice')}</Button>
        </Stack>
      </Box>
    </Stack>
  );
}
