import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';

export function ReadingNotice({ example }: { example: boolean }) {
  const { t } = useTranslation();
  return (
    <Box
      role="note"
      sx={{
        mb: 2,
        px: 1.75,
        py: 1.1,
        bgcolor: 'background.paper',
        borderRadius: 2,
        borderLeft: 3,
        borderColor: 'warning.main',
        fontSize: 14,
      }}
    >
      {example ? (
        <Box component="strong">{t('care.warning')}</Box>
      ) : (
        <>
          <Box component="strong">{t('research.status')}</Box>{' '}
          <Box component="span" sx={{ color: 'text.secondary' }}>
            {t('research.caution')}
          </Box>
        </>
      )}
    </Box>
  );
}
