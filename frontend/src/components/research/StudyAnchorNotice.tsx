import { Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { AnchorOrigin } from './studyReading';

// This describes how the initial passage was found, not an assessment of
// the article or the result. Only called for a traceable pair.
export function StudyAnchorNotice({ origin }: { origin?: AnchorOrigin }) {
  const { t, i18n } = useTranslation();
  if (!origin) return null;
  if (origin === 'publication_passage')
    return (
      <Typography variant="body2" color="text.secondary">
        {i18n.language.startsWith('fr')
          ? 'Passage de la publication lié à la révision de source consultée. La version utilisée à l’extraction n’est pas établie.'
          : 'Publication passage linked to the source revision consulted. The version used at extraction is unknown.'}
      </Typography>
    );
  return (
    <Typography variant="body2" color="text.secondary">
      {t(origin === 'snapshot' ? 'study.anchorSnapshot' : 'study.anchorNumeric')}
    </Typography>
  );
}
