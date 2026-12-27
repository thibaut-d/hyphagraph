import { Alert, Box, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import { publicationUrl } from './readingTrail';
import guidelines from './studyGuidelines.json';
import suite from './studyGuidelinesSuite.json';
import suite2 from './studyGuidelinesSuite2.json';
import suite3 from './studyGuidelinesSuite3.json';
import suite4 from './studyGuidelinesSuite4.json';
import suite5 from './studyGuidelinesSuite5.json';
import suite6 from './studyGuidelinesSuite6.json';
import suite7 from './studyGuidelinesSuite7.json';
import suite8 from './studyGuidelinesSuite8.json';
import suite9 from './studyGuidelinesSuite9.json';
import suite10 from './studyGuidelinesSuite10.json';
import suite11 from './studyGuidelinesSuite11.json';
import suite12 from './studyGuidelinesSuite12.json';
import suite13 from './studyGuidelinesSuite13.json';
import access from './guideAccess.json';
import bookshelf from './niceBookshelf.json';

type Localized = { fr: string; en: string };

export type StudyGuideline = {
  slug: string;
  source: string;
  edition: string;
  title: string;
  url: string;
  locator: string;
  scope: string;
  kind?: string;
  statement: Localized;
  limits: Localized;
  checked_on: string;
};

type Reference = Pick<
  (typeof access)[number],
  'slug' | 'edition' | 'original_url' | 'original_locator'
>;

function matchesReference(entry: Reference, item: StudyGuideline) {
  return (
    entry.slug === item.slug &&
    entry.edition === item.edition &&
    entry.original_url === item.url &&
    entry.original_locator === item.locator
  );
}

function AdditionalAccess({ item }: { item: StudyGuideline }) {
  const { t } = useTranslation();
  const record = access.find((entry) => matchesReference(entry, item));
  if (!record) return null;
  const pdf = publicationUrl(record.url);
  if (!pdf?.startsWith('https://') || !pdf.endsWith('#page=' + record.page))
    return <Alert severity="warning">{t('studyGuidance.unavailable')}</Alert>;
  const external = { target: '_blank', rel: 'noopener noreferrer' };
  return (
    <Stack sx={{ '& a': { py: 1.25, minHeight: 44, alignSelf: 'start' } }}>
      <Link {...external} href={pdf}>
        {t('studyGuidance.' + record.access)} · {record.host} ·{' '}
        {t('studyGuidance.page', { page: record.page })}
      </Link>
      <Typography variant="caption" color="text.secondary">
        {t('studyGuidance.pdfHint', { date: record.checked_on })}
      </Typography>
      {record.pmid && (
        <Link {...external} href={'https://pubmed.ncbi.nlm.nih.gov/' + record.pmid + '/'}>
          {t('studyGuidance.abstract')} · PMID {record.pmid}
        </Link>
      )}
    </Stack>
  );
}

function Guideline({ item, addedOn }: { item: StudyGuideline; addedOn: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const copy = bookshelf.find((entry) => matchesReference(entry, item));
  const url = publicationUrl(item.url);
  if (!url?.startsWith('https://') || !['direct', 'context'].includes(item.scope)) {
    return <Alert severity="warning">{t('studyGuidance.unavailable')}</Alert>;
  }
  const kind = item.kind ?? item.scope;
  if (!['direct', 'context', 'regulatory', 'information', 'assessment'].includes(kind))
    return <Alert severity="warning">{t('studyGuidance.unavailable')}</Alert>;
  return (
    <Box
      component="details"
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        px: 1.75,
        overflowWrap: 'anywhere',
        '&[open]': { borderColor: 'primary.main' },
      }}
    >
      <Box
        component="summary"
        sx={{
          color: 'primary.main',
          cursor: 'pointer',
          py: 1.5,
          fontWeight: 700,
          '&:focus-visible': { outlineOffset: 3 },
        }}
      >
        {t('studyGuidance.' + kind)} · {item.source}
        <Typography component="span" variant="body2" color="text.secondary">
          {' '}
          · {item.edition}
        </Typography>
      </Box>
      <Stack gap={1.25} pb={1.5}>
        <Typography variant="body2" color="text.secondary">
          {t('studyGuidance.' + kind + 'Scope')}
        </Typography>
        <Typography>{item.statement[lang]}</Typography>
        <Box>
          <Typography variant="subtitle2">{t('studyGuidance.limits')}</Typography>
          <Typography variant="body2">{item.limits[lang]}</Typography>
        </Box>
        <Box sx={{ borderLeft: 3, borderColor: 'divider', pl: 1.5 }}>
          <Typography variant="subtitle2">{item.title}</Typography>
          <Typography variant="body2">{item.locator}</Typography>
          <Link
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ display: 'inline-flex', gap: 0.75, alignItems: 'center', minHeight: 44 }}
          >
            {t('studyGuidance.open', { source: item.source })}
            <Open sx={{ fontSize: 17 }} />
          </Link>
          <Typography variant="body2" color="text.secondary">
            {t('studyGuidance.publisher')}
          </Typography>
          <AdditionalAccess item={item} />
          {copy && (
            <Stack>
              <Link
                href={`https://www.ncbi.nlm.nih.gov/sites/books/${copy.book}/#${copy.anchor}`}
                target="_blank"
                rel="noopener noreferrer"
                sx={{ py: 1.25, minHeight: 44, alignSelf: 'start' }}
              >
                NCBI Bookshelf · {copy.label}
              </Link>
              <Typography variant="caption" color="text.secondary">
                {copy.note[lang]} {copy.book}
                {copy.checked_on !== item.checked_on && (
                  <>
                    {' '}
                    · {t('studyGuidance.checked')} ·{' '}
                    <time dateTime={copy.checked_on}>{copy.checked_on}</time>
                  </>
                )}
              </Typography>
            </Stack>
          )}
        </Box>
        <Box>
          <Typography variant="body2">{t('studyGuidance.added', { date: addedOn })}</Typography>
          <Typography variant="caption" color="text.secondary">
            {t('studyGuidance.checked')} · <time dateTime={item.checked_on}>{item.checked_on}</time>
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
}

export function StudyGuidance({
  slug,
  compilation,
  entries,
}: {
  slug: string;
  compilation: string;
  entries?: StudyGuideline[];
}) {
  const { t } = useTranslation();
  const batch = [
    guidelines,
    suite,
    suite2,
    suite3,
    suite4,
    suite5,
    suite6,
    suite7,
    suite8,
    suite9,
    suite10,
    suite11,
    suite12,
    suite13,
  ].find((record) => record.compilationSha256 === compilation);
  if (!batch) return <Alert severity="warning">{t('studyGuidance.unavailable')}</Alert>;
  const items = (entries ?? batch.entries).filter((item) => item.slug === slug);
  if (!items.length) return <Typography variant="body2">{t('studyGuidance.missing')}</Typography>;
  return (
    <Stack gap={1}>
      {items.map((item) => (
        <Guideline
          key={[item.slug, item.url, item.edition, item.locator].join('|')}
          item={item}
          addedOn={batch.addedOn}
        />
      ))}
    </Stack>
  );
}
