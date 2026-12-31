import { Box, Link, Stack, Typography } from '@mui/material';
import Open from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import type { RelationRead } from '../../types/relation';
import { OriginalPassage } from './OriginalPassage';
import { assertionText, publicationUrl, recordedText } from './readingTrail';

interface Props {
  relation: RelationRead;
  url?: string | null;
  expanded?: boolean;
  children?: React.ReactNode;
}

/** Only recorded fields. An extraction is neither a quote nor a reconstructed effect. */
export function ExtractedFinding({ relation, url, expanded = false, children }: Props) {
  const { t } = useTranslation();
  const context = relation.evidence_context;
  const n = context?.sample_size;
  const fields = [
    ['comparison', recordedText(relation.scope?.comparator)],
    ['sample', recordedText(context?.sample_size_text) ?? (typeof n === 'number' && n > 0 ? String(n) : undefined)],
    ['statistic', recordedText(context?.statistical_support)],
  ].filter(([, value]) => value);
  const target = publicationUrl(url);
  const text = assertionText(relation);
  const assertion = (
    <Stack gap={1}>
      {children}
      <Typography sx={{ lineHeight: 1.65 }}>{text ?? t('research.noText')}</Typography>
      {text && <Typography variant="body2" color="text.secondary">{t('research.notQuote')}</Typography>}
    </Stack>
  );
  return (
    <Stack gap={1.25} sx={{ overflowWrap: 'anywhere' }}>
      {expanded && <OriginalPassage relation={relation} showMissing />}
      {expanded ? (
        <Box>
          <Typography variant="subtitle2" color="text.secondary">{t('research.text')}</Typography>
          {assertion}
        </Box>
      ) : (
        <Box component="details">
          <Box component="summary" sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 700, py: 1.25 }}>
            {t('research.extractionDetails')}
          </Box>
          {assertion}
        </Box>
      )}
      {expanded && fields.length > 0 && (
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 3fr' }, gap: { xs: 0.5, sm: 1 }, m: 0 }}>
          {fields.map(([key, value]) => (
            <Box key={key} sx={{ display: 'contents' }}>
              <Typography component="dt" variant="body2" fontWeight={700}>{t('research.' + key)}</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, mb: { xs: 0.75, sm: 0 } }}>{value}</Typography>
            </Box>
          ))}
        </Box>
      )}

      {target && (
        <Link href={target} target="_blank" rel="noopener noreferrer" sx={{ width: 'fit-content', py: 0.5 }}>
          {t('research.publicationLink')} <Open sx={{ fontSize: 16, verticalAlign: 'middle' }} />
        </Link>
      )}
    </Stack>
  );
}
