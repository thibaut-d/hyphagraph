import { useState } from 'react';
import { Box, Divider, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { topicQuery } from './topicNavigation';
import { useTranslation } from 'react-i18next';
import { StudyPassage } from './StudyPassage';
import { StudyAnchorNotice } from './StudyAnchorNotice';
import { physicianEdition, physicianExplanation } from './physicianReading';
import { divergenceLabel, opposed, sharedDivergence } from './researchSelection';
import { studyFlags, studyNotices, type StudyReading } from './studyReading';
import fr from './studyHistory.fr.json';
import en from './studyHistory.en.json';

type Reading = Extract<StudyReading, { stale: false }>;
type Language = 'fr' | 'en';
const copy = { fr, en } satisfies Record<Language, typeof en>;
const summary = {
  cursor: 'pointer',
  color: 'primary.main',
  fontWeight: 700,
  py: 1.25,
  minHeight: 44,
};
const external = { target: '_blank', rel: 'noopener noreferrer' };

function displayDate(raw: string | undefined, lang: Language) {
  if (!raw || Number.isNaN(Date.parse(raw))) return copy[lang].missing;
  return new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(raw),
  );
}

function pubmed(id: string) {
  return 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/';
}

interface Release {
  commit: string;
  at: string;
  fields: string[];
  kind?: string;
  guide?: string;
  page?: number;
  book?: string;
}

function ReleaseHistory({ events, lang }: { events: Release[]; lang: Language }) {
  const { t } = useTranslation();
  const x = copy[lang];
  const date = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  });
  if (!events.length) return <Typography variant="body2">{x.noHistory}</Typography>;
  return (
    <Stack gap={0.75}>
      <Typography component="h3" variant="subtitle1" fontWeight={700}>
        {x.timeline}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {x.localTime}
      </Typography>
      <Stack component="ol" gap={1} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {events.map(({ commit, at, fields, kind, guide, page, book }) => (
          <Stack
            component="li"
            key={commit}
            sx={{ pl: 1.5, borderLeft: 2, borderColor: 'primary.main' }}
          >
            <Typography component="time" dateTime={at} variant="body2" fontWeight={700}>
              {date.format(new Date(at))}
            </Typography>
            {fields.map((field) => (
              <Typography key={field} variant="body2">
                {x.changes[field as keyof typeof x.changes]}
                {guide &&
                  (field === 'withGuide' || field.startsWith('guide')) &&
                  ' · ' + t('studyGuidance.' + kind) + ' · ' + guide}
                {page && field.startsWith('pdf') && ' ' + page}
                {book && field.startsWith('book') && ' · ' + book}
              </Typography>
            ))}
          </Stack>
        ))}
      </Stack>
      {events.length === 1 ? (
        <Typography variant="body2">{x.oneVersion}</Typography>
      ) : (
        !events.some(({ fields }) => fields.includes('results')) && (
          <Typography variant="body2">{x.sameFindings}</Typography>
        )
      )}
    </Stack>
  );
}

// Both surfaces use the same notices. Keep the archived wording and show
// the notice URL once as a link. Its presence never determines attribution.
export function StudyCautions({
  study,
  lang,
  history = false,
}: {
  study: Reading['study'];
  lang: Language;
  history?: boolean;
}) {
  const { retracted, trialNote } = studyFlags(study);
  const x = copy[lang];
  const notice = pubmed('38393296');
  return (
    <>
      {studyNotices(study, lang).map((text) => (
        <Typography key={text} variant="body2">
          {trialNote
            ? text
                .split(notice)
                .map((part) => part.trim())
                .join(' ')
                .trim()
            : text}
        </Typography>
      ))}
      {trialNote && <Typography variant="body2">{x[trialNote]}</Typography>}
      {retracted && history && <Typography variant="body2">{x.retraction}</Typography>}
      {(trialNote || retracted) && (
        <>
          <Link {...external} href={pubmed('23328343')}>
            {x.trial} · PMID 23328343
          </Link>
          <Link {...external} href={notice}>
            {x.withdrawal} · {displayDate('2024-04-01', lang)} · PMID 38393296
          </Link>
        </>
      )}
    </>
  );
}

// Public notices and checks for the exact documented findings. These are not changes to the graph.
function DocumentaryNotes({ reading, lang }: { reading: Reading; lang: Language }) {
  const x = copy[lang];
  const has = (id: string) => reading.results.some(({ pin }) => pin.pmid === id);
  if (has('35140516') && has('31534469'))
    return (
      <>
        <Typography variant="body2">{x.timing}</Typography>
        <Link {...external} href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8820460/#t0001">
          {x.schedules}
        </Link>
        <Typography variant="body2">{x.correction}</Typography>
        <Link {...external} href={pubmed('42577540')}>
          {x.correctionLink} · {displayDate('2026-08-09', lang)}
        </Link>
      </>
    );
  if (has('35052296'))
    return (
      <>
        <Typography variant="body2">{x.direction}</Typography>
        <Link
          {...external}
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8775656/#sec3dot3dot1-healthcare-10-00132"
        >
          {x.directionLink}
        </Link>
      </>
    );
  if (studyFlags(reading.study).retracted)
    return (
      <>
        <Link {...external} href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8957446/#fig3">
          Yang · {x.figure} 3 · {(4.6).toLocaleString(lang)} %
        </Link>
        <Link
          {...external}
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8751135/#ijerph-19-00060-f002"
        >
          Petrucci · {x.figure} 2 · {(7.7).toLocaleString(lang)} %
        </Link>
      </>
    );
  return null;
}

