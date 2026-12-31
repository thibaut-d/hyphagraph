import { Box, Chip, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import type { RelationRead } from '../../types/relation';
import { DirectionBadge } from '../ui';
import {
  type PassageSource,
  abstractLocation,
  articleLocation,
  assertionText,
  originalPassage,
  transcriptionReference,
} from './readingTrail';

import { ArticlePassage } from './ArticlePassage';

type Props = { relation: RelationRead };

export function FindingDirection({
  relation,
}: {
  relation: Pick<Props['relation'], 'passage' | 'direction'>;
}) {
  const { t } = useTranslation();
  return relation.passage?.assessment === 'conflict' ? (
    <Chip size="small" color="warning" variant="outlined" label={t('passage.conflict')} />
  ) : (
    <DirectionBadge direction={relation.direction} />
  );
}

export function OriginalPassage({
  relation,
  showMissing,
  expanded,
  showNote,
  onInspect,
}: {
  relation: PassageSource;
  showMissing?: boolean;
  expanded?: boolean;
  showNote?: boolean;
  onInspect?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const p = originalPassage(relation);
  const article = articleLocation(relation);
  if (article)
    return (
      <ArticlePassage
        relation={relation}
        article={article}
        expanded={expanded}
        onInspect={onInspect}
      />
    );
  const ref = transcriptionReference(relation);
  // An AI-located candidate is only quoted where its document can be checked
  // (studyReading.candidateLocation); here it is named so the two pages agree.
  const candidate = ref?.article == null && ref?.article_candidate?.status === 'candidate'
    ? ref.article_candidate
    : null;
  if (ref)
    return (
      <Stack
        gap={0.75}
        sx={{ borderLeft: 3, borderColor: 'divider', pl: 1.5, overflowWrap: 'anywhere' }}
      >
        <Typography variant="body2">
          {ref.ambiguous
            ? t('articleMatch.ambiguous')
            : candidate
              ? t('abstractMatch.transcriptCandidate', {
                  where: candidate.label || candidate.block,
                  kind: t(candidate.kind === 'row' ? 'abstractMatch.row' : 'abstractMatch.paragraph'),
                  position: candidate.position,
                })
              : t('abstractMatch.transcriptLimit')}
        </Typography>
        <Box component="details" open={expanded} key={ref.relation_revision_id}>
          <Box
            component="summary"
            sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25 }}
          >
            {t('abstractMatch.transcript', { line: ref.line })}
          </Box>
          <Typography variant="body2" sx={{ lineHeight: 1.65 }}>
            {assertionText(relation)}
          </Typography>
        </Box>
        <Link
          href={ref.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ width: 'fit-content', py: 1 }}
        >
          {t('abstractMatch.reported')} · {ref.pmcid ?? 'PMID ' + ref.pmid}{' '}
          <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
        </Link>
      </Stack>
    );
  const match = abstractLocation(relation);
  if (match)
    return (
      <Box
        component="details"
        open={expanded}
        key={match.relation_revision_id}
        sx={{ overflowWrap: 'anywhere' }}
      >
        <Box
          component="summary"
          sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25 }}
        >
          {t('abstractMatch.title')} · {match.pmid} · ¶ {match.paragraph}
        </Box>
        <Stack gap={1}>
          <Typography variant="body2">{t('abstractMatch.limit')}</Typography>
          <Typography
            component="blockquote"
            sx={{ m: 0, p: 1.5, bgcolor: 'action.hover', borderRadius: 2, lineHeight: 1.6 }}
          >
            {match.text}
          </Typography>
          <Link
            href={match.url}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ width: 'fit-content', py: 1 }}
          >
            {t('abstractMatch.open')} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
          </Link>
          <Box component="details" sx={{ typography: 'body2', color: 'text.secondary' }}>
            <Box component="summary" sx={{ cursor: 'pointer', py: 1 }}>
              {t('passage.versions')}
            </Box>
            <Stack gap={0.75}>
              <span>{t('abstractMatch.offset', { start: match.start, end: match.end })}</span>
              <span>SHA-256 · {match.abstract_sha256}</span>
              <span>
                {t('passage.source')} · {match.source_revision_id}
              </span>
              <span>
                {t('workGraph.revision')} · {match.relation_revision_id}
              </span>
            </Stack>
          </Box>
        </Stack>
      </Box>
    );
  if (!p)
    return showMissing ? (
      <Typography variant="body2" color="text.secondary">
        {t('passage.missing')}
      </Typography>
    ) : null;
  const note = p.note[i18n.language.startsWith('fr') ? 'fr' : 'en'];
  const conflict = p.assessment === 'conflict';
  const summary = { cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25 };
  return (
    <Box sx={{ width: '100%', overflowWrap: 'anywhere' }}>
      {(showNote || p.assessment !== 'located') && (
        <Typography
          variant="body2"
          sx={{
            borderLeft: 3,
            borderColor: conflict ? 'warning.main' : 'info.main',
            pl: 1.5,
            lineHeight: 1.6,
          }}
        >
          {note}
        </Typography>
      )}
      <Box component="details" open={expanded} key={p.relation_revision_id}>
        <Box component="summary" sx={summary}>
          {t('passage.original')} · {p.locator}
        </Box>
        <Stack gap={1}>
          {!showNote && p.assessment === 'located' && (
            <Typography variant="body2">{note}</Typography>
          )}
          <Typography
            component="blockquote"
            lang="en"
            sx={{ m: 0, p: 1.5, bgcolor: 'action.hover', borderRadius: 2, lineHeight: 1.6 }}
          >
            {p.excerpt}
          </Typography>
          <Link
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ width: 'fit-content', py: 1 }}
          >
            {t('passage.open')} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
          </Link>
          <Box component="details" sx={{ typography: 'body2', color: 'text.secondary' }}>
            <Box component="summary" sx={summary}>
              {t('passage.versions')}
            </Box>
            <Stack gap={0.75}>
              <span>DOI · {p.doi}</span>
              <span>
                {p.url.startsWith('https://pubmed.ncbi.nlm.nih.gov/') ? 'PubMed' : 'XML'} · SHA-256
                · {p.document_sha256}
              </span>
              <span>
                {t('passage.source')} · {p.source_revision_id}
              </span>
              <span>
                {t('workGraph.revision')} · {p.relation_revision_id}
              </span>
              <span>
                {t('passage.offset')} · {p.start}
              </span>
            </Stack>
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}
