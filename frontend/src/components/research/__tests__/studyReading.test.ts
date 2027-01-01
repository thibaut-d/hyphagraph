import { describe, expect, it } from 'vitest';
import { matchingStudies } from '../physicianDiscovery';
import { fixture } from './studyFixture';
import { loadStudy, studyFlags, studyNotices, studyTopics as catalogue } from '../studyReading';
import { studyFor, studyTopics } from './allStudies';
import selections from '../studySelections.json';
import suite5 from '../studySelectionsSuite5.json';
import suite11 from '../studySelectionsSuite11.json';
import suite12 from '../studySelectionsSuite12.json';
import suite13 from '../studySelectionsSuite13.json';

// A direct link requires the intervention itself to be addressed in the cited passage.
const exerciseGuidance = new Map([
  ['sf-36-mental-component-score', 31],
  ['mental-health', 31],
  ['health-status', 31],
  ['resistance-exercise', 35],
  ['aerobic-plus-resistance-exercise', 35],
  ['maximal-strength', 35],
  ['physical-fitness', 35],
  ['six-minute-walk-test', 35],
  ['active-therapy-based-training', 35],
]);
const lowBackGuidance = new Map([
  ['mbr-work-conditioning', 'Réadaptation pluridisciplinaire'],
  ['mbr-behavioral', 'Réadaptation pluridisciplinaire'],
  ['mbr-education', 'Réadaptation pluridisciplinaire'],
  ['multidisciplinary-treatment', 'Réadaptation pluridisciplinaire'],
  ['multidisciplinary-biopsychosocial-rehabilitation', 'Réadaptation pluridisciplinaire'],
  ['adapted-physical-exercise', 'Activités physiques adaptées'],
  ['pain-neuroscience-education', 'Éducation à la neurophysiologie'],
  ['active-physical-therapy', 'Kinésithérapie'],
  ['spinal-manipulation', 'Techniques manuelles'],
  ['intra-articular-facet-joint-injection-of-active-substances', 'Infiltrations rachidiennes'],
]);