function TechnicalDetails({
  reading,
  lang,
  events,
}: {
  reading: Reading;
  lang: Language;
  events: Release[];
}) {
  const { t } = useTranslation();
  const x = copy[lang];
  return (
    <Box component="details">
      <Box component="summary" sx={summary}>
        {x.versions}
      </Box>
      <Stack
        gap={1.5}
        typography="body2"
        sx={{ '& code': { userSelect: 'all', display: 'block', color: 'text.secondary' } }}
      >
        <div>
          {x.subject}
          <code>{reading.study.entity}</code>
        </div>
        {reading.results.map(({ pin, row }, index) => (
          <Stack key={pin.relation} gap={0.75}>
            <strong>
              {index + 1} · {pin.author} · PMID {pin.pmid}
              {pin.pmcid && ' · ' + pin.pmcid}
            </strong>
            <div>
              {x.source}
              <code>{pin.source}</code>
            </div>
            <div>
              {t('study.sourceVersion')}
              <code>{pin.sourceRevision}</code>
            </div>
            <div>
              {x.claim}
              <code>{pin.claim}</code>
            </div>
            <div>
              {x.relation}
              <code>{pin.relation}</code>
            </div>
            <div>
              {t('study.resultVersion')}
              <code>{pin.revision}</code>
            </div>
            <div>
              {x.recorded} <code>{row.created_at || x.missing}</code>
            </div>
            <div>
              {x.revised} <code>{row.updated_at || x.missing}</code>
            </div>
            <div>
              {x.article} · SHA-256<code>{pin.document}</code>
            </div>
            <div>
              {t(
                pin.anchorOrigin === 'local_jats_numeric_match'
                  ? 'study.candidateContext'
                  : 'study.excerpt',
              )}{' '}
              · SHA-256<code>{pin.excerpt}</code>
            </div>
          </Stack>
        ))}
        <div>
          {x.output} · SHA-256<code>{reading.study.compilation.outputSha256}</code>
        </div>
        <Typography variant="body2" color="text.secondary">
          {x.archive}
        </Typography>
        {events.length > 0 && (
          <div>
            {x.releases}
            {events.map(({ commit, at }) => (
              <code key={commit}>
                {at} · {commit}
              </code>
            ))}
          </div>
        )}
      </Stack>
    </Box>
  );
}

