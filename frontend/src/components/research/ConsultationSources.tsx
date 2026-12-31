import { Favorite } from '../notebook/Favorite';
import { useId } from 'react';
import { Box, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { publicationUrl } from './readingTrail';
import registry from './consultationPdfChecks.json';
import { checkedPdfPassage } from './consultationPdfChecks';

export type ConsultationSource = {
  title: string;
  issuer: string;
  edition: number;
  url: string;
  locator: string;
  scope?: string;
  recorded: string;
  grade: string | null;
  basis: string;
  source_id: string;
  source_revision_id: string | null;
  relation_id: string;
  relation_revision_id: string;
  digest: string;
  span_sha256: string;
};

const copy = {
  fr: {
    title: 'Sources et passages',
    edition: 'Édition',
    scope: 'Portée',
    grade: 'Niveau indiqué',
    pdf: 'Ouvrir le PDF',
    original: 'Ouvrir le document',
    unavailable: 'Lien indisponible',
    history: 'Historique technique',
    source: 'Identifiant de la source',
    sourceRevision: 'Révision de la source',
    missing: 'Révision de la source non renseignée dans l’archive.',
    relation: 'Identifiant de la relation',
    revision: 'Révision de la relation',
    recorded: 'Relation enregistrée le',
    dateUnavailable: 'Date d’enregistrement indisponible',
    reference: 'Empreinte de la référence',
    passage: 'Empreinte du passage · SHA-256',
    found: 'Passages retrouvés dans le PDF',
    check: 'Vérification automatique du',
    checkedWith: 'avec',
    limit: 'La révision utilisée lors de l’extraction reste inconnue.',
    offsets:
      'Positions en caractères Unicode dans la page, à partir de 0, fin exclue. Les blancs en début et fin de page sont retirés, les autres regroupés en une espace.',
    pdfHash: 'Empreinte du PDF · SHA-256',
  },
  en: {
    title: 'Sources and passages',
    edition: 'Edition',
    scope: 'Scope (original French)',
    grade: 'Reported grade',
    pdf: 'Open PDF',
    original: 'Open document',
    unavailable: 'Link unavailable',
    history: 'Technical history',
    source: 'Source ID',
    sourceRevision: 'Source revision',
    missing: 'The archive does not specify the source revision.',
    relation: 'Relation ID',
    revision: 'Relation revision',
    recorded: 'Relation recorded on',
    dateUnavailable: 'Recording date unavailable',
    reference: 'Reference digest',
    passage: 'Passage digest · SHA-256',
    found: 'Passages found in the PDF',
    check: 'Automated check on',
    checkedWith: 'using',
    limit: 'The revision used for extraction remains unknown.',
    offsets:
      'Unicode character positions on the page, starting at 0, end excluded. Leading and trailing whitespace is removed and other whitespace runs are reduced to a single space.',
    pdfHash: 'PDF digest · SHA-256',
  },
};

type Props = { sources: ConsultationSource[]; lang: 'fr' | 'en' };

// Keep distinct editions and scopes separate, even when the issuer is identical.
function documents(sources: ConsultationSource[]) {
  const grouped = new Map<string, ConsultationSource[]>();
  for (const source of sources) {
    const key = JSON.stringify([
      source.source_id,
      source.source_revision_id,
      source.issuer,
      source.title,
      source.edition,
      source.scope,
    ]);
    const group = grouped.get(key);
    if (group) group.push(source);
    else grouped.set(key, [source]);
  }
  return Array.from(grouped.values());
}

function Passage({ source, lang }: { source: ConsultationSource; lang: Props['lang'] }) {
  const x = copy[lang];
  const url = publicationUrl(source.url);
  const page = url?.match(/#page=([1-9]\d*)$/)?.[1];
  const printed = source.locator.match(/^p\.\s*(\d+)$/i)?.[1];
  const locator = page && !printed ? 'p. ' + page + ' · ' + source.locator : source.locator;
  return (
    <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={1.5}>
      {url?.startsWith('https://') && (!printed || printed === page) ? (
        <Link
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 44, py: 0.75 }}
        >
          <Open sx={{ fontSize: 17 }} />
          <span>
            {page ? x.pdf : x.original} · <strong>{locator}</strong>
          </span>
        </Link>
      ) : (
        <Typography color="warning.main" variant="body2">
          {x.unavailable} · {source.locator}
        </Typography>
      )}
      {url?.startsWith('https://') && (!printed || printed === page) && (
        <Favorite
          compact
          kind="passage"
          id={source.relation_id}
          version={source.relation_revision_id}
          title={source.title + ' · ' + locator}
          original={url}
        />
      )}
      {source.grade && (
        <Typography variant="body2">
          {x.grade} · <strong>{source.grade}</strong>
        </Typography>
      )}
    </Stack>
  );
}

