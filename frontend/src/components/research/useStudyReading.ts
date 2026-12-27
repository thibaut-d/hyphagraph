import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { InferenceRead } from '../../types/inference';
import { excerptDigests, studyReading, type StudyDetail, type StudyReading } from './studyReading';

export function useStudyReading(
  study: StudyDetail | null,
  reading: InferenceRead,
  params: URLSearchParams,
): StudyReading {
  const verify = study?.results.some((pin) => pin.anchorOrigin === 'local_jats_numeric_match');
  const check = useAsyncResource({
    enabled: !!verify,
    deps: [study, reading],
    load: async () => ({ study, reading, digests: await excerptDigests(study!, reading) }),
  });
  if (verify) {
    if (check.error) return { stale: true, verificationFailed: true } as const;
    if (check.loading || check.data?.study !== study || check.data?.reading !== reading)
      return null;
  }
  return studyReading(study, reading, params, check.data?.digests);
}
