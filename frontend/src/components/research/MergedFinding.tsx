import { Alert } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { getExplanation } from '../../api/explanations';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { ClaimInference } from '../../types/inference';
import { ErrorCode, parseError } from '../../utils/errorHandler';
import { publicReadingParams } from './discoveryLinks';
import { ReadingState } from './ReadingState';

// A notebook entry identifies a relation, but the claim that groups it can
// change after an entity merge. Only the server can confirm that mapping.
export function MergedFinding({
  entity,
  previous,
  relation,
  matches,
}: {
  entity: string;
  previous: string;
  relation: string;
  matches: ClaimInference[];
}) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { hash, state } = useLocation();
  const request = useAsyncResource({
    deps: [entity, previous],
    load: async () => {
      try {
        return await getExplanation(entity, previous);
      } catch (error) {
        if (parseError(error).code !== ErrorCode.NOT_FOUND) throw error;
        return null;
      }
    },
  });
  if (request.loading || request.error) return <ReadingState request={request} />;

  const result = request.data;
  const current = result?.claim.claim_id;
  if (
    !result ||
    result.entity_id !== entity ||
    !current ||
    current === previous ||
    !result.claim.relation_ids.includes(relation) ||
    !result.source_chain.some((s) => s.relation_id === relation) ||
    !matches.some((c) => c.claim_id === current && c.relation_ids.includes(relation))
  ) {
    return <Alert severity="warning">{t('research.invalid')}</Alert>;
  }
  const next = publicReadingParams(params);
  next.set('claim', current);
  return <Navigate replace to={{ search: next.toString(), hash }} state={state} />;
}
