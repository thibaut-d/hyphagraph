import { Link } from '@mui/material';
import External from '@mui/icons-material/OpenInNewRounded';
import type { ComparisonSource } from './model';
import { useCopy } from './useCopy';

export function Citation({ source }: { source: ComparisonSource }) {
  const { t } = useCopy();
  const { credit, url, language } = source;
  return (
    <Link
      href={url}
      hrefLang={language}
      target="_blank"
      rel="noopener noreferrer"
      variant="body2"
      underline="hover"
      fontWeight={700}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        minHeight: 44,
        alignSelf: 'start',
        lineHeight: 1.35,
      }}
    >
      <span>
        {t('tcKind_' + source.kind)} ·{' '}
        {typeof credit === 'string' ? t(credit) : credit.author + ' · ' + credit.year}
      </span>
      <External sx={{ fontSize: 16 }} />
    </Link>
  );
}
