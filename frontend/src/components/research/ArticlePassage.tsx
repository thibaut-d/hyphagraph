import { Box, Button, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import type { PassageSource } from './readingTrail';
import { recordedText } from './readingTrail';
import type { StudyLocation } from './studyReading';

type Props = {
  relation: PassageSource;
  article: StudyLocation;
  expanded?: boolean;
  onInspect?: () => void;
};

const toggle = { cursor: 'pointer', py: 1.25, color: 'primary.main', fontWeight: 700 };

export function ArticlePassage({ relation, article: a, expanded, onInspect }: Props) {
  const { t } = useTranslation();
  const { ref } = a;
  const locator = [
    a.kind === 'caption' ? t('articleMatch.caption') : null,
    a.label || a.block,
    a.kind === 'row' ? t('articleMatch.row', { n: a.position }) : '¶ ' + a.position,
    a.column ? t('articleMatch.column', { n: a.column }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const statistic = recordedText(relation.evidence_context?.statistical_support)?.replace(
    /\s+/gu,
    ' ',
  );
  const [before, after] = statistic ? a.excerpt.split(statistic) : [a.excerpt];
  return (
    <Box
      component="details"
      open={expanded}
      key={ref.relation_revision_id}
      sx={{ overflowWrap: 'anywhere' }}
    >
      <Box component="summary" sx={toggle}>
        {locator}
        <Typography component="span" variant="body2" color="text.secondary">
          {' '}
          · {ref.pmcid}
        </Typography>
      </Box>
      <Stack gap={0.75}>
        <Typography variant="body2">
          {t('status' in a ? 'study.candidateLimit' : 'articleMatch.limit')}
        </Typography>
        <Box component="blockquote" sx={{ m: 0, p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
          {a.preceding_label && (
            <Typography variant="body2" mb={1}>
              {t('articleMatch.preceding')} · {a.preceding_label}
            </Typography>
          )}
          {'column_label' in a && a.column_label && (
            <Typography variant="body2" fontWeight={700} mb={0.5}>
              {a.column_label}
            </Typography>
          )}
          <Typography sx={{ lineHeight: 1.65 }}>
            {after !== undefined && statistic && a.excerpt === before + statistic + after ? (
              <>
                {before}
                <Box component="strong" sx={{ color: 'primary.main' }}>
                  {statistic}
                </Box>
                {after}
              </>
            ) : (
              a.excerpt
            )}
          </Typography>
        </Box>
        <Link
          href={a.url}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ width: 'fit-content', py: 1 }}
        >
          {t('articleMatch.open')} · PMC <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
        </Link>
        <Box component="details">
          <Box component="summary" sx={toggle}>
            {t('articleMatch.context')}
          </Box>
          {[
            ['measure', 'outcome_measure'],
            ['comparator', 'comparator'],
            ['time', 'timeframe'],
          ].map(([key, field]) => (
            <Box mb={1} key={key}>
              <Typography variant="body2" fontWeight={700}>
                {t('articleMatch.' + key)}
              </Typography>
              <Typography variant="body2">
                {recordedText(relation.scope?.[field]) ?? t('articleMatch.unknown')}
              </Typography>
            </Box>
          ))}
        </Box>
        <Box component="details">
          <Box component="summary" sx={{ ...toggle, color: 'text.secondary' }}>
            {t('articleMatch.versions')}
          </Box>
          <Stack gap={1} typography="body2">
            {'status' in a && (
              <span>
                {t('study.candidateModel')} · {a.model} · {a.checked_on}
              </span>
            )}
            {'status' in a && (
              <span>
                {t('study.candidateContext')} · SHA-256 · {a.context_sha256}
              </span>
            )}
            <span>
              {t('abstractMatch.transcript', { line: ref.line })} · PMID {ref.pmid}
            </span>
            <span>
              {a.block} · {t('articleMatch.offset')} · {a.start}
            </span>
            <span>Source · {ref.source_revision_id}</span>
            <span>Relation · {ref.relation_revision_id}</span>
            <span>XML SHA-256 · {a.document_sha256}</span>
            <span>SHA-256 · {a.excerpt_sha256}</span>
          </Stack>
        </Box>
        {onInspect && (
          <Button sx={{ alignSelf: 'start' }} onClick={onInspect}>
            {t('outcomes.audit')}
          </Button>
        )}
      </Stack>
    </Box>
  );
}
