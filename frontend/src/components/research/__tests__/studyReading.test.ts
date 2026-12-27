import { describe, expect, it } from 'vitest';
import type { InferenceRead } from '../../../types/inference';
import { studyReading, studyTopics } from '../studyReading';
import selections from '../studySelections.json';
import suite from '../studySelectionsSuite.json';
import suite2 from '../studySelectionsSuite2.json';
import suite3 from '../studySelectionsSuite3.json';
import suite4 from '../studySelectionsSuite4.json';
import suite5 from '../studySelectionsSuite5.json';
import suite6 from '../studySelectionsSuite6.json';
import suite7 from '../studySelectionsSuite7.json';
import suite8 from '../studySelectionsSuite8.json';

function fixture(study: ReturnType<typeof studyTopics>[number]) {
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
      relation_ids: study.results.filter((r) => r.claim === claim_id).map((r) => r.relation),
    })),
    relations_by_kind: { findings: rows },
  } as unknown as InferenceRead;
  return {
    rows,
    reading,
    resolve: (params = '') => studyReading(study.slug, reading, new URLSearchParams(params)),
  };
}

describe('Documentary selections', () => {
  it('keeps unique topics and the original six in order', () => {
    const topics = studyTopics();
    expect(new Set(topics.map((item) => item.slug)).size).toBe(22);
    expect(topics.slice(0, 6)).toEqual(selections.topics);
    expect(topics.find((item) => item.slug === 'chronic-migraine')?.results[1].i2).toBeNull();
    expect(topics.find((item) => item.results[0].pmid === '36506258')?.alerts).toHaveLength(2);
  });
  it.each(studyTopics())('preserves both findings and article blocks on $slug', (study) => {
    const { resolve } = fixture(study);
    expect(study.results).toHaveLength(2);
    expect(new Set(study.results.map((r) => r.relation)).size).toBe(2);
    for (const [index, pin] of study.results.entries()) {
      const pair = resolve('claim=' + pin.claim + '&relation=' + pin.relation);
      expect(pair && !pair.stale && pair.focus).toBe(index);
      expect(pair && !pair.stale && pair.study.compilation.outputSha256).toBe(
        [selections, suite, suite2, suite3, suite4, suite5, suite6, suite7, suite8].find((batch) =>
          batch.topics.some((topic) => topic.slug === study.slug),
        )?.outputSha256,
      );
      expect(pair && !pair.stale && pair.results[index].location.url).toBe(
        'https://pmc.ncbi.nlm.nih.gov/articles/' + pin.pmcid + '/#' + pin.block,
      );
    }
    expect(resolve('claim=' + study.results[0].claim + '&relation=unrelated')).toBeNull();
    for (const filter of [
      'care=referral',
      'published=other',
      'context=sleep',
      'work=1',
      'outcome=all',
    ])
      expect(resolve(filter)).toBeNull();
  });
  it('hides the entire synthesis if either result loses its source, revision or exact location', () => {
    const study = selections.topics[0];
    for (const index of [0, 1]) {
      for (const change of [
        { source_revision_id: 'new' },
        { relation_revision_id: 'new' },
        { ambiguous: true },
        { pmcid: 'PMC99' },
      ]) {
        const { rows, resolve } = fixture(study);
        Object.assign(rows[index].transcription_ref, change);
        expect(resolve()).toEqual({ stale: true });
      }
      for (const field of ['document_sha256', 'excerpt_sha256', 'block', 'position', 'column']) {
        const { rows, resolve } = fixture(study);
        Object.assign(rows[index].transcription_ref.article, {
          [field]: field.endsWith('sha256') ? 'a'.repeat(64) : 77,
        });
        expect(resolve()).toEqual({ stale: true });
      }
    }
  });
  it('never inserts the endometriosis question in a filtered fibromyalgia reading', () => {
    const study = suite5.topics.find((topic) => topic.slug === 'acupuncture')!;
    const { resolve } = fixture(study);
    const pin = study.results[0];
    expect(resolve('context=fibromyalgia')).toBeNull();
    expect(
      resolve('context=fibromyalgia&claim=' + pin.claim + '&relation=' + pin.relation),
    ).toBeNull();
  });
  it('rejects duplicate rows, missing claim membership and a changed finding direction', () => {
    const study = selections.topics[0];
    const a = fixture(study),
      b = fixture(study),
      c = fixture(study);
    a.rows.push(a.rows[0]);
    b.reading.claim_inferences![0].relation_ids = [];
    c.rows[0].direction = 'contradicts';
    for (const { resolve } of [a, b, c]) expect(resolve()).toEqual({ stale: true });
  });
});
