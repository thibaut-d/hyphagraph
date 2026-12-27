import { Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { AnchorOrigin } from './studyReading';

// This describes how the initial passage was found, not an assessment of
// the article or the result. Only called for a traceable pair.
export function StudyAnchorNotice({ origin }: { origin?: AnchorOrigin }) {
  const { t } = useTranslation();
  if (!origin) return null;
  return (
    <Typography variant="body2" color="text.secondary">
      {t(origin === 'snapshot' ? 'study.anchorSnapshot' : 'study.anchorNumeric')}
    </Typography>
  );
}