function DocumentCheck({ sources, lang }: Props) {
  const found = sources.flatMap((source) => checkedPdfPassage(source, registry) ?? []);
  if (!found.length) return null;
  const x = copy[lang];
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <Box>
      <Typography variant="subtitle2" component="h5">
        {x.found} · {registry.source.issuer} {registry.source.edition}
      </Typography>
      {x.check}{' '}
      <time dateTime={registry.checkedOn}>{date.format(new Date(registry.checkedOn))}</time>{' '}
      {x.checkedWith} {registry.reader}. {x.limit}
      <Box component="ul" sx={{ my: 0.75, pl: 2.5 }}>
        {found.map((entry) => (
          <li key={entry.relation_id}>
            {entry.locator} · p. {entry.page} · {entry.start}–{entry.end}
          </li>
        ))}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {x.offsets}
      </Typography>
      <dl>
        <dt>{x.pdfHash}</dt>
        <dd>
          <code>{registry.pdfSha256}</code>
        </dd>
      </dl>
    </Box>
  );
}

function Trace({ sources, lang }: Props) {
  const x = copy[lang];
  const [document] = sources;
  const date = new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeStyle: 'medium',
    timeZone: 'UTC',
  });
  return (
    <Box component="details">
      <Box
        component="summary"
        sx={{
          cursor: 'pointer',
          py: 1.25,
          minHeight: 44,
          typography: 'body2',
          color: 'text.secondary',
        }}
      >
        {x.history}
      </Box>
      <Stack
        gap={1}
        sx={{
          typography: 'body2',
          '& dl': { m: 0 },
          '& dd': { m: 0, mb: 0.75 },
          '& code': { fontSize: '0.8125rem' },
        }}
      >
        <dl>
          <dt>{x.source}</dt>
          <dd>
            <code>{document.source_id}</code>
          </dd>
          <dt>{x.sourceRevision}</dt>
          <dd>
            {document.source_revision_id ? <code>{document.source_revision_id}</code> : x.missing}
          </dd>
        </dl>
        {sources.map((item) => (
          <Box key={item.relation_id}>
            <Typography variant="subtitle2">{item.locator}</Typography>
            <dl>
              <dt>{x.recorded}</dt>
              <dd>
                {Number.isNaN(Date.parse(item.recorded)) ? (
                  x.dateUnavailable
                ) : (
                  <time dateTime={item.recorded}>{date.format(new Date(item.recorded))} UTC</time>
                )}
              </dd>
              <dt>{x.relation}</dt>
              <dd>
                <code>{item.relation_id}</code>
              </dd>
              <dt>{x.revision}</dt>
              <dd>
                <code>{item.relation_revision_id}</code>
              </dd>
              <dt>{x.reference}</dt>
              <dd>
                <code>{item.digest}</code>
              </dd>
              <dt>{x.passage}</dt>
              <dd>
                <code>{item.span_sha256}</code>
              </dd>
            </dl>
          </Box>
        ))}
        <DocumentCheck sources={sources} lang={lang} />
      </Stack>
    </Box>
  );
}

export function ConsultationSources({ sources, lang }: Props) {
  const heading = useId();
  const x = copy[lang];
  if (!sources.length) return null;
  return (
    <Stack
      component="section"
      aria-labelledby={heading}
      gap={1}
      sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
    >
      <Typography id={heading} component="h3" variant="subtitle1" fontWeight={700}>
        {x.title}
      </Typography>
      <Stack gap={1.5} divider={<Divider />}>
        {documents(sources).map((group) => {
          const [source] = group;
          return (
            <Stack key={source.relation_revision_id} gap={0.5} component="article">
              <Typography variant="body2" color="text.secondary">
                {source.issuer} · {x.edition} {source.edition}
              </Typography>
              <Typography variant="subtitle2" component="h4">
                {source.title}
              </Typography>
              {source.scope && (
                <Typography variant="body2">
                  <strong>{x.scope}</strong> · <span lang="fr">{source.scope}</span>
                </Typography>
              )}
              <Box>
                {group.map((item) => (
                  <Passage key={item.relation_id} source={item} lang={lang} />
                ))}
              </Box>
              <Trace sources={group} lang={lang} />
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}
