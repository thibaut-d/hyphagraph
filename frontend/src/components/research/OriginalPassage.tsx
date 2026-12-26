import { Box, Chip, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import type { RelationRead } from '../../types/relation';
import { DirectionBadge } from '../ui';
import { originalPassage } from './readingTrail';

type Props = { relation: RelationRead };

export function FindingDirection({ relation }: Props) {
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
}: Props & { showMissing?: boolean; expanded?: boolean; showNote?: boolean }) {
  const { t, i18n } = useTranslation();
  const p = originalPassage(relation);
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
              <span>XML · SHA-256 · {p.document_sha256}</span>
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