function expectedGuidance(slug: string) {
  const section = lowBackGuidance.get(slug);
  if (section)
    return {
      scope: 'direct',
      locator: expect.stringContaining(section),
      url: expect.stringMatching(/fm_lombalgie_v2_2\.pdf#page=[57]$/),
    };
  if (['vitamin-supplementation', 'vitamin-d', 'vitamin-e'].includes(slug))
    return {
      scope: 'direct',
      locator: expect.stringContaining('suppléments vitaminiques'),
      url: expect.stringMatching(
        /prise_en_charge_de_lendometriose_-_recommandations\.pdf#page=23$/,
      ),
    };
  const number = slug === 'low-dose-naltrexone' ? 85 : exerciseGuidance.get(slug);
  if (!number) return { scope: 'context' };
  const page = number === 85 ? 27 : number === 31 ? 16 : 17;
  return {
    scope: 'direct',
    source: 'Haute Autorité de santé (HAS)',
    locator: expect.stringContaining('R.' + number),
    url: expect.stringMatching(new RegExp('#page=' + page + '$')),
  };
}

describe('Documentary selections', () => {
  it.each([
    ['fibromyalgia', '31534469', '42577540', 'study.correction'],
    ['galcanezumab', '32006159', '33555421', 'study.correctionZhao'],
  ])('links the correction only to the matching review of %s', (slug, article, pmid, label) => {
    const topic = studyTopics().find((item) => item.slug === slug)!;
    const study = studyFor(topic.slug, topic.entity)!;
    expect(studyFlags(study).correction).toEqual({ slug, article, pmid, label });
    expect(studyFlags({ ...study, slug: 'other' }).correction).toBeUndefined();
    const changed = study.results.map((pin) => ({ ...pin, pmid: 'other' }));
    expect(studyFlags({ ...study, results: changed }).correction).toBeUndefined();
  });
  it('retains contradictory and shared estimates in their original context', () => {
    const topic = (slug: string) => studyTopics().find((it) => it.slug === slug)!;
    const transplant = topic('fecal-microbiota-transplantation');
    expect(transplant.alerts).toHaveLength(2);
    expect(transplant.alerts![1].fr).toMatch(/31 %.*32 %/);
    expect(transplant.alerts![1].en).toMatch(/31%.*32%/);
    for (const { slug } of suite11.topics) {
      expect(topic(slug).alerts![0].fr).toMatch(/témoins/i);
      expect(topic(slug).alerts![0].en).toMatch(/controls/i);
    }
    for (const { slug } of suite12.topics) {
      expect(topic(slug).alerts![0].fr).toContain('entre sous-groupes');
      expect(topic(slug).alerts![0].en).toContain('subgroup differences');
      expect(topic(slug).results.map((pin) => pin.i2)).toEqual([null, null]);
    }
    for (const [index, columns] of [
      [4, 4],
      [3, 3],
      [2, 2],
      [2, 3],
      [2, 3],
      [2, 4],
    ].entries()) {
      const { results } = topic(suite13.topics[index].slug);
      expect(results.map((pin) => pin.column)).toEqual(columns);
      expect(results.every((pin) => pin.block === 'table1-1759720X251329696')).toBe(true);
    }
  });
  it('indexes only the topic identity, question and batch, and rejects mismatched detail', async () => {
    const entries = catalogue();
    expect(entries).toHaveLength(studyTopics().length);
    expect(new Set(entries.map((t) => t.slug)).size).toBe(entries.length);
    // Only these two questions read the same record, since its duplicate was merged.
    const shared = entries.filter((a) => entries.some((b) => b !== a && b.entity === a.entity));
    expect(shared.map((t) => t.slug)).toEqual([
      'ibs-d',
      'diarrhea-predominant-irritable-bowel-syndrome',
    ]);
    for (const entry of entries)
      expect(Object.keys(entry).sort()).toEqual(['batch', 'entity', 'question', 'slug']);
    const first = entries[0];
    await expect(loadStudy({ ...first, entity: 'unrelated' })).rejects.toThrow('mismatch');
    await expect(
      loadStudy({ ...first, question: { ...first.question, en: 'different' } }),
    ).rejects.toThrow('mismatch');
    await expect(loadStudy({ ...first, batch: entries[entries.length - 1].batch })).rejects.toThrow(
      'mismatch',
    );
  });
  it('keeps the exact results, articles, anchors and contextual references across batches 0–33', () => {
    const studies = studyTopics().filter((_, i) => catalogue()[i].batch <= 33);
    expect(studies).toHaveLength(242);
    const pins = studies.flatMap((t) => t.results);
    expect(new Set(pins.map((pin) => pin.relation)).size).toBe(484);
    expect(new Set(pins.map((pin) => pin.pmid)).size).toBe(75);
    expect(new Set(pins.map((pin) => pin.pmcid + '#' + pin.block)).size).toBe(164);
    for (const study of studies.slice(42)) {
      const entries = study.guidance.entries.filter((e) => e.slug === study.slug);
      expect(entries).toMatchObject([expectedGuidance(study.slug)]);
      if (catalogue().find((t) => t.slug === study.slug)?.batch === 24) {
        expect(entries[0].locator).toBe('CG61 · p. 12 · 1.1.1.4');
        expect(entries[0].url).toMatch(/#page=12$/);
      }
    }
  });
  it.each(['fr', 'en'] as const)(
    'shows each caution once per section while keeping every flag (%s)',
    (lang) => {
      const added = studyTopics().filter(
        (_, i) => catalogue()[i].batch >= 14 && catalogue()[i].batch <= 33,
      );
      expect(added.flatMap((study) => study.alerts ?? [])).toHaveLength(208);
      for (const study of added) {
        expect(studyFlags(study).flagged).toBe(true);
        const notices = studyNotices(study, lang);
        expect(notices[0]).toBe(study.limits[lang]);
        for (const alert of study.alerts!)
          expect(notices.filter((text) => text === alert[lang])).toHaveLength(1);
      }
      const discordant = added.find((study) => study.slug === 'pain-response')!;
      expect(studyFlags(discordant).correction).toBeUndefined();
      expect(studyNotices(discordant, lang)).toEqual([expect.stringContaining('32364348')]);
      const alert = { fr: discordant.limits.fr, en: 'A different caution' };
      const changed = { ...discordant, alerts: [alert] };
      expect(studyNotices(changed, lang)).toHaveLength(lang === 'fr' ? 1 : 2);
    },
  );
  it.each([
    {
      last: 53,
      size: 442,
      articles: 127,
      blocks: 307,
      snapshots: 30,
      candidates: 370,
      alerts: 212,
    },
    {
      last: 73,
      size: 642,
      articles: 275,
      blocks: 545,
      snapshots: 140,
      candidates: 260,
      alerts: 220,
    },
  ])('keeps the readings and their origins through batch $last', (expected) => {
    const entries = catalogue().filter((item) => item.batch <= expected.last);
    expect(new Set(entries.map((t) => t.batch)).size).toBe(expected.last + 1);
    expect(entries).toHaveLength(expected.size);
    const studies = studyTopics().slice(0, entries.length);
    const pins = studies.flatMap((t) => t.results);
    expect(new Set(pins.map((pin) => pin.relation)).size).toBe(expected.size * 2);
    expect(new Set(pins.map((pin) => pin.pmid)).size).toBe(expected.articles);
    expect(new Set(pins.map((pin) => pin.pmcid + '#' + pin.block)).size).toBe(expected.blocks);
    const added = studies.filter((_, i) => entries[i].batch > expected.last - 20);
    expect(added).toHaveLength(200);
    const newPins = added.flatMap((s) => s.results);
    expect(newPins.filter((pin) => pin.anchorOrigin === 'snapshot')).toHaveLength(
      expected.snapshots,
    );
    expect(newPins.filter((pin) => pin.anchorOrigin === 'local_jats_numeric_match')).toHaveLength(
      expected.candidates,
    );
    expect(added.flatMap((s) => s.alerts ?? [])).toHaveLength(expected.alerts);
    for (const study of added) {
      expect(study.guidance.entries.filter((e) => e.slug === study.slug)).toMatchObject([
        expectedGuidance(study.slug),
      ]);
      expect(studyFlags(study).flagged).toBe(true);
      for (const lang of ['fr', 'en'] as const) {
        const notices = studyNotices(study, lang);
        expect(notices.join(' ').split(study.limits[lang])).toHaveLength(2);
        for (const alert of study.alerts!)
          expect(notices.filter((text) => text.includes(alert[lang]))).toHaveLength(1);
      }
    }
  });
  it('keeps unique topics and the original six in order', () => {
    const topics = studyTopics().filter((_, i) => catalogue()[i].batch <= 13);
    expect(topics).toHaveLength(42);
    expect(new Set(topics.map((item) => item.slug)).size).toBe(42);
    expect(new Set(topics.map((item) => item.entity)).size).toBe(42);
    const pins = topics.flatMap((item) => item.results);
    expect(new Set(pins.map((r) => r.relation)).size).toBe(84);
    expect(new Set(pins.map((r) => r.pmid)).size).toBe(30);
    expect(topics.slice(0, 6)).toMatchObject(selections.topics);
    expect(topics.find((item) => item.slug === 'chronic-migraine')?.results[1].i2).toBeNull();
    expect(topics.find((item) => item.results[0].pmid === '36506258')?.alerts).toHaveLength(2);
  });
  it.each([true, false])('keeps POMI populations separate (physician=%s)', (physician) => {
    const oncology = 'opioid-misuse',
      primary = 'prescription-opioid-misuse-index',
      clinic = 'pomi-5f';
    const find = (text: string, ids: string[] = []) =>
      matchingStudies(text, ids, physician).map((s) => s.slug);
    expect(find('POMI')).toEqual([oncology, primary, clinic]);
    for (const query of [
      'POMI cancer',
      'POMI oncology',
      'cancer POMI',
      'POMI cancérologie',
      'POMI cancer Authier',
    ]) {
      expect(find(query)).toEqual([oncology]);
      expect(
        find(
          query,
          studyTopics()
            .filter((s) => s.slug === clinic)
            .map((s) => s.entity),
        ),
      ).toEqual([oncology]);
    }
    for (const query of [
      'POMI hors cancer',
      'POMI non-cancer',
      'noncancer POMI',
      'POMI without cancer',
      'POMI sans cancer',
    ]) {
      expect(find(query)).toEqual([primary, clinic]);
    }
    expect(find('POMI non-cancer primary care')).toEqual([primary]);
    expect(find('POMI hors cancer centre douleur')).toEqual([clinic]);
    expect(find('POMI cancer pain clinic')).toEqual([]);
    expect(find('POMI non cancéreuse')).toEqual([clinic]);
    expect(find('POMI non cancéreuses')).toEqual([clinic]);
    expect(find('POMI non-cancer pain')).toEqual([clinic]);
    expect(find('POMI non cancéreuse soins primaires')).toEqual([]);
    expect(find('POMI without active cancer')).toEqual([primary]);
    expect(find('POMI sans cancer actif')).toEqual([primary]);
    expect(find('POMI without active cancer pain clinic')).toEqual([]);
    expect(find('POMI hors cancer soins primaires')).toEqual([primary]);
    expect(find('POMI noncancer primary care')).toEqual([primary]);
    expect(find('POMI centre douleur')).toEqual([clinic]);
    expect(find('POMI soins primaires')).toEqual([primary]);
    expect(find('POMI cancer centre douleur')).toEqual([]);
    for (const s of studyTopics().filter((s) => [oncology, primary, clinic].includes(s.slug))) {
      for (const title of Object.values(s.question)) expect(find(title)).toEqual([s.slug]);
    }
  });
  it('finds publication batches without changing prior origins', () => {
    const studies = studyTopics();
    const original = studies.filter((_, i) => catalogue()[i].batch === 74);
    const added = studies.filter((_, i) => catalogue()[i].batch === 75);
    expect(original).toHaveLength(8);
    expect(added).toHaveLength(4);
    const latest = studies.filter((_, i) => catalogue()[i].batch === 76);
    expect(latest).toHaveLength(6);
    const prescribing = studies.filter((_, i) => catalogue()[i].batch === 77);
    expect(prescribing).toHaveLength(8);
    const pairs = [...original, ...added, ...latest, ...prescribing];
    expect(
      studies.filter((s) => s.results.every((pin) => pin.anchorOrigin !== 'publication_passage')),
    ).toHaveLength(642);
    for (const physician of [true, false]) {
      expect(matchingStudies('Authier', [], physician).map((item) => item.slug)).toEqual(
        pairs.map((item) => item.slug),
      );
    }
    const pins = pairs.flatMap((s) => s.results);
    expect(pins).toHaveLength(52);
    const newPins = prescribing.flatMap((study) => study.results);
    expect(new Set(newPins.map((pin) => pin.claim)).size).toBe(16);
    expect(new Set(newPins.map((pin) => pin.pmid)).size).toBe(8);
    expect(newPins.filter((pin) => !pin.pmcid && pin.block === 'abstract')).toHaveLength(12);
    const earlier = [...original, ...added].flatMap((study) => study.results);
    expect(new Set(earlier.map((pin) => pin.relation)).size).toBe(24);
    expect(new Set(earlier.map((pin) => pin.claim)).size).toBe(21);
    expect(earlier.filter((pin) => !pin.pmcid && pin.block === 'abstract')).toHaveLength(9);
    const prior = original.flatMap((s) => s.results);
    expect(new Set(prior.map((pin) => pin.claim)).size).toBe(14);
    expect(prior.filter((pin) => !pin.pmcid && pin.block === 'abstract')).toHaveLength(5);
    expect(new Set(pins.map((pin) => pin.relation)).size).toBe(52);
    expect(new Set(pins.map((pin) => pin.claim)).size).toBe(49);
    expect(pins.filter((pin) => !pin.pmcid && pin.block === 'abstract')).toHaveLength(29);
    for (const pin of pins) {
      expect(pin.anchorOrigin).toBe('publication_passage');
      expect(pin.doi).toMatch(/^10[.]/);
      expect(pin.start).toBeGreaterThanOrEqual(0);
      expect(pin.sourceRevision).toBeTruthy();
      expect(pin.revision).toBeTruthy();
      expect(pin.excerpt).toMatch(/^[a-f0-9]{64}$/);
      expect(pin.document).toMatch(/^[a-f0-9]{64}$/);
    }
    for (const study of pairs) {
      expect(study.results).toHaveLength(2);
      expect(study.compilation.outputSha256).toBe(study.guidance.compilationSha256);
      for (const lang of ['fr', 'en'] as const) {
        expect(study.results[0].label?.[lang]).toBeTruthy();
        expect(study.results[1].label?.[lang]).toBeTruthy();
        expect(study.results[0].label?.[lang]).not.toBe(study.results[1].label?.[lang]);
      }
    }
  });
  it('keeps the two fibromyalgia genetics studies and their disagreements side by side', () => {
    const studies = studyTopics().filter((_, i) => catalogue()[i].batch === 78);
    expect(studies).toHaveLength(6);
    const authors = (slug: string) =>
      studies.find((study) => study.slug === slug)!.results.map((pin) => pin.author);
    for (const slug of [
      'major-histocompatibility-complex',
      'genetic-correlation',
      'post-traumatic-stress-disorder',
      'heritability',
    ])
      expect(authors(slug), slug).toEqual(['Kerrebijn', 'Bright']);
    const pins = studies.flatMap((study) => study.results);
    expect(new Set(pins.map((pin) => pin.relation)).size).toBe(12);
    for (const pin of pins) expect(pin.anchorOrigin).toBe('publication_passage');
    const mhc = studies.find((study) => study.slug === 'major-histocompatibility-complex')!;
    expect(mhc.results.map((pin) => pin.direction)).toEqual(['neutral', 'supports']);
    // The common exon 58 variant must never read as the Huntington repeat expansion.
    const htt = studies.find((study) => study.slug === 'htt-rs149109767')!;
    expect(htt.answer.fr).toMatch(/^Non\..*exon 58.*exon 1\./);
    expect(htt.answer.en).toMatch(/^No\..*exon 58.*exon 1\./);
  });
  it('keeps family and accident findings apart from proof of cause', () => {
    const studies = studyTopics().filter((_, i) => catalogue()[i].batch === 79);
    expect(studies.map((study) => study.slug)).toEqual([
      'family-history-of-fibromyalgia',
      'motor-vehicle-accident',
    ]);
    for (const pin of studies.flatMap((study) => study.results))
      expect(pin.anchorOrigin).toBe('publication_passage');
    // The adult study gives no figure for road accidents and stays uncertain.
    expect(studies[1].results.map((pin) => pin.direction)).toEqual(['supports', 'neutral']);
    // Both accident studies measured chronic widespread pain, not fibromyalgia.
    expect(studies[1].question.fr).not.toMatch(/fibromyalgie/i);
    expect(studies[1].limits.fr).toMatch(/non sur la fibromyalgie diagnostiquée/);
  });
  it('distinguishes overlapping claims and different thresholds in the new publications', () => {
    const studies = studyTopics();
    const results = (slug: string) => studies.find((study) => study.slug === slug)!.results;
    const [incidence, prevalence] = results('high-dosage-buprenorphine');
    expect(incidence.claim).toBe(prevalence.claim);
    expect(incidence.source).not.toBe(prevalence.source);
    expect(incidence.excerpt).not.toBe(prevalence.excerpt);
    const [disorder, risk] = results('chronic-cancer-pain');
    expect(disorder.document).toBe(risk.document);
    expect(disorder.start).not.toBe(risk.start);
    expect([disorder.i2, risk.i2]).toEqual([97.8, 88.7]);
    expect(risk.relation).toBe('97282e0e-9112-47a3-98a6-581c5e633e59');
    const [two, one] = results('sickle-cell-disease');
    expect(two.source).toBe(one.source);
    expect([two.block, one.block]).toEqual(['Sec14', 'Sec17']);
    expect(studies.some(({ slug }) => slug === 'urine-drug-testing')).toBe(false);
  });
  it('pins adherence to the Kerckhove cohort and each paediatric drug to its own table row', () => {
    const studies = studyTopics();
    const [overall, group] = studies.find((s) => s.slug === 'mhealth-app-adherence')!.results;
    expect(overall.claim).toBe('7663027ec359989d');
    expect(overall.relation).toBe('5b97fe1c-8f93-4342-9409-495ec48dd56a');
    expect([overall.pmid, group.pmid]).toEqual(['35234654', '35234654']);
    expect([overall.block, group.block]).toEqual(['sec19', 'sec20']);
    const drugs = studies.find((s) => s.slug === 'children')!.results;
    expect(drugs.map((pin) => [pin.pmid, pin.block, pin.position, pin.column])).toEqual([
      ['34948923', 'ijerph-18-13316-t001', 12, 7],
      ['34948923', 'ijerph-18-13316-t001', 15, 7],
    ]);
  });
  it('pins the buprenorphine comparisons and separates the two overdose studies', () => {
    const studies = studyTopics();
    const results = (slug: string) => studies.find((study) => study.slug === slug)!.results;
    const morphine = results('morphine-sulfate');
    expect(morphine.map((pin) => pin.relation)).toEqual([
      '0c376427-3185-42f3-a98a-5c024295b1ae',
      '0eaf6e1d-3a2d-45cf-b80f-ed311d7b69be',
    ]);
    for (const result of morphine) {
      expect(result.pmid).toBe('31389036');
      expect(result.label?.fr).toContain('buprénorphine');
      expect(result.label?.en).toContain('buprenorphine');
    }
    const coprescribing = results('opioid-overdose');
    for (const result of coprescribing) {
      expect(result.pmid).toBe('35845444');
      expect(result.block).toBe('sec17');
      expect(result.position).toBe(4);
    }
    const opioids = results('opioid-analgesic-prescription');
    expect(opioids.map((pin) => [pin.block, pin.position])).toEqual([
      ['sec12', 1],
      ['sec12', 1],
    ]);
    expect(opioids[0].start).not.toBe(opioids[1].start);
  });
  // This fixture represents transcription blocks. Direct passages use the publication tests.
  it.each(studyTopics().filter((_, i) => catalogue()[i].batch <= 73))(
    'preserves both findings and article blocks on $slug',
    (study) => {
      const { resolve } = fixture(study);
      expect(study.results).toHaveLength(2);
      expect(new Set(study.results.map((r) => r.relation)).size).toBe(2);
      for (const [index, pin] of study.results.entries()) {
        const pair = resolve('claim=' + pin.claim + '&relation=' + pin.relation);
        expect(pair && !pair.stale && pair.focus).toBe(index);
        expect(pair && !pair.stale && pair.study.compilation.outputSha256).toBe(
          study.guidance.compilationSha256,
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
    },
  );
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
