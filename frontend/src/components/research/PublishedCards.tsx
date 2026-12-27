import { Alert, Box, Divider, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  listPublishedCards,
  type CareEntry,
  type PublishedCard,
} from '../../api/physicianExamples';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { DirectionBadge, SectionCard } from '../ui';
import { ReadingState } from './ReadingState';
import { publicationPath } from './physicianLinks';
import { CitationDetails } from './GraphPreparation';
import { PublicationEvidenceLink, PublishedCardHistory } from './PublishedCardHistory';

export function CardLinks({ cards }: { cards: PublishedCard[] }) {
  const { t } = useTranslation();
  if (!cards.length) return null;
  return (
    <SectionCard title={t('publication.list')}>
      <Stack divider={<Divider />}>
        {cards.map((card) => (
          <Stack key={card.id} sx={{ py: 1, overflowWrap: 'anywhere' }}>
            <Link component={RouterLink} to={publicationPath(card)}>
              {card.question}
            </Link>
            <Typography variant="caption" color="text.secondary">
              {t('care.' + card.entry)} · {t('practitionerCard.revision', { number: card.number })}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </SectionCard>
  );
}

export function PublishedCards({ entry, selected }: { entry: CareEntry; selected: string | null }) {
  const { t, i18n } = useTranslation();
  const request = useAsyncResource({
    deps: [entry, selected],
    load: () => listPublishedCards(entry),
  });
  if (!request.data || request.loading) return <ReadingState request={request} />;
  const cards = request.data.filter((card) => card.entry === entry);
  if (selected === null) return <CardLinks cards={cards} />;
  const card = cards.find((c) => c.id === selected);
  if (!card) return <Typography role="status">{t('publication.unavailable')}</Typography>;
  const language = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const date = (value: string) =>
    new Date(value).toLocaleDateString(language, { dateStyle: 'medium' });
  return (
    <Stack gap={1.5} sx={{ overflowWrap: 'anywhere', '& h2': { textWrap: 'balance' } }}>
      {card.origin === 'ai' && !card.validated_at && (
        <Alert severity="warning">{t('care.warning')}</Alert>
      )}
      <SectionCard title={card.question}>
        <Stack gap={1.5}>
          <Typography variant="body2" color="text.secondary">
            {card.scope}
          </Typography>
          {card.citations?.length ? (
            <>
              <Typography variant="caption">{t('hasPublish.selection')}</Typography>
              <CitationDetails citations={card.citations} />
            </>
          ) : (
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{card.wording}</Typography>
          )}
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            <strong>{t('practitionerCard.limits')}</strong> · {card.limits}
          </Typography>
          <Divider />
          <Typography variant="body2">
            {t('practitionerCard.revision', { number: card.number })} · {date(card.published_at)}
            {card.model && ' · ' + t('publication.model', { model: card.model })}
          </Typography>
          {card.validated_at && (
            <Typography variant="body2" fontWeight={700}>
              {t('publication.validated', { date: date(card.validated_at) })}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            {t('publication.scope')}
          </Typography>
          <PublishedCardHistory card={card} language={language} />
          {card.evidence.map((e) => (
            <Box component="details" key={e.revision}>
              <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', py: 1 }}>
                {t('care.source')} · {e.passage?.locator ?? t('publication.graphSource')}{' '}
                <DirectionBadge direction={e.direction} />
              </Box>
              <Stack gap={1}>
                {e.passage && (
                  <>
                    <Typography
                      component="blockquote"
                      sx={{ m: 0, bgcolor: 'action.hover', borderRadius: 2, p: 1.5 }}
                    >
                      {e.passage.excerpt}
                    </Typography>
                    {e.passage.assessment === 'scope' && (
                      <Typography variant="body2">{e.passage.note[language]}</Typography>
                    )}
                    <Link href={e.passage.url} target="_blank" rel="noopener noreferrer">
                      {t('passage.open')} · {e.passage.doi}
                    </Link>
                  </>
                )}
                <PublicationEvidenceLink evidence={e}>
                  {t('publication.inspect')}
                </PublicationEvidenceLink>
                <Typography variant="caption">
                  {t('preparation.source')} · {e.source_revision}
                  <br />
                  {t('preparation.relation')} · {e.revision}
                </Typography>
              </Stack>
            </Box>
          ))}
          {card.omitted > 0 && (
            <Typography variant="body2" color="warning.main">
              {t('workGraph.omitted', { count: card.omitted })}{' '}
              {card.omitted_directions
                .map((direction) =>
                  t(
                    direction === 'conflict' ? 'passage.conflict' : 'workGraph.unseen.' + direction,
                  ),
                )
                .join(' ')}
            </Typography>
          )}
          {card.topic && (
            <Link component={RouterLink} to={publicationPath(card) + '&topic=' + card.topic}>
              {t('practitionerCard.graphLink')}
            </Link>
          )}
        </Stack>
      </SectionCard>
    </Stack>
  );
}
