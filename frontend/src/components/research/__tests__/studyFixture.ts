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
  const reading = {
    entity_id: study.entity,
    claim_inferences: [...keys].map((claim_id) => ({
      claim_id,
      participants: [{ entity_id: study.entity, entity_slug: study.slug, role_type: 'condition' }],
      comparators: [],
      relation_ids: study.results.filter((r) => r.claim === claim_id).map((r) => r.relation),
    })),
    relations_by_kind: { findings: rows },
  } as unknown as InferenceRead;
  return {
    rows,
    reading,
    resolve: (params = '') =>
      studyReading(studyFor(study.slug, study.entity)!, reading, new URLSearchParams(params)),
  };
}
