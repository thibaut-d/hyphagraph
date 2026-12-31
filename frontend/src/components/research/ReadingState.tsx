import { useTranslation } from 'react-i18next';
import { Alert, Button, LinearProgress } from '@mui/material';

export function ReadingState({
  request,
}: {
  request: { loading: boolean; error: string | null; reload: () => Promise<void> };
}) {
  const { t } = useTranslation();
  if (request.loading) return <LinearProgress />;
  if (request.error)
    return (
      <Alert
        severity="error"
        action={<Button onClick={request.reload}>{t('research.retry')}</Button>}
      >
        {t('research.problem')}
      </Alert>
    );
  return null;
}
