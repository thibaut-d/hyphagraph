import { Alert, Box, Button, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import Arrow from '@mui/icons-material/ArrowForwardRounded';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SectionCard } from '../ui';
import { ArticlePassage } from './ArticlePassage';
import { opposed } from './researchSelection';
import type { StudyReading } from './studyReading';
import selections from './studySelections.json';
import { StudyGuidance } from './StudyGuidance';

export function StudyPanel({
  selection,
  physician = false,
}: {
  selection: StudyReading;
  physician?: boolean;
}) {
  const { t, i18n } = useTranslation();
  if (!selection) return null;
  if (selection.stale) return <Alert severity="warning">{t('study.changed')}</Alert>;
  const { study, results, focus } = selection;
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const base = '/?topic=' + study.slug;
  const retracted = study.slug === 'chronic-low-back-pain';
  const corrected = study.slug === 'fibromyalgia';
  const flagged = corrected || study.slug === 'ankylosing-spondylitis';
  const limitation = (
    <Alert severity={retracted ? 'error' : 'warning'} role="note">
      {retracted && <Typography fontWeight={700}>{study.answer[lang]}</Typography>}
      {study.limits[lang]}
      {retracted && (
        <Link
          sx={{ display: 'block', mt: 1 }}
          href="https://pubmed.ncbi.nlm.nih.gov/38393296/"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('study.retraction')}
        </Link>
      )}
      {corrected && (
        <Link
          sx={{ display: 'block', mt: 1 }}
          href="https://pubmed.ncbi.nlm.nih.gov/42577540/"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('study.correction')}
        </Link>
      )}
    </Alert>
  );

  const references = (
    <Stack gap={1} key={study.slug}>
      <StudyGuidance slug={study.slug} compilation={selections.outputSha256} />
    </Stack>
  );
  if (focus >= 0 && !physician)
    return (
      <Stack gap={1}>
        {(flagged || retracted) && limitation}
        <Link component={RouterLink} to={base} sx={{ fontWeight: 600, py: 1 }}>
          {t('study.pair')} · {study.question[lang]}
        </Link>
        {references}
      </Stack>
    );

  return (
    <SectionCard title={study.question[lang]}>
      <Stack gap={1.75}>
        {!retracted && <Typography>{study.answer[lang]}</Typography>}
        {limitation}
        <Typography variant="body2" color="text.secondary">
          {t('study.scope')} · {selections.model} · {selections.date}
        </Typography>
        {references}
        <Typography component="h3" variant="subtitle1" fontWeight={700}>
          {t('studyGuidance.results')}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2,minmax(0,1fr))' },
            gap: 1.5,
          }}
        >
          {results.map(({ pin, row, location, claim }, index) => {
            const active = focus === index;
            return (
              <Stack
                key={pin.relation}
                spacing={1}
                sx={{
                  minWidth: 0,
                  bgcolor: 'action.hover',
                  borderRadius: 2,
                  p: 2,
                  border: 1,
                  borderColor: active ? 'primary.main' : 'divider',
                }}
              >
                <Typography component="h4" variant="subtitle1" fontWeight={700}>
                  {index + 1} · {pin.author} ({pin.year}) · {pin.timeframe[lang]}
                </Typography>
                <Typography variant="body2">
                  {t('study.comparator')} {pin.comparator[lang]}
                </Typography>
                <Typography fontWeight={600}>{pin.finding[lang]}</Typography>
                {!physician && (
                  <Typography variant="body2">
                    {t('study.heterogeneity')} I² = {pin.i2.toLocaleString(lang)} %
                  </Typography>
                )}
                {opposed(claim) && (
                  <Typography color="warning.main">{t('study.divergence')}</Typography>
                )}
                <Link href={location.url} target="_blank" rel="noopener noreferrer" sx={{ py: 1 }}>
                  {t('study.article')} · {pin.locator[lang]}{' '}
                  <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
                </Link>
                {!physician && <ArticlePassage article={location} relation={row} />}
                <Box sx={{ flex: 1 }} />
                <Button
                  component={RouterLink}
                  to={base + '&claim=' + pin.claim + '&relation=' + pin.relation}
                  variant={active ? 'contained' : 'outlined'}
                  endIcon={<Arrow />}
                  sx={{ minHeight: 44 }}
                >
                  {t(physician ? 'study.research' : 'study.detail', { number: index + 1 })}
                </Button>
              </Stack>
            );
          })}
        </Box>
        <Divider />
        <Box component="details">
          <Box
            component="summary"
            sx={{ cursor: 'pointer', color: 'primary.main', py: 1, fontWeight: 600 }}
          >
            {t('study.trace')}
          </Box>
          <Typography variant="body2">{t('study.method')}</Typography>
          {results.map(({ pin, row }) => (
            <Box key={pin.relation} sx={{ my: 1 }}>
              <Typography variant="body2" fontWeight={700}>
                {pin.author} · PMID {pin.pmid}
              </Typography>
              <Typography variant="body2">{row.created_with_llm}</Typography>
              <Typography variant="body2">
                {t('study.sourceVersion')} · {pin.sourceRevision}
              </Typography>
              <Typography variant="body2">
                {t('study.resultVersion')} · {pin.revision}
              </Typography>
              <Typography variant="body2">
                {t('study.excerpt')} · SHA-256 · {pin.excerpt}
              </Typography>
            </Box>
          ))}
          <Typography variant="body2">
            {t('study.output')} · SHA-256 · {selections.outputSha256}
          </Typography>
        </Box>
        <Button component={RouterLink} to={base + '&outcome=all'} sx={{ alignSelf: 'start' }}>
          {t('study.all')}
        </Button>
      </Stack>
    </SectionCard>
  );
}
