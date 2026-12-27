import { Alert, Box, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import { publicationUrl } from './readingTrail';
import guidelines from './studyGuidelines.json';

type Localized = { fr: string; en: string };

export type StudyGuideline = {
  slug: string;
  source: string;
  edition: string;
  title: string;
  url: string;
  locator: string;
  scope: string;
  statement: Localized;
  limits: Localized;
  checked_on: string;
};

function Guideline({ item }: { item: StudyGuideline }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const url = publicationUrl(item.url);
  if (!url?.startsWith('https://') || !['direct', 'context'].includes(item.scope)) {
    return <Alert severity="warning">{t('studyGuidance.unavailable')}</Alert>;
  }
  const direct = item.scope === 'direct';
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
        {t(direct ? 'studyGuidance.direct' : 'studyGuidance.context')} · {item.source}
        <Typography component="span" variant="body2" color="text.secondary">
          {' '}
          · {item.edition}
        </Typography>
      </Box>
      <Stack gap={1.25} pb={1.5}>
        <Typography variant="body2" color="text.secondary">
          {t(direct ? 'studyGuidance.directScope' : 'studyGuidance.contextScope')}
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
        </Box>
        <Box>
          <Typography variant="body2">
            {t('studyGuidance.added', { date: guidelines.addedOn })}
          </Typography>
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
  entries = guidelines.entries,
}: {
  slug: string;
  compilation: string;
  entries?: StudyGuideline[];
}) {
  const { t } = useTranslation();
  if (guidelines.compilationSha256 !== compilation)
    return <Alert severity="warning">{t('studyGuidance.unavailable')}</Alert>;
  const items = entries.filter((item) => item.slug === slug);
  if (!items.length) return <Typography variant="body2">{t('studyGuidance.missing')}</Typography>;
  return (
    <Stack gap={1}>
      {items.map((item) => (
        <Guideline key={[item.slug, item.url, item.edition, item.locator].join('|')} item={item} />
      ))}
    </Stack>
  );
}
