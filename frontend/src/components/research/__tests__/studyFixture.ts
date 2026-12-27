import type { InferenceRead } from '../../../types/inference';
import { studyReading, type Topic } from '../studyReading';
import { studyFor } from './allStudies';
export function fixture(study: Topic) {
  const keys = new Set(study.results.map((r) => r.claim));
  const rows = study.results.map((pin) => ({
    id: pin.relation,
    source_id: pin.source,
    status: 'confirmed',
    direction: pin.direction,
    roles: [{ relation_revision_id: pin.revision }],
    created_with_llm: 'fixture',
    evidence_context: { assertion_text: 'sample' },
    transcription_ref: {
      pmid: pin.pmid,
      pmcid: pin.pmcid,
      line: 1,
      source_revision_id: pin.sourceRevision,
      relation_revision_id: pin.revision,
      article: {
        kind: 'row',
        block: pin.block,
        position: pin.position,
        column: pin.column,
        document_sha256: pin.document,
        excerpt_sha256: pin.excerpt,
        start: 0,
        note_start: 0,
        length: 6,
        excerpt: 'sample',
      },
    },
  }));
  // Synthetic short text, with the SHA-256 of JSON.stringify("sample").
  // Verify the actual Web Crypto and bounds separately in candidate tests.
  const hash = 'efaa9d1b2193174ba24d21a8594b9f7a3fac82944b6327067cc1003b6d101e0b';
  const findings = study.results.some((pin) => pin.anchorOrigin === 'local_jats_numeric_match')
    ? rows.map((row, index) => {
        const pin = study.results[index];
        if (pin.anchorOrigin !== 'local_jats_numeric_match') return row;
        const { article, ...ref } = row.transcription_ref;
        return {
          ...row,
          transcription_ref: {
            ...ref,
            article_candidate: {
              kind: pin.contextKind,
              block: pin.block,
              position: pin.position,
              column: null,
              excerpt: article.excerpt,
              excerpt_sha256: hash,
              context_sha256: pin.excerpt,
              document_sha256: pin.document,
              start: pin.contextStart,
              length: article.length,
              status: 'candidate',
              model: 'fixture',
              checked_on: '2026-12-27',
              human_reviewed: false,
            },
          },
        };
      })
    : rows;
  const reading = {
    entity_id: study.entity,
    claim_inferences: [...keys].map((claim_id) => ({
      claim_id,
      participants: [{ entity_id: study.entity, entity_slug: study.slug, role_type: 'condition' }],
      comparators: [],
      relation_ids: study.results.filter((r) => r.claim === claim_id).map((r) => r.relation),
    })),
    relations_by_kind: { findings },
  } as unknown as InferenceRead;
  return {
    rows,
    reading,
    resolve: (params = '') =>
      studyReading(
        studyFor(study.slug, study.entity)!,
        reading,
        new URLSearchParams(params),
        new Map([['sample', hash]]),
      ),
  };
}
