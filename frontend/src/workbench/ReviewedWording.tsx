import type { ReactNode } from 'react';
import { Divider, Stack, Typography } from '@mui/material';
import { Citation } from './ContributionEvidence';
import { DocumentLink } from './ClinicalBrief';
import { useCopy } from './useCopy';
import type { reviewSnapshot } from './contributionReview';

export function ReviewedWording({
  file,
  children,
}: {
  file: ReturnType<typeof reviewSnapshot>;
  children?: ReactNode;
}) {
  const { t } = useCopy();
  const { card, study } = file;
  return (
    <Stack gap={1.4}>
      <Stack gap={0.7}>
        <Typography variant="body2" color="primary" fontWeight={700}>
          {t(study.q.scope)}
        </Typography>
        <Typography fontSize={20} component="h3" fontWeight={700} lineHeight={1.35}>
          {card.position}
        </Typography>
        <DocumentLink {...card.guidance} />
        <Typography>{card.scope}</Typography>
      </Stack>
      {children}
      <Divider />
      <Stack gap={1}>
        <Typography component="h3" variant="h6">
          {t('benefitHeading')}
        </Typography>
        <Typography fontWeight={700}>{card.takeaway}</Typography>
        <Typography>{card.benefit}</Typography>
        <Typography>{card.limit}</Typography>
        <Citation url={study.overview.source.url!} text={study.sources[2].citation} />
        <Typography color="text.secondary" variant="body2">
          {card.caution}
        </Typography>
      </Stack>
    </Stack>
  );
}
