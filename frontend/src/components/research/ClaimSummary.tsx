import { Link, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { ClaimInference } from '../../types/inference';
import {
  formatClaimStatement,
  formatClaimComparators,
  reviewOverlapSummary,
} from '../../utils/claimPresentation';
import { opposed } from './researchSelection';
import { findings, type Finding } from './comparison';

interface Props {
  claim: ClaimInference;
  flagged?: boolean;
  evidence?: { rows: Finding[]; open: (id: string) => void };
}

export function ClaimSummary({ claim, evidence, flagged }: Props) {
  const { t, i18n } = useTranslation();
  const comparator = formatClaimComparators(claim, t, i18n.language);
  const overlap = reviewOverlapSummary(claim, t);
  const conflict =
    flagged || evidence?.rows.some(({ relation }) => relation.passage?.assessment === 'conflict');
  return (
    <Stack gap={0.75} minWidth={0}>
      <Typography
        component={evidence ? 'h2' : 'p'}
        fontWeight={700}
        fontSize={evidence ? 18 : 17}
        lineHeight={1.35}
      >
        {formatClaimStatement(claim, t, i18n.language)}
      </Typography>
      {comparator && (
        <Typography variant="body2" color="text.secondary">
          {comparator}
        </Typography>
      )}
      <Stack gap={0.25}>
        {evidence && (
          <Typography variant="body2" fontWeight={700}>
            {t('research.extractedCount', { count: claim.finding_count })} ·{' '}
            {t('research.sourceCount', { count: claim.source_count })}
          </Typography>
        )}
        {conflict ? (
          <>
            <Typography
              variant="body2"
              fontWeight={700}
              sx={{ borderLeft: 3, borderColor: 'warning.main', pl: 1 }}
            >
              {t('outcomes.conflict')}
            </Typography>
            {evidence && (
              <details>
                <summary style={{ cursor: 'pointer', paddingBlock: 10 }}>
                  {t('outcomes.raw')}
                </summary>
                <DirectionCounts claim={claim} evidence={evidence} />
              </details>
            )}
          </>
        ) : (
          <DirectionCounts claim={claim} evidence={evidence} />
        )}
      </Stack>
      {overlap && (
        <Typography variant="body2" color={opposed(claim) ? 'warning.main' : 'text.secondary'}>
          {overlap}
        </Typography>
      )}
      {opposed(claim) &&
        (!overlap || (claim.supporting_count > 0 && claim.contradicting_count > 0)) && (
          <Typography variant="body2" fontWeight={700} color="warning.main">
            {t('research.disputed')}
          </Typography>
        )}
    </Stack>
  );
}

export function DirectionCounts({ claim, evidence, compact }: Props & { compact?: boolean }) {
  const { t } = useTranslation();
  const results = evidence ? findings(evidence.rows) : [];
  const directions = [
    ['supports', 'outcomes.supports', claim.supporting_count],
    ['neutral', 'research.neutral', claim.neutral_count],
    ['contradicts', 'research.against', claim.contradicting_count],
  ] as const;
  return (
    <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
      {!evidence && !compact && (
        <Typography variant="body2">
          {t('research.sources')} <strong>{claim.source_count}</strong>
        </Typography>
      )}
      {directions.map(([direction, key, count]) => {
        if (compact && !count) return null;
        const first = results.find((row) => row.relation.direction === direction);
        const label = t(key) + ' ' + count;
        return evidence && first && count > 0 ? (
          <Link
            key={key}
            component="button"
            variant="body2"
            fontWeight={700}
            sx={{ minHeight: 44 }}
            aria-label={t('research.openFirst', { label })}
            onClick={() => evidence.open(first.relation.id)}
          >
            {label}
          </Link>
        ) : (
          <Typography key={key} variant="body2">
            {t(key)} <strong>{count}</strong>
          </Typography>
        );
      })}
    </Stack>
  );
}
