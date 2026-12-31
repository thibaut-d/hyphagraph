import { Box, ListItemButton, Stack, Typography } from '@mui/material';
import Next from '@mui/icons-material/ChevronRightRounded';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SectionCard } from '../ui';
import { matchingNeeds } from './physicianDiscovery';

export function PhysicianNeeds({ query = '' }: { query?: string }) {
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const links = matchingNeeds(query, (entry) =>
    ['fr', 'en'].map((lng) => t('physicianNeeds.' + entry, { lng })).join(' '),
  );
  if (!links.length) return null;
  return (
    <SectionCard title={t('physicianNeeds.title')} subtitle={t('physicianNeeds.scope')}>
      <Box
        component="nav"
        aria-label={t('physicianNeeds.title')}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: 1,
        }}
      >
        {links.map(({ entry, topic, context }) => (
          <ListItemButton
            key={entry}
            component={RouterLink}
            to={
              '/?' +
              new URLSearchParams({
                mode: 'physician',
                topic,
                context,
                ...(params.get('goal') === 'guidance' ? { goal: 'guidance', first: 'need' } : {}),
                ...(query ? { q: query } : {}),
              })
            }
            sx={{ gap: 1, border: 1, borderColor: 'divider', borderRadius: 2, px: 1.5 }}
          >
            <Stack flex={1}>
              <Typography fontWeight={700} color="primary">
                {t('care.' + entry)}
              </Typography>
              <Typography variant="body2" sx={{ textWrap: 'balance' }}>
                {t('physicianNeeds.' + entry)}
              </Typography>
            </Stack>
            <Next color="primary" />
          </ListItemButton>
        ))}
      </Box>
    </SectionCard>
  );
}
