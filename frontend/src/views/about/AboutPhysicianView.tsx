import { Alert, Box, Button, Divider, Link, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import type { CareEntry } from '../../api/physicianExamples';
import { AboutTitle, SectionTitle } from '../../components/about/AboutBlocks';
import { PhysicianNeeds } from '../../components/research/PhysicianNeeds';

const entries: CareEntry[] = ['diagnosis', 'treatment', 'referral', 'followup'];

export function AboutPhysicianView() {
  const { t } = useTranslation();
  return (
    <Stack gap={4} sx={{ maxWidth: 860 }}>
      <AboutTitle lead={t('about.physician.lead')}>{t('about.physician.title')}</AboutTitle>
      <PhysicianNeeds />
      <Box component="section">
        <SectionTitle>{t('physicianFind.guideTitle')}</SectionTitle>
        <Typography sx={{ mb: 1.5 }}>{t('physicianFind.guideText')}</Typography>
        <Typography>{t('physicianFind.guideMore')}</Typography>
        <Button component={RouterLink} to="/?mode=physician" variant="outlined" sx={{ mt: 2 }}>
          {t('physicianFind.open')}
        </Button>
      </Box>
      <Box component="section">
        <SectionTitle>{t('about.physician.read')}</SectionTitle>
        <Stack divider={<Divider />} sx={{ mb: 2 }}>
          {entries.map((entry) => (
            <Box
              key={entry}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '10rem 1fr' },
                gap: { xs: 0.5, sm: 2 },
                py: 1.5,
              }}
            >
              <Link component={RouterLink} to={`/?mode=physician&care=${entry}`} fontWeight={700}>
                {t('care.' + entry)}
              </Link>
              <Typography>{t('about.physician.' + entry)}</Typography>
            </Box>
          ))}
        </Stack>
        <Alert role="note" severity="warning">
          {t('care.warning')}
        </Alert>
        <Typography sx={{ mt: 1 }}>{t('about.physician.notice')}</Typography>
      </Box>
      <Box component="section">
        <SectionTitle>{t('about.physician.reuse')}</SectionTitle>
        <Typography sx={{ mb: 1.5 }}>{t('about.physician.check')}</Typography>
        <Typography>{t('about.physician.scope')}</Typography>
      </Box>
      <Box component="section">
        <SectionTitle>{t('about.physician.contribute')}</SectionTitle>
        <Stack component="ol" spacing={1.5} sx={{ pl: 2.5 }}>
          {['start', 'verify', 'review'].map((step) => (
            <Typography component="li" key={step}>
              {t('about.physician.' + step)}
            </Typography>
          ))}
        </Stack>
        <Button component={RouterLink} to="/?prepare=" variant="outlined" sx={{ mt: 2 }}>
          {t('about.physician.open')}
        </Button>
      </Box>
    </Stack>
  );
}