function HistoryBody({
  reading,
  lang,
  samePaper,
}: {
  reading: Reading;
  lang: Language;
  samePaper: boolean;
}) {
  const { t } = useTranslation();
  const { study, results } = reading;
  const sharedWarning = sharedDivergence(results);
  const [params] = useSearchParams();
  const base = '/?' + topicQuery(study.slug, params);
  const x = copy[lang];
  const physician = physicianExplanation(study.slug);
  const events =
    study.history.find(
      (item) =>
        item.slug === study.slug &&
        item.entity === study.entity &&
        item.compilation === study.compilation.outputSha256,
    )?.events ?? [];

  return (
    <Stack gap={2} sx={{ mt: 1, typography: 'body2', minWidth: 0 }}>
      <Stack gap={0.75}>
        <Typography component="h3" variant="subtitle1" fontWeight={700}>
          {x.selection}
        </Typography>
        <Typography fontWeight={600}>{study.question[lang]}</Typography>
        <Typography variant="body2">{study.answer[lang]}</Typography>
        <Typography variant="body2">
          {x.method}{' '}
          {samePaper
            ? x.shared
            : results.some(({ pin }) => pin.anchorOrigin === 'publication_passage')
              ? lang === 'fr'
                ? 'Les participants des deux publications peuvent se recouper.'
                : 'Participants may overlap between the two publications.'
              : x.separate}
        </Typography>
      </Stack>
      <ReleaseHistory lang={lang} events={events} />
      {physician && (
        <Stack gap={0.75} data-physician-version={physician.version}>
          <Typography component="h3" variant="subtitle1" fontWeight={700}>
            {lang === 'fr'
              ? 'Explication pour la consultation'
              : 'Explanation for the consultation'}
          </Typography>
          <Typography variant="body2">
            {displayDate(physician.date ?? physicianEdition.date, lang)} · {physicianEdition.model}
          </Typography>
          <Typography variant="body2">
            {lang === 'fr'
              ? 'Reformulation par IA des deux résultats ci-dessous, sans validation clinique. La date concerne le texte explicatif. Les données de l’étude sont inchangées.'
              : 'AI wording of the two findings below, without clinical validation. This date refers to the explanation. The study data are unchanged.'}
          </Typography>
          <Typography fontWeight={600}>{physician.question[lang]}</Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
            {physician.answer[lang]}
          </Typography>
          <Typography variant="body2">{physician.limits[lang]}</Typography>
          <Typography variant="caption" color="text.secondary">
            SHA-256 · {physician.version}
          </Typography>
        </Stack>
      )}
      <Stack gap={1.5}>
        <Typography component="h3" variant="subtitle1" fontWeight={700}>
          {x.extraction}
        </Typography>
        {sharedWarning && (
          <Typography color="warning.main">{t('study.singlePublicationDivergence')}</Typography>
        )}
        {results.map(({ pin, row, claim, location }, i) => (
          <Stack
            key={pin.relation}
            gap={0.5}
            sx={{ minWidth: 0, pl: 1.5, borderLeft: 2, borderColor: 'divider' }}
          >
            <Typography component="h4" fontWeight={700}>
              {i + 1} ·{' '}
              {pin.label && pin.anchorOrigin === 'publication_passage' && pin.label[lang] + ' · '}
              {pin.author} ({pin.year}) · {pin.timeframe[lang]}
            </Typography>
            <Typography variant="body2">
              {t(pin.anchorOrigin === 'publication_passage' ? 'study.context' : 'study.comparator')}{' '}
              {pin.comparator[lang]}
            </Typography>
            <Typography variant="body2">{pin.finding[lang]}</Typography>
            <StudyAnchorNotice origin={pin.anchorOrigin} />
            {!sharedWarning && opposed(claim) && (
              <Typography variant="body2" fontWeight={700}>
                {t(divergenceLabel(claim, pin.anchorOrigin))}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {x.recorded} {displayDate(row.created_at, lang)}
              {row.updated_at !== row.created_at && (
                <>
                  {' '}
                  · {x.revised} {displayDate(row.updated_at, lang)}
                </>
              )}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {row.created_with_llm ? x.model + ' ' + row.created_with_llm : x.missingModel}
            </Typography>
            <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={2}>
              <Link {...external} href={pubmed(pin.pmid)} sx={{ py: 1.25 }}>
                PMID {pin.pmid} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
              </Link>
              <Link
                component={RouterLink}
                to={base + '&claim=' + pin.claim + '&relation=' + pin.relation}
                aria-label={x.graph + ' · ' + (pin.label?.[lang] ?? pin.author) + ' ' + (i + 1)}
                sx={{ py: 1.25 }}
              >
                {x.graph}
              </Link>
            </Stack>
            <StudyPassage article={location} relation={row} />
          </Stack>
        ))}
      </Stack>
      <Stack
        gap={0.75}
        sx={{
          '& a': { display: 'flex', alignItems: 'center', minHeight: 44, width: 'fit-content' },
        }}
      >
        <Typography component="h3" variant="subtitle1" fontWeight={700}>
          {x.notice}
        </Typography>
        <StudyCautions study={study} lang={lang} history />
        <DocumentaryNotes reading={reading} lang={lang} />
      </Stack>
      <Stack gap={0.75}>
        <Typography component="h3" variant="subtitle1" fontWeight={700}>
          {x.compilation}
        </Typography>
        <Typography fontWeight={600}>
          {displayDate(study.compilation.date, lang)} · {study.compilation.model}
        </Typography>
        <Typography variant="body2">{x.compiled}</Typography>
        <Typography variant="body2" fontWeight={700}>
          {x.status}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {x.incomplete}
        </Typography>
      </Stack>
      <Divider />
      <TechnicalDetails reading={reading} lang={lang} events={events} />
    </Stack>
  );
}

export function StudyHistory({ selection }: { selection: StudyReading }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!selection) return null;
  if (selection.stale) return <Typography role="status">{t('study.changed')}</Typography>;
  const lang = i18n.language.startsWith('fr') ? 'fr' : 'en';
  const x = copy[lang];
  const samePaper = new Set(selection.results.map((r) => r.pin.pmid)).size === 1;
  return (
    <Box
      component="details"
      onToggle={(event) => setOpen(event.currentTarget.open)}
      sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
    >
      <Box component="summary" sx={summary}>
        {x.title}
        <Typography
          component="span"
          variant="body2"
          color="text.secondary"
          sx={{ display: 'block', mt: 0.5 }}
        >
          {selection.results.some(({ pin }) => pin.anchorOrigin === 'publication_passage')
            ? lang === 'fr'
              ? samePaper
                ? 'Deux résultats d’une même publication'
                : 'Deux résultats de deux publications'
              : samePaper
                ? 'Two findings from one publication'
                : 'Two findings from two publications'
            : samePaper
              ? x.same
              : x.distinct}{' '}
          · {x.status}
        </Typography>
      </Box>
      {open && <HistoryBody reading={selection} lang={lang} samePaper={samePaper} />}
    </Box>
  );
}
