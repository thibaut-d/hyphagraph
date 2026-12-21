import { Button, Divider, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import { StatusBadge } from '../components/ui';
import { deareReview, simulatedDocument, fatigueTrial } from './acupunctureRetraction';
import { RevisedAnswer, TrialEvidence } from './RecoveryReview';
import { editionDate } from './cardVersions';
import { DocumentLink } from './ClinicalBrief';
import {
  readerStatus,
  publishedRevision,
  unreadRevisions,
  type AffectedCard,
  type DependencyProjection,
  type RetractionCase,
} from './dependencies';
import { useCopy } from './useCopy';

export function NoticeText({ state }: { state?: RetractionCase }) {
  const { t, lang } = useCopy();
  return (
    <Stack gap={1.4}>
      <StatusBadge tone="error" label={t('rtMockPublisher')} />
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t('rtPaper')}
      </Typography>
      <Typography>{t(state?.notice.reason ?? 'rtNoticeReason')}</Typography>
      <Typography color="text.secondary" variant="body2">
        {t('rtOnlyFake')}
      </Typography>
      {state && (
        <Typography fontWeight={700} variant="body2">
          {t('rtRecorded', { date: editionDate(state.notice.at, lang) })}
        </Typography>
      )}
    </Stack>
  );
}

function Excerpt({
  finding,
  document,
  passage,
  excluded,
}: {
  finding: string;
  document: string;
  passage: string;
  excluded: boolean;
}) {
  const { t } = useCopy();
  const simulated = document === simulatedDocument;
  if (document === fatigueTrial.document && passage === fatigueTrial.passage) {
    return <TrialEvidence retained />;
  }
  if (!simulated && document !== deareReview.id) throw new Error('Unrecognised evidence passage');
  return (
    <Stack gap={0.7}>
      <StatusBadge
        tone={excluded ? 'error' : 'info'}
        label={
          t(excluded ? 'rtRemoved' : 'rtIncluded') +
          ' · ' +
          (simulated ? passage : 'Deare et al. · 2013')
        }
      />
      <Typography variant="body2" color="text.secondary">
        {t(simulated ? 'rtFakeQuote' : 'rtRealQuote')}
      </Typography>
      <Typography
        component="blockquote"
        lang={simulated ? undefined : 'en'}
        sx={{
          pl: 1.5,
          borderLeft: '3px solid',
          borderColor: excluded ? 'error.main' : 'primary.main',
          fontSize: 15,
        }}
      >
        {simulated ? t('rtQuote_' + finding) : deareReview.excerpt + ')'}
      </Typography>
      {!simulated && <DocumentLink source={deareReview} />}
    </Stack>
  );
}

export function Trace({ projection, id }: { projection: DependencyProjection; id: string }) {
  const { t } = useCopy();
  const card = projection.cards.find((item) => item.id === id);
  const items = projection.findings.filter(
    (f) =>
      f.id === id ||
      f.documents.includes(id) ||
      card?.paths.some((path) => path.finding.id === f.id),
  );
  const isDocument = projection.findings.some((f) => f.documents.includes(id));
  return (
    <Stack gap={2} divider={<Divider />}>
      {items.map((f) => (
        <Stack key={f.id} gap={1.7}>
          <Stack gap={0.6}>
            <Typography color="primary" variant="body2" fontWeight={700}>
              {t('rt_' + f.id)} ·{' '}
              {t('rtLeft', { count: f.retained.length, total: f.documents.length })}
            </Typography>
            {(card
              ? [card]
              : projection.cards.filter(
                  (c) => !projection.cards.some((child) => child.inputs.includes(c.id)),
                )
            ).flatMap((c) =>
              c.paths
                .filter((p) => p.finding === f && (!card || p.via.length > 1))
                .map((p) => (
                  <Typography key={p.via.join('/')} fontWeight={700}>
                    {p.via.map((key) => t('rt_' + key)).join(' → ')}
                  </Typography>
                )),
            )}
          </Stack>
          {[...f.citations]
            .sort(
              (a, b) =>
                Number(f.retained.includes(b.document)) - Number(f.retained.includes(a.document)),
            )
            .filter((c) => !isDocument || c.document === id)
            .map((c) => (
              <Excerpt
                key={c.passage}
                {...c}
                finding={f.id}
                excluded={!f.retained.includes(c.document)}
              />
            ))}
        </Stack>
      ))}
    </Stack>
  );
}

