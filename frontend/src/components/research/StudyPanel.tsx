import { Favorite } from '../notebook/Favorite';
import { Alert, Box, Button, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import Arrow from '@mui/icons-material/ArrowForwardRounded';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SectionCard } from '../ui';
import { StudyPassage } from './StudyPassage';
import { focusQuestionPart, topicQuery } from './topicNavigation';
import { divergenceLabel, opposed, sharedDivergence } from './researchSelection';
import { studyFlags, type StudyReading } from './studyReading';
import { StudyGuidance } from './StudyGuidance';
import { StudyCautions, StudyHistory } from './StudyHistory';
import { StudyAnchorNotice } from './StudyAnchorNotice';
import { PhysicianSummary } from './PhysicianSummary';
import { physicianExplanation } from './physicianReading';
import { studySubject } from './studySubject';

export function StudyPanel({
  selection,
  physician = false,
  questionGraph = false,
  picked,
}: {
  selection: StudyReading;
  physician?: boolean;
  questionGraph?: boolean;
  picked?: string;
}) {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  if (!selection) return null;
  if (selection.stale) {
    const message =
      'verificationFailed' in selection
        ? 'study.verificationFailed'
        : selection.missingPassage
          ? 'study.passageMissing'
          : 'study.changed';
    return <Alert severity="warning">{t(message)}</Alert>;
  }
  const { study, results, focus } = selection;
  const sharedWarning = sharedDivergence(results);
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const base = '/?' + topicQuery(study.slug, params);
  const { retracted, correction, flagged } = studyFlags(study);
  const clinical = physician && !retracted ? physicianExplanation(study.slug) : undefined;
  const panelTitle =
    physician && !retracted
      ? (clinical?.question[lang] ?? studySubject(study.slug, lang) ?? study.question[lang])
      : study.question[lang];
  const limitation = (
    <Alert severity={retracted ? 'error' : 'warning'} role="note">
      {retracted && <Typography fontWeight={700}>{study.answer[lang]}</Typography>}
      <Stack gap={1} sx={{ '& a': { display: 'flex', alignItems: 'center', minHeight: 44 } }}>
        <StudyCautions study={study} lang={lang} />
      </Stack>
      {correction && (
        <Link
          sx={{ display: 'block', mt: 1 }}
          href={'https://pubmed.ncbi.nlm.nih.gov/' + correction.pmid + '/'}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t(correction.label)}
        </Link>
      )}
    </Alert>
  );

  const references = (
    <Stack gap={1} key={study.slug}>
      <StudyGuidance
        slug={study.slug}
        compilation={study.compilation.outputSha256}
        batch={study.guidance}
      />
      <StudyHistory selection={selection} />
    </Stack>
  );
  if (focus >= 0 && !physician)
    return (
      <Stack gap={1}>
        {(flagged || retracted) && limitation}
        <StudyAnchorNotice origin={results[focus].pin.anchorOrigin} />
        {(results[focus].pin.anchorOrigin === 'local_jats_numeric_match' ||
          results[focus].pin.anchorOrigin === 'publication_passage') && (
          <StudyPassage article={results[focus].location} relation={results[focus].row} />
        )}
        <Link component={RouterLink} to={base + '#topic-study'} sx={{ fontWeight: 600, py: 1 }}>
          {t('study.pair')} · {study.question[lang]}
        </Link>
        {references}
      </Stack>
    );

  return (
    <SectionCard title={panelTitle}>
      <Stack gap={1.75}>
        {physician && (
          <Favorite
            kind="study"
            id={study.slug}
            title={panelTitle}
            version={study.compilation.outputSha256}
          />
        )}
        {!retracted &&
          (physician ? (
            <PhysicianSummary study={study} lang={lang} />
          ) : (
            <Typography>{study.answer[lang]}</Typography>
          ))}
        {limitation}
        <Typography variant="body2" color="text.secondary">
          {t('study.scope')} · {study.compilation.model} · {study.compilation.date}
        </Typography>
        {references}
        <Typography component="h3" variant="subtitle1" fontWeight={700}>
          {results.some(({ pin }) => pin.anchorOrigin === 'publication_passage')
            ? lang === 'fr'
              ? 'Résultats des publications'
              : 'Published findings'
            : t('studyGuidance.results')}
        </Typography>
        {sharedWarning && (
          <Typography color="warning.main">{t('study.singlePublicationDivergence')}</Typography>
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2,minmax(0,1fr))' },
            gap: 1.5,
          }}
        >
          {results.map(({ pin, row, location, claim }, index) => {
            const active = focus === index || picked === pin.relation;
            return (
              <Stack
                key={pin.relation}
                id={'finding-' + pin.relation}
                tabIndex={-1}
                spacing={1}
                sx={{
                  minWidth: 0,
                  scrollMarginTop: 96,
                  bgcolor: 'action.hover',
                  borderRadius: 2,
                  p: 2,
                  border: 1,
                  borderColor: active ? 'primary.main' : 'divider',
                }}
              >
                {questionGraph && (
                  <Button
                    sx={{ alignSelf: 'start' }}
                    onClick={() => focusQuestionPart('question-graph')}
                  >
                    {t('topicGraph.back')}
                  </Button>
                )}
                <Typography component="h4" variant="subtitle1" fontWeight={700}>
                  {index + 1} ·{' '}
                  {pin.label &&
                    pin.anchorOrigin === 'publication_passage' &&
                    pin.label[lang] + ' · '}
                  {pin.author} ({pin.year}) · {pin.timeframe[lang]}
                </Typography>
                <Typography variant="body2">
                  {t(
                    pin.anchorOrigin === 'publication_passage'
                      ? 'study.context'
                      : 'study.comparator',
                  )}{' '}
                  {pin.comparator[lang]}
                </Typography>
                <Typography fontWeight={600}>{pin.finding[lang]}</Typography>
                <StudyAnchorNotice origin={pin.anchorOrigin} />
                {!physician && pin.i2 !== null && !pin.finding[lang].includes('I²') && (
                  <Typography variant="body2">
                    {t('study.heterogeneity')} I² = {pin.i2.toLocaleString(lang)} %
                  </Typography>
                )}
                {!sharedWarning && opposed(claim) && (
                  <Typography color="warning.main">
                    {t(divergenceLabel(claim, pin.anchorOrigin))}
                  </Typography>
                )}
                <Link href={location.url} target="_blank" rel="noopener noreferrer" sx={{ py: 1 }}>
                  {pin.anchorOrigin === 'publication_passage' && !pin.pmcid
                    ? lang === 'fr'
                      ? 'Lire le résumé PubMed'
                      : 'Read the PubMed abstract'
                    : t('study.article')}{' '}
                  · {pin.locator[lang]} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
                </Link>
                {(!physician ||
                  pin.anchorOrigin === 'local_jats_numeric_match' ||
                  pin.anchorOrigin === 'publication_passage') && (
                  <StudyPassage
                    article={location}
                    relation={row}
                    expanded={questionGraph ? active : undefined}
                  />
                )}
                <Favorite
                  kind="finding"
                  id={pin.relation}
                  version={pin.revision}
                  title={[
                    pin.author,
                    pin.year,
                    pin.label?.[lang] ?? pin.timeframe[lang],
                    pin.locator[lang],
                  ].join(' · ')}
                  original={location.url}
                  to={base + '&claim=' + pin.claim + '&relation=' + pin.relation}
                />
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
        <Button component={RouterLink} to={base + '&outcome=all'} sx={{ alignSelf: 'start' }}>
          {t('study.all')}
        </Button>
      </Stack>
    </SectionCard>
  );
}
