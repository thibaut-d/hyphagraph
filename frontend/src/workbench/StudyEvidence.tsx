import { Link, Stack, Typography } from '@mui/material';
import External from '@mui/icons-material/OpenInNewRounded';
import type { ConceptStudy } from './model';
import { useCopy } from './useCopy';

export function StudyEvidence({ active }: { active: ConceptStudy }) {
  const { t } = useCopy();
  return (
    <Stack gap={0.8} aria-live="polite" aria-atomic="true">
      <Stack
        direction="row"
        flexWrap="wrap"
        justifyContent="space-between"
        columnGap={1}
        alignItems="center"
        my={-0.45}
      >
        <Typography component="h3" fontSize={18} fontWeight={700}>
          {active.author} · {active.year}
        </Typography>
        <Link
          href={active.url}
          hrefLang="en"
          target="_blank"
          rel="noopener noreferrer"
          underline="hover"
          variant="body2"
          fontWeight={700}
          sx={{ display: 'inline-flex', minHeight: 44, alignItems: 'center', gap: 0.5 }}
        >
          {t(active.locator)}
          <External sx={{ fontSize: 16 }} />
        </Link>
      </Stack>
      <Typography lineHeight={1.45}>{t(active.result)}</Typography>
      <Typography color="text.secondary" variant="body2" lineHeight={1.5}>
        {t(active.limit)}
      </Typography>
    </Stack>
  );
}