const tones = {
  warning: 'warning',
  suspended: 'error',
  available: 'success',
  revised: 'success',
  pending: 'pending',
} as const;
function noticeKey(state: RetractionCase, card: string, part: 'Short' | 'Reason') {
  if (publishedRevision(state, card)) return 'rcShort_' + card;
  if (card === 'summary' && publishedRevision(state, 'fatigueCard')) {
    const dependency = state.choices.painCard === 'suspended' ? 'Pain' : 'Summary';
    return (part === 'Short' ? 'rcWait' : 'rcReason') + dependency;
  }
  return 'rt' + part + '_' + card;
}
export function CardStatus({ card, state }: { card: AffectedCard; state?: RetractionCase }) {
  const { t } = useCopy();
  const status = readerStatus(card, state);
  return <StatusBadge tone={tones[status]} label={t('rtStatus_' + status)} />;
}

export function ReadingList({
  projection,
  state,
  open,
}: {
  projection: DependencyProjection;
  state?: RetractionCase;
  open: (id: string) => void;
}) {
  const { t, lang } = useCopy();
  const updates = state?.recovery?.events.filter((e) => e.action === 'publish') ?? [];
  const unread = unreadRevisions(state);
  const latest = updates[updates.length - 1] ?? state?.signature;
  return (
    <Stack gap={2}>
      <Stack gap={0.8}>
        <Typography component="h3" variant="h5" fontWeight={700}>
          {t('rtReading')}
        </Typography>
        <Typography color="text.secondary">
          {t(
            updates.length
              ? 'rcPublic_' + updates.length
              : state?.signature
                ? 'rtSignedIntro'
                : state
                  ? 'rtPendingIntro'
                  : 'rtOriginalIntro',
          )}
        </Typography>
      </Stack>
      <Stack divider={<Divider />}>
        {projection.cards.map((card) => (
          <Button
            key={card.id}
            onClick={() => open(card.id)}
            sx={{ justifyContent: 'space-between', py: 2, px: 0.5, textAlign: 'left' }}
            endIcon={<Next />}
          >
            <Stack gap={0.7}>
              <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                <CardStatus card={card} state={state} />
                {unread.includes(card.id) && (
                  <Typography variant="caption" fontWeight={700} color="primary">
                    {t('rcUnread')}
                  </Typography>
                )}
              </Stack>
              <Typography fontWeight={700} color="text.primary" fontSize={18}>
                {t('rtName_' + card.id)}
              </Typography>
              {state && (
                <Typography variant="body2" color="text.secondary">
                  {t(noticeKey(state, card.id, 'Short'))}
                </Typography>
              )}
            </Stack>
          </Button>
        ))}
      </Stack>
      {latest && (
        <Typography variant="body2" color="text.secondary">
          {t('rtSigned', { date: editionDate(latest.at, lang) })}
        </Typography>
      )}
    </Stack>
  );
}

export function CardReading({ card, state }: { card: AffectedCard; state?: RetractionCase }) {
  const { t, lang } = useCopy();
  const status = readerStatus(card, state);
  const revision = state && publishedRevision(state, card.id);
  if (status === 'revised' && revision)
    return (
      <Stack gap={2}>
        <CardStatus card={card} state={state} />
        <RevisedAnswer id={card.id} />
        <Typography variant="body2" color="text.secondary">
          {t('rcPublication', { date: editionDate(revision.at, lang) })}
        </Typography>
      </Stack>
    );
  return (
    <Stack gap={2.25}>
      <CardStatus card={card} state={state} />
      <Typography component="h3" variant="h5" fontWeight={700}>
        {t('rtQuestion_' + card.id)}
      </Typography>
      <Typography fontWeight={700} fontSize={18} lineHeight={1.45}>
        {t(status === 'available' ? 'rtOriginal_' + card.id : 'rtAnswer_' + status)}
      </Typography>
      {state && (
        <Stack gap={1} sx={{ p: 2, bgcolor: 'background.default', borderRadius: 2 }}>
          <Typography
            color={status === 'suspended' ? 'error.main' : 'warning.main'}
            fontWeight={700}
          >
            {t('rtWhy')}
          </Typography>
          <Typography>{t(noticeKey(state, card.id, 'Reason'))}</Typography>
        </Stack>
      )}
      {status === 'warning' && (
        <Stack gap={0.75}>
          <Typography fontWeight={700}>{t('rtStillKnown')}</Typography>
          <Typography>{t('rtObservation')}</Typography>
          <DocumentLink source={deareReview} />
        </Stack>
      )}
      {state && (
        <Typography variant="body2" color="text.secondary">
          {t('rtLimit')}
        </Typography>
      )}
      {state?.signature && (
        <Typography variant="body2" color="text.secondary">
          {t('rtSigned', { date: editionDate(state.signature.at, lang) })}
        </Typography>
      )}
    </Stack>
  );
}
