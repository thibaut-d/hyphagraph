import { Box, Link, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import type { PublishedCard } from '../../api/physicianExamples';
import en from './publishedCardHistory.en.json';
import fr from './publishedCardHistory.fr.json';

type Language = 'fr' | 'en';
const copy = { en, fr } satisfies Record<Language, typeof en>;
const external = { target: '_blank', rel: 'noopener noreferrer' };

export function PublicationEvidenceLink({
  evidence: { source, relation },
  children,
}: {
  evidence: PublishedCard['evidence'][number];
  children: ReactNode;
}) {
  return (
    <Link
      component={RouterLink}
      to={`/sources/${source}?relation=${relation}#relation-${relation}`}
    >
      {children}
    </Link>
  );
}

export function PublishedCardHistory({
  card,
  language,
}: {
  card: PublishedCard;
  language: Language;
}) {
  const text = copy[language];
  const dates = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'medium' });
  const previous = card.previous_publications;
  const events = [...(previous ?? []), card];
  return (
    <Box component="details">
      <Box
        component="summary"
        sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25, minHeight: 44 }}
      >
        {text.title}
      </Box>
      <Stack gap={1.25} typography="body2" pb={2}>
        <Typography variant="body2" color="text.secondary">
          {!previous ? text.unavailable : previous.length ? text.scope : text.only}
        </Typography>
        <Stack component="ol" gap={1.5} sx={{ my: 0, pl: 3 }}>
          {events.map(({ published_at }, index) => {
            const changes = previous?.[index - 1]?.changes_in_next;
            const current = index === events.length - 1;
            return (
              <li key={published_at + '-' + index}>
                <strong>{current ? text.current : text.earlier}</strong> ·{' '}
                <time dateTime={published_at}>{dates.format(new Date(published_at))}</time>
                {changes && (
                  <div>
                    {changes.length
                      ? text.changed + ' · ' + changes.map((field) => text.fields[field]).join(', ')
                      : text.unchanged}
                  </div>
                )}
                {current && <div>{text[card.origin]}</div>}
              </li>
            );
          })}
        </Stack>
        {card.citations?.length ? (
          <>
            <strong>{text.guidance}</strong>
            {card.citations.map((citation) => (
              <Link key={citation.relation} href={citation.url} {...external}>
                {citation.locator}
              </Link>
            ))}
          </>
        ) : (
          card.evidence.length > 0 && (
            <>
              <strong>{text.studies}</strong>
              {card.evidence.map((e, index) =>
                e.passage ? (
                  <Link key={e.revision} href={e.passage.url} {...external}>
                    {e.passage.locator} · {e.passage.doi}
                  </Link>
                ) : (
                  <PublicationEvidenceLink key={e.revision} evidence={e}>
                    {text.source} {index + 1}
                  </PublicationEvidenceLink>
                ),
              )}
            </>
          )
        )}
      </Stack>
    </Box>
  );
}
