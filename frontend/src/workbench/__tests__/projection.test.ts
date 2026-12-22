import { describe, it, expect } from 'vitest';
import { mockWorkbench } from '../fixtures';
import { costPerMillion, focusMeasure, measurement } from '../measurements';
import { evidenceScopes, readingModes, switchReading, initialSelection, eligible } from '../model';
import { project, canEnclose, layoutMembers, participants } from '../projection';
import { sharedChoice, outlinesFor } from '../overlap';
import { packageFor, prepareFile, renderCypher } from '../interchange';
import { sharedAxis, publications } from '../evidence';
import { reportCoverage, reportSets, reportFocus, normalizeReportFocus } from '../reportSets';
import { outcomeTrace } from '../outcomeTrace';
import { reviewRows } from '../reviewCase';
import { briefAdditions, briefTarget, impactLabel, planBriefChange } from '../briefImpact';
import type { Revision } from '../model';
import en from '../../i18n/workbench/en.json';
import fr from '../../i18n/workbench/fr.json';

const text = (key: string) => en[key as keyof typeof en];
describe('Workbench simulation', () => {
  it('binds the source inspection to the two analyses without exporting the held extraction', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((item) => item.key === 'acupuncture')!;
    const map = q.reviewMap!;
    const sample = map.sample!;
    expect(sample.pair.map((ref) => ref.assertion)).toEqual(map.analyses.map((a) => a.assertion));
    for (const ref of sample.pair) {
      expect(q.assertions.find((a) => a.id === ref.assertion)?.source.id).toBe(ref.sourceId);
    }
    const { shared } = reportCoverage(map.analyses);
    expect(shared).toHaveLength(4);
    expect(
      shared
        .find((item) => item.report.pmid === sample.shared.pmid)
        ?.occurrences.map((o) => o.row.control),
    ).toEqual([71, 22]);
    expect(publications(q)).toHaveLength(3);
    const selection = initialSelection(q);
    const file = packageFor(
      { q, corpus, selection, evidenceScope: 'allEvidence' },
      'en',
      text,
      true,
    );
    const encoded = JSON.stringify(file);
    for (const field of [
      sample.held.pmid,
      sample.held.revision,
      sample.held.relation,
      sample.held.assertion,
      sample.held.excerpt,
    ])
      expect(encoded).not.toContain(field);
    for (const k of [sample.held.gap, sample.held.check, sample.held.locator]) {
      expect(text(k)).toBeTruthy();
      expect(fr[k as keyof typeof fr]).toBeTruthy();
    }
  });
  it('keeps paired measurements scoped to the protocol without pooling or implicit approval', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((q) => q.key === 'image-classification')!;
    const s = initialSelection(q);
    const file = (focus: string) =>
      packageFor(
        { q, corpus, evidenceScope: 'allEvidence', selection: { ...s, focus } },
        'en',
        text,
        true,
      );
    const gpu = file('B1');
    expect(gpu).toEqual(file('B2'));
    expect(gpu.manifest).toMatchObject({
      snapshot: 'Vision-18A',
      nodes: 5,
      links: 4,
      sourceCount: 1,
      omitted: ['B3', 'B4', 'B5', 'B6', 'B7', 'B8'],
    });
    expect(gpu.relationships.slice(2)).toMatchObject([
      {
        value_a: 38.1,
        value_b: 35.6,
        hardware: 'NVIDIA V100',
        batch_size: 128,
        metric: 'latency',
        prefer: 'lower',
      },
      {
        value_a: 13.4,
        value_b: 35.1,
        hardware: 'TPU v3',
        batch_size: 128,
        metric: 'latency',
        prefer: 'lower',
      },
    ]);
    expect(participants(q, 'B2').map((t) => t.name)).toEqual([
      'efficientNet',
      'resNet',
      'latencyLabel',
      'visionTpu',
    ]);
    expect(focusMeasure(q, { ...s, focus: 'B2' }, 'latency').focus).toBe('B2');
    const accuracy = file(focusMeasure(q, s, 'top1').focus);
    expect(accuracy.manifest).toMatchObject({
      nodes: 7,
      links: 6,
      sourceCount: 4,
      omitted: ['B1', 'B2', 'B3', 'B8'],
    });
    expect(accuracy.relationships.slice(2)).toMatchObject([
      { origin: 'cited', value_a: 77.3, value_b: 76, prefer: 'higher' },
      { origin: 'reported', value_a: 79.3, value_b: 81 },
      { origin: 'registry', split: 'validation', value_a: 76.542, value_b: 76.156 },
      { origin: 'registry', split: 'Matched Frequency', value_a: 63.54, value_b: 63.19 },
    ]);
    const { versions, preprocessing } = measurement(q, 'B6').observation;
    expect(versions).toHaveLength(2);
    expect(preprocessing![0]).not.toBe(preprocessing![1]);
    expect(measurement(q, 'B7').observation).toMatchObject({ versions, preprocessing });
    expect(renderCypher(accuracy)).toContain('tf_efficientnet_b0.in1k');
    expect(renderCypher(accuracy)).not.toMatch(/certainty:|grade:|batch_size:/);
    expect(project(q, 'approvedOnly', s).nodes).toEqual([]);
    const partial = structuredClone(q);
    partial.assertions[1].policy.allEvidence = { status: 'hold', reason: 'independentCheck' };
    expect(project(partial, 'allEvidence', s).nodes).toEqual([]);
    expect(() => measurement(q, 'missing')).toThrow();
  });
  it('keeps assumed hourly cost out of paired evidence and rejects invalid scenarios', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((q) => q.series)!;
    const selection = { ...initialSelection(q), focus: 'B3' };
    const inputs = { q, corpus, selection, evidenceScope: 'allEvidence' } as const;
    const before = packageFor(inputs, 'en', text, true);
    const { observation } = measurement(q, 'B3');
    expect(observation.batch).toBeUndefined();
    expect(costPerMillion(3.6, observation.values[0])).toBeCloseTo(0.19562, 5);
    expect(costPerMillion(0, 1)).toBe(0);
    expect(() => costPerMillion(NaN, 100)).toThrow();
    expect(() => costPerMillion(-1, 100)).toThrow();
    expect(() => costPerMillion(1, 0)).toThrow();
    expect(packageFor(inputs, 'en', text, true)).toEqual(before);
    expect(before.relationships[2]).toMatchObject({
      metric: 'throughput',
      unit: 'imagesSecond',
      value_a: 5112,
      value_b: 2819,
    });
    expect(renderCypher(before)).not.toMatch(/0\.1956|hourly_rate|batch_size/);
  });
  it('requires an explicit practitioner preview and restores the exact previous note on undo', () => {
    const text = { text: 'Précision', lang: 'fr' } as const;
    const correction = planBriefChange(undefined, 'correct', text);
    expect(impactLabel(correction)).toBe('impactAdded');
    expect(planBriefChange(correction, 'defer').after).toEqual(text);
    expect(impactLabel(planBriefChange(correction, 'defer'))).toBe('impactSame');
    for (const action of ['correct', 'accept', 'add', 'keep', 'reject'] as const) {
      const removal = planBriefChange(correction, action);
      expect(impactLabel(removal)).toBe('impactRemoved');
      expect(planBriefChange(removal, 'undo').after).toEqual(text);
    }
    const newer = planBriefChange(correction, 'correct', { text: 'Revised', lang: 'en' });
    expect(impactLabel(newer)).toBe('impactReplaced');
    expect(planBriefChange(newer, 'undo').after).toEqual(text);
    expect(planBriefChange(correction, 'undo').after).toBeUndefined();
  });
  it('scopes the practitioner preview to mapped evidence, preserving context and unrelated changes', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((q) => q.key === 'acupuncture')!;
    const snapshot = JSON.stringify(q);
    const events: Revision[] = ['AC9', 'AC8', 'AC5', 'AC3'].map((id, i) => ({
      sequence: i + 1,
      id,
      action: 'correct',
      at: '2026-12-18T10:00:00Z',
      actor: 'SIM-01',
      verified: true,
      evidenceScope: 'allEvidence',
      reason: 'Checked',
      briefChange: planBriefChange(undefined, 'correct', { text: id, lang: 'fr' }),
    }));
    const included = briefAdditions(q, events, 'allEvidence');
    expect(included.map((a) => a.wording.text)).toEqual(['AC9', 'AC5', 'AC8']);
    expect(included[2].target.context?.id).toBe('AC7');
    for (const a of included) {
      for (const key of [a.target.example, a.target.qualifier, a.target.context?.note]) {
        if (key) {
          expect(text(key)).toBeTruthy();
          expect(fr[key as keyof typeof fr]).toBeTruthy();
        }
      }
    }
    const pending = { id: 'AC9', change: planBriefChange(events[0].briefChange, 'undo') };
    expect(briefAdditions(q, events, 'allEvidence', pending)).toEqual(included.slice(1));
    expect(briefAdditions(q, events, 'approvedOnly')).toEqual([]);
    expect(briefTarget(q, 'AC3', 'allEvidence')).toBeUndefined();
    expect(JSON.stringify(q)).toBe(snapshot);
  });
  it('partitions the frozen acupuncture readings and counts R-only coverage separately', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((item) => item.key === 'acupuncture')!;
    const review = q.draftReview!;
    const rows = reviewRows(q, review, 'allEvidence');
    expect(rows.manual.map((r) => r.item.id)).toEqual([
      'AC1',
      'AC2',
      'AC3',
      'AC4',
      'AC6',
      'AC7',
      'AC9',
    ]);
    expect(rows.differences[0].item).toMatchObject({ id: 'AC9', critical: true, fault: true });
    expect(rows.agreements.map((r) => r.item.id)).toEqual(['AC1', 'AC4']);
    const compared = [...rows.differences, ...rows.agreements];
    expect(compared).toHaveLength(8);
    expect(new Set(compared.map((r) => r.item.match)).size).toBe(6);
    expect(rows.omissions).toHaveLength(1);
    expect(rows.omissions[0].item).toMatchObject({ id: 'AC5', reference: 'sleepReading' });
    expect([...compared, ...rows.omissions].map((r) => r.item.id).sort()).toEqual(
      q.assertions.map((a) => a.id).sort(),
    );
    for (const { item, source, estimate } of [...compared, ...rows.omissions]) {
      const a = q.assertions.find((a) => a.id === item.id)!;
      expect(source).toBe(a.source);
      expect(estimate).toBe(a.estimate);
      expect(Boolean(item.human)).toBe(!['machineOnly', 'gap'].includes(item.match));
      expect(Boolean(item.machine)).toBe(!['humanOnly', 'gap'].includes(item.match));
      for (const key of [
        item.human,
        item.machine,
        item.explanation,
        item.reference,
        'case' + item.match,
      ]) {
        if (key) {
          expect(text(key)).toBeTruthy();
          expect(fr[key as keyof typeof fr]).toBeTruthy();
        }
      }
    }
    expect(reviewRows(q, review, 'approvedOnly')).toEqual({
      manual: [],
      agreements: [],
      differences: [],
      omissions: [],
      excluded: 9,
    });
  });
  it('traces outcome wording to its window, other outcomes and shared PMIDs without assuming full coverage', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((q) => q.key === 'acupuncture')!;
    const map = q.reviewMap!;
    const trace = (id: string) => outcomeTrace(q, map, id, 'allEvidence')!;
    const later = trace('AC8');
    expect(later).toEqual(trace('AC7'));
    expect(later.included.map((a) => a.id)).toEqual(['AC7', 'AC8']);
    expect(later.otherWindow.map((a) => a.id)).toEqual(['AC1', 'AC2', 'AC3']);
    expect(later.otherOutcome.map((a) => a.id)).toEqual(['AC4', 'AC5', 'AC6', 'AC9']);
    expect(later.shared).toMatchObject([{ report: { pmid: '16770975' }, ids: ['AC7', 'AC8'] }]);
    expect(later.unmapped).toEqual([]);
    expect(trace('AC1').shared).toHaveLength(4);
    expect(trace('AC1').unmapped).toEqual(['AC3']);
    expect(trace('AC9').unmapped).toEqual(['AC9']);
    expect(trace('AC9').otherOutcome).toHaveLength(8);
    expect(outcomeTrace(q, map, 'AC7', 'approvedOnly')).toBeNull();
    const filtered = {
      ...q,
      assertions: q.assertions.map((a) =>
        a.id === 'AC8'
          ? {
              ...a,
              policy: { ...a.policy, allEvidence: { status: 'hold' as const, reason: 'draft' } },
            }
          : a,
      ),
    };
    expect(outcomeTrace(filtered, map, 'AC7', 'allEvidence')).toBeNull();
    for (const g of map.groups) {
      expect(text(g.rationale)).toBeTruthy();
      expect(fr[g.rationale as keyof typeof fr]).toBeTruthy();
      const { included, otherWindow, otherOutcome } = trace(g.findings[0]);
      expect([...included, ...otherWindow, ...otherOutcome].map((a) => a.id).sort()).toEqual(
        q.assertions.map((a) => a.id).sort(),
      );
    }
  });
  it('counts shared publications within selected analyses without adding trials or weighting assertions', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((item) => item.key === 'acupuncture')!;
    const map = q.reviewMap!;
    const [a, b] = map.analyses;
    const c = map.overlapRoster!;
    const all = reportCoverage([a, b, c]);
    expect(all.uses).toBe(27);
    expect(all.repeats).toBe(14);
    expect(all.articles).toHaveLength(13);
    expect(all.shared).toHaveLength(10);
    expect(all.common.map((item) => item.report.author).sort()).toEqual([
      'Assefi',
      'Deluze',
      'Harris',
      'Martin',
    ]);
    expect(all.different.map((item) => item.key).sort()).toEqual([
      'PMID:15998750',
      'PMID:16131290',
      'PMID:26879181',
    ]);
    expect(c.rows.reduce(([i, j], row) => [i + row.intervention, j + row.control], [0, 0])).toEqual(
      [334, 381],
    );
    expect(
      [reportCoverage([a, b]), reportCoverage([a, c]), reportCoverage([b, c])].map((result) => [
        result.shared.length,
        result.articles.length,
      ]),
    ).toEqual([
      [4, 11],
      [5, 13],
      [9, 12],
    ]);
    expect(() => reportCoverage([a, a])).toThrow('distinct analysis');
    expect(() => reportCoverage([b, { ...c, rows: [...c.rows, c.rows[0]] }])).toThrow(
      'Repeated publication',
    );
    expect(() => reportCoverage([b, { ...c, rows: [] }])).toThrow('Missing publication');
    expect(map.groups[0].findings).toEqual(['AC1', 'AC2', 'AC3']);
  });
  it('separates the five clinical roles from the papers and checks report membership on refocus', async () => {
    const { questions } = await mockWorkbench.load();
    const q = questions.find((item) => item.key === 'acupuncture')!;
    const map = q.reviewMap!;
    for (const a of q.assertions) {
      expect(participants(q, a.id).map((n) => n.name)).toEqual([
        'fibromyalgia',
        'adults',
        'acupuncture',
        'sham',
        a.estimate!.outcome,
      ]);
      for (const n of participants(q, a.id)) {
        expect(text(n.role)).toBeTruthy();
        expect(text(n.name)).toBeTruthy();
      }
    }
    const [first, shared, second] = reportSets(map);
    const s = {
      ...initialSelection(q),
      focus: 'AC2',
      reportId: shared.reports[0].pmid,
      participant: 'intensity',
      zoom: 1.2,
    };
    expect(reportFocus(map, s.focus, shared.reports[0]).focus).toBe('AC2');
    expect(reportFocus(map, s.focus, first.reports[0]).focus).toBe('AC1');
    expect(normalizeReportFocus(map, { ...s, focus: 'AC1' }).reportId).toBe(s.reportId);
    expect(
      normalizeReportFocus(map, { ...s, reportId: first.reports[0].pmid }).reportId,
    ).toBeUndefined();
    expect(normalizeReportFocus(map, { ...s, focus: 'AC3', compareReports: true })).toMatchObject({
      reportId: undefined,
      compareReports: false,
    });
    expect(normalizeReportFocus(map, { ...s, reportId: second.reports[0].pmid }).participant).toBe(
      'intensity',
    );
  });
  it('maps publication identity per analysis without deriving another observation or inheriting trials', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((q) => q.key === 'acupuncture')!;
    const map = q.reviewMap!;
    const sets = reportSets(map);
    expect(sets.map((g) => g.reports.length)).toEqual([2, 4, 5]);
    expect(sets[1].reports.map((r) => r.pmid)).toEqual([
      '15998750',
      '1477566',
      '16131290',
      '16770975',
    ]);
    expect(new Set(sets.flatMap((g) => g.reports.map((r) => r.pmid))).size).toBe(11);
    for (const analysis of map.analyses) {
      const estimate = q.assertions.find((a) => a.id === analysis.assertion)!.estimate!;
      expect(analysis.rows).toHaveLength(estimate.studies as number);
      expect(analysis.rows.reduce((s, r) => s + r.control + r.intervention, 0)).toEqual(
        estimate.participants,
      );
    }
    const inputs = {
      q,
      corpus,
      selection: initialSelection(q),
      evidenceScope: 'allEvidence' as const,
    };
    const data = packageFor(inputs, 'en', text, true);
    expect(data.manifest).toMatchObject({ sourceCount: 3, nodes: 9, links: 11 });
    expect(data.audit?.assertions[0].reports?.[0]).toEqual({
      pmid: '15998750',
      intervention: 25,
      control: 71,
    });
    expect(data.audit?.assertions[1].reports?.[0]).toEqual({
      pmid: '15998750',
      intervention: 21,
      control: 22,
    });
    expect(data.audit?.assertions[2].reports).toBeUndefined();
    expect(data.relationships.find((r) => r.id === 'junction-AC3')).not.toHaveProperty(
      'report_urls',
    );
    expect(renderCypher(data)).toContain('report_urls');
    expect(renderCypher(data)).toContain('overview_table_url');
    expect(
      renderCypher(packageFor({ ...inputs, evidenceScope: 'approvedOnly' }, 'en', text, true)),
    ).not.toContain('15998750');
  });
  it('preserves independent outcome units, parallel edges, reporting conflicts and selection boundaries', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((q) => q.key === 'acupuncture')!;
    const input = {
      corpus,
      q,
      evidenceScope: 'allEvidence' as const,
      selection: initialSelection(q),
    };
    const graph = packageFor(input, 'en', text, true);
    expect(new Set(graph.relationships.map((l) => l.id)).size).toBe(11);
    expect(graph.nodes.find((n) => n.id === 'laterPain')?.audit_refs).toEqual(['AC7-1', 'AC8-1']);
    expect(graph.relationships.find((l) => l.id === 'junction-AC9')).toMatchObject({
      unit: 'riskRatio',
      null_value: 1,
      study_count_status: 'conflicting',
      studies_in_text: 3,
      studies_in_table: 5,
      certainty_in_text: 'Low',
      certainty_in_table: 'Moderate',
      plot_rows: 6,
      plot_non_estimable: 3,
      plot_url: expect.stringContaining('#page=73'),
    });
    for (const g of q.reviewMap!.groups) {
      const selection = { ...input.selection, focus: g.findings[0], isolateOutcome: true };
      const isolated = packageFor({ ...input, selection }, 'en', text, true);
      expect(isolated.nodes.map((n) => n.id)).toEqual(['acupuncture', 'sham', 'junction', g.label]);
      expect(isolated.relationships).toHaveLength(2 + g.findings.length);
      expect(isolated.audit?.assertions.map((a) => a.id)).toEqual(
        g.findings.map((id) => id + '-1'),
      );
      expect(isolated.manifest.omitted).toHaveLength(9 - g.findings.length);
      expect(isolated.references.flatMap((r) => r.locators.map((l) => l.assertion)).sort()).toEqual(
        g.findings,
      );
      expect(
        isolated.nodes.every((n) =>
          n.audit_refs.every((r) => g.findings.includes(r.split('-')[0])),
        ),
      ).toBe(true);
      if (g.label !== 'intensity') {
        expect(renderCypher(isolated)).not.toContain('report_urls');
        expect(isolated.audit!.assertions.every((a) => a.reports === undefined)).toBe(true);
        expect(renderCypher(isolated)).not.toContain('Araya');
      }
    }
    const later = graph.relationships.find((l) => l.id === 'junction-AC8');
    expect(later).toMatchObject({
      report_coverage: 'bibliographic_only',
      bibliography_urls: ['26879181', '29220534', '16770975'].map(
        (id) => 'https://pubmed.ncbi.nlm.nih.gov/' + id + '/',
      ),
    });
    for (const [id, reports] of Object.entries(q.reviewMap!.bibliography)) {
      expect(reports?.length).toBe(q.assertions.find((a) => a.id === id)?.estimate!.studies);
    }
  });
  it('separates reading depth from eligibility and preserves the exact graph on return', async () => {
    const { questions } = await mockWorkbench.load();
    expect(readingModes).toEqual(['practitioner', 'researcher']);
    const s = {
      ...initialSelection(questions[0]),
      focus: 'R18',
      node: 'letter',
      reading: 'consensus' as const,
      zoom: 1.6,
      pins: ['R18'],
    };
    const card = switchReading(s, 'practitioner');
    expect(card.reading).toBe('card');
    expect(switchReading(card, 'researcher')).toMatchObject(s);
    expect(project(questions[0], 'approvedOnly', card).nodes).toHaveLength(0);
    expect(project(questions[0], 'allEvidence', card)).toEqual(
      project(questions[0], 'allEvidence', s),
    );
  });
  it('distinguishes jurisdiction, source language, pages and interface language', async () => {
    const corpus = await mockWorkbench.load();
    for (const q of corpus.questions.slice(0, 2)) {
      expect(publications(q)).toHaveLength(1);
      const data = packageFor(
        { q, corpus, evidenceScope: 'allEvidence', selection: initialSelection(q) },
        'en',
        text,
        false,
      );
      expect(data.manifest.sourceCount).toBe(1);
      expect(data.references[0]).toMatchObject({
        language: 'fr',
        publication: { jurisdiction: 'FR', issuer: 'Haute Autorité de santé (HAS)' },
      });
      expect(data.references[0].locators).toHaveLength(3);
      expect(renderCypher(data)).toContain('jurisdictions: ["FR"]');
    }
  });
  it('does not pool unlike outcomes, units, shared trials or partially admitted comparisons', async () => {
    const corpus = await mockWorkbench.load();
    const comparisons = corpus.questions.filter((q) => q.comparison);
    expect(comparisons).toHaveLength(3);
    for (const q of comparisons) {
      const estimates = q.assertions.map((a) => a.estimate!);
      expect(sharedAxis(estimates)).toBe(q.key === 'backPain' ? 20 : null);
      expect(project(q, 'approvedOnly', initialSelection(q)).nodes).toHaveLength(0);
      const partial = structuredClone(q);
      partial.assertions[1].policy.allEvidence = { status: 'hold', reason: 'overlapHeld' };
      expect(project(partial, 'allEvidence', initialSelection(partial)).nodes).toHaveLength(0);
      const data = packageFor(
        { q, corpus, evidenceScope: 'allEvidence', selection: initialSelection(q) },
        'en',
        text,
        true,
      );
      expect(data.manifest.sourceCount).toBe(q.key === 'acupuncture' ? 3 : 1);
      expect(data.references.every((r) => r.publication?.jurisdiction === null)).toBe(true);
      const links = data.relationships
        .filter((r) => r.from_id === 'junction')
        .filter((r) => 'estimate' in r);
      expect(links.map((l) => l.estimate)).toEqual(estimates.map((e) => e.value));
      expect(
        data.relationships
          .filter((r) => r.to_id === 'junction')
          .every((r) => r.audit_refs.length === estimates.length && !('estimate' in r)),
      ).toBe(true);
      expect(links.every((l) => l.pooling === 'none')).toBe(true);
      if (q.key === 'acupuncture') {
        expect(links.map((l) => l.unit)).toEqual([
          'standardDeviations',
          'centimetres',
          'centimetres',
          'standardDeviations',
          'standardDeviations',
          'fiqPoints',
          'standardDeviations',
          'centimetres',
          'riskRatio',
        ]);
        expect(links.map((l) => l.upper95)).toEqual([
          0.25, -0.38, -0.17, 0.61, 0.61, -5.1, 0.28, -0.44, 1.63,
        ]);
        expect(links[2]).toMatchObject({
          estimate: -1.13,
          lower95: -2.09,
          participants: 529,
          study_count_status: 'conflicting',
          studies_in_text: 8,
          studies_in_table: 9,
        });
        expect(links[2]).not.toHaveProperty('studies');
        expect(q.assertions.find((a) => a.id === q.brief!.benefitId)).toMatchObject({
          id: 'AC3',
          certainty: 'veryLow',
          source: { id: 'PMID-39165909' },
        });
        expect(renderCypher(data)).toContain('studies_in_table');
        expect(renderCypher(data)).toContain('Deluze');
      }
    }
  });
  it('keeps the document bindings and shared choice explicit, including after folding and pinning', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions[0];
    const s = initialSelection(q);
    const graph = project(q, 'allEvidence', s);
    expect(graph.nodes).toHaveLength(7);
    expect(graph.links).toHaveLength(6);
    expect(graph.links.filter((l) => l.to === 'R18').map((l) => l.from)).toEqual(['hospital']);
    expect(graph.links.filter((l) => l.to === 'R19').map((l) => l.from)).toEqual(['local']);
    expect(graph.nodes.find((n) => n.id === 'junction')?.role).toBe('or');
    expect(graph.links.filter((l) => l.to === 'junction').map((l) => l.caption)).toEqual([
      'and',
      'and',
    ]);
    expect(participants(q, 'R17').map((n) => n.name)).toEqual([
      'adequate',
      'resistant',
      'local',
      'hospital',
    ]);
    expect(participants(q, 'R18').map((n) => n.name)).toEqual(['hospital', 'letter']);
    const pinned = project(q, 'allEvidence', { ...s, expanded: [], pins: ['R18'] });
    expect(pinned.omitted).toEqual(['R19']);
    expect(pinned.nodes.map((n) => n.id)).toContain('hospital');
    expect(pinned.nodes.map((n) => n.id)).toContain('R18');
  });
  it('shares each destination with just its visible attachment', async () => {
    const {
      questions: [q, other],
    } = await mockWorkbench.load();
    const s = initialSelection(q);
    const all = project(q, 'allEvidence', s);
    const choice = sharedChoice(q, all)!;
    expect(choice.groups.map((g) => [g.id, ...g.members.map((n) => n.id)])).toEqual([
      ['R17', 'adequate', 'resistant', 'local', 'hospital'],
      ['R19', 'local', 'R19'],
      ['R18', 'hospital', 'R18'],
    ]);
    expect(choice.groups[0].members[3]).toBe(choice.groups[2].members[0]);
    const pinned = project(q, 'allEvidence', { ...s, expanded: [], pins: ['R18'] });
    expect(sharedChoice(q, pinned)?.groups.map((g) => g.id)).toEqual(['R17', 'R18']);
    expect(sharedChoice(q, project(q, 'approvedOnly', s))).toBeUndefined();
    expect(
      sharedChoice(other, project(other, 'allEvidence', initialSelection(other))),
    ).toBeUndefined();
    const crossed = {
      ...all,
      links: all.links.map((l) => (l.to === 'R18' ? { ...l, from: 'local' } : l)),
    };
    expect(sharedChoice(q, crossed)).toBeUndefined();
    expect(sharedChoice(q, { ...all, links: [...all.links, all.links[0]] })).toBeUndefined();
    expect(sharedChoice(q, { ...all, links: all.links.slice(1) })).toBeUndefined();
  });
  it('refuses envelopes intersecting a foreign document or missing a participant', async () => {
    const {
      questions: [q],
    } = await mockWorkbench.load();
    const choice = sharedChoice(q, project(q, 'allEvidence', initialSelection(q)))!;
    const rect = (x: number, y: number, width = 112) => ({ x, y, width, height: 64 });
    const tiles = new Map([
      ['adequate', rect(28, 52, 258)],
      ['resistant', rect(28, 122, 258)],
      ['local', rect(28, 222)],
      ['hospital', rect(174, 222)],
      ['R19', rect(28, 330)],
      ['R18', rect(174, 330)],
    ]);
    expect(outlinesFor(choice, tiles)).toHaveLength(3);
    tiles.set('resistant', rect(28, 90, 258));
    expect(outlinesFor(choice, tiles)).toBeUndefined();
    tiles.set('resistant', rect(Number.NaN, 122, 258));
    expect(outlinesFor(choice, tiles)).toBeUndefined();
    tiles.set('resistant', rect(28, 122, 258));
    tiles.set('R18', rect(174, 300));
    expect(outlinesFor(choice, tiles)).toBeUndefined();
    tiles.delete('R18');
    expect(outlinesFor(choice, tiles)).toBeUndefined();
  });
  it('rejects ambiguous contours and foreign rectangles intersecting the enclosed set', () => {
    const members = layoutMembers(4);
    expect(canEnclose(members, [{ ...members[0], y: 258 }])).toBe(true);
    expect(canEnclose(members, [{ ...members[0], y: 220 }])).toBe(false);
    expect(canEnclose(layoutMembers(5), [])).toBe(false);
    expect(canEnclose([{ ...members[0], x: 0 }], [])).toBe(false);
  });
  it('keeps strict, research-only and held examples distinct', async () => {
    const { questions } = await mockWorkbench.load();
    const [ref, screen, exercise, negative, control] = [
      'referral',
      'screening',
      'exercise',
      'conflict',
      'control',
    ].map((key) => questions.find((item) => item.key === key)!);
    expect(eligible(screen, 'approvedOnly')).toEqual([]);
    expect(eligible(ref, 'approvedOnly')).toEqual([]);
    expect(exercise.assertions.map((a) => [a.certainty, a.policy.approvedOnly.status])).toEqual([
      ['moderate', 'hold'],
      ['low', 'exclude'],
    ]);
    expect(eligible(negative, 'allEvidence').map((a) => a.weight)).toEqual([0.8, 0, 0.4]);
    expect(eligible(control, 'approvedOnly')).toHaveLength(1);
    expect(project(ref, 'approvedOnly', { ...initialSelection(ref), pins: ['R18'] }).nodes).toEqual(
      [],
    );
  });
  it('exports a decision index only for selected revisions with explicit audited JSON consent', async () => {
    const corpus = await mockWorkbench.load();
    const q = corpus.questions.find((q) => q.key === 'acupuncture')!;
    const selection = { ...initialSelection(q), focus: 'AC8', isolateOutcome: true };
    const input = { corpus, q, selection, evidenceScope: 'allEvidence' as const };
    const data = packageFor(input, 'en', text, true);
    const correction: Revision = {
      sequence: 1,
      id: 'AC8',
      action: 'correct',
      at: '2026-12-18T10:00:00Z',
      actor: 'PRIVATE-REVIEWER',
      verified: true,
      evidenceScope: 'allEvidence',
      reason: 'PRIVATE-REASON',
      before: 'PRIVATE-BEFORE',
      after: 'PRIVATE-AFTER',
      briefChange: { after: { text: 'PRIVATE-CLINICAL', lang: 'en' } },
    };
    const events: Revision[] = [
      correction,
      { ...correction, sequence: 2, id: 'AC9' },
      { ...correction, sequence: 3, id: 'AC7', evidenceScope: 'approvedOnly' },
      { ...correction, sequence: 4, id: 'R18' },
      { ...correction, sequence: 5, action: 'undo', supersedes: 1, verified: false },
      { ...correction, sequence: 6, id: 'AC7', action: 'defer', supersedes: 3, verified: false },
    ];
    const plain = prepareFile(data, events, 'json', true, false);
    const withLog = prepareFile(data, events, 'json', true, true);
    expect(plain.available).toEqual(withLog.decisions);
    expect(plain.decisions).toEqual([]);
    expect(plain.serialize()).not.toContain('review_log');
    expect(withLog.serialize()).not.toMatch(/PRIVATE|briefChange|supersedes": "H1.3/);
    const payload = JSON.parse(withLog.serialize());
    expect(payload.audit.review_log.entries).toEqual([
      {
        audit_ref: 'AC8-1',
        revision: 'H1.1',
        action: 'correct',
        at: correction.at,
        passage_checked: true,
      },
      {
        audit_ref: 'AC8-1',
        revision: 'H1.5',
        action: 'undo',
        at: correction.at,
        passage_checked: false,
        supersedes: 'H1.1',
      },
      {
        audit_ref: 'AC7-1',
        revision: 'H1.6',
        action: 'defer',
        at: correction.at,
        passage_checked: false,
      },
    ]);
    delete payload.audit.review_log;
    expect(payload).toEqual(JSON.parse(plain.serialize()));
    expect(
      JSON.parse(prepareFile(data, events, 'json', false, true).serialize()).audit,
    ).toBeUndefined();
    expect(prepareFile(data, events, 'cypher', true, true).serialize()).toBe(renderCypher(data));
    expect(prepareFile(data, [], 'json', true, true).serialize()).toBe(plain.serialize());
    const filtered = packageFor({ ...input, evidenceScope: 'approvedOnly' }, 'en', text, true);
    expect(prepareFile(filtered, events, 'json', true, true).available).toEqual([]);
  });
  it('separates folded details and audit-only references from omitted findings', async () => {
    const corpus = await mockWorkbench.load();
    const graph = (key: string) => {
      const q = corpus.questions.find((q) => q.key === key)!;
      return packageFor(
        {
          corpus,
          q,
          selection: { ...initialSelection(q), expanded: [] },
          evidenceScope: 'allEvidence',
        },
        'en',
        text,
        true,
      );
    };
    const screen = graph('screening');
    expect(screen.manifest).toMatchObject({
      omissionKind: 'folded_details',
      omitted: ['F6', 'F7'],
      sourceCount: 1,
    });
    expect(screen.references[0].locators.map((l) => [l.assertion, l.page])).toEqual([
      ['F6', 9],
      ['F7', 7],
      ['F5', 5],
    ]);
    expect(screen.nodes.some((n) => n.id === 'F6')).toBe(false);
    expect(screen.relationships.some((r) => r.audit_refs.includes('F6-1'))).toBe(true);
    const conflict = graph('conflict');
    expect(conflict.audit?.assertions.find((a) => a.assertion === 'T2')).toMatchObject({
      weight: 0,
      duplicateOf: 'T1',
    });
    expect(conflict.relationships.some((r) => r.audit_refs.includes('T2-1'))).toBe(false);
  });
  it('exports exactly the selected graph in each evidence scope with a distinct ID per locale and scope', async () => {
    const corpus = await mockWorkbench.load();
    const keys = new Set<string>();
    for (const q of corpus.questions)
      for (const evidenceScope of evidenceScopes)
        for (const selection of [initialSelection(q), { ...initialSelection(q), expanded: [] }]) {
          const graph = project(q, evidenceScope, selection);
          const input = { corpus, q, evidenceScope, selection };
          const data = packageFor(input, 'en', text, true);
          expect(data.nodes.map((n) => n.id)).toEqual(graph.nodes.map((n) => n.id));
          expect(data.relationships.map((l) => l.id)).toEqual(graph.links.map((l) => l.id));
          expect(data.manifest.projection).not.toBe(
            packageFor(input, 'fr', text, true).manifest.projection,
          );
          if (!graph.nodes.length) {
            expect(data.references).toEqual([]);
            continue;
          }
          const ids = new Set(data.nodes.map((n) => n.id));
          expect(ids.size).toBe(graph.nodes.length);
          for (const l of data.relationships) {
            expect(ids.has(l.from_id) && ids.has(l.to_id)).toBe(true);
            expect(l.audit_refs.length).toBeGreaterThan(0);
            for (const ref of l.audit_refs)
              expect(data.audit?.assertions.map((a) => a.id)).toContain(ref);
            expect(l.caption).toBeTruthy();
          }
          expect(renderCypher(data)).toContain('MERGE (a)-[r:HG_LINK');
          if (q.key === 'referral') keys.add(data.manifest.projection);
        }
    expect(keys.size).toBe(2);
  });
  it('covers both languages and keeps all six pair outcomes separate from R-only coverage gaps', async () => {
    const { questions, pairs } = await mockWorkbench.load();
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    expect(new Set(pairs.map((p) => p.match)).size).toBe(7);
    expect(pairs.find((p) => p.match === 'gap')).toMatchObject({ id: 'F7', reference: 'continue' });
    for (const q of questions) {
      const labels = [
        q.title,
        ...q.branches.flatMap((b) => (b.criterion ? [b.criterion] : [])),
        q.scope,
        q.summary,
        q.definition,
        q.limits,
        q.missing,
        q.operator,
        q.predicate,
        q.junction,
        q.agreement,
        ...(q.comparison ? [q.comparison] : []),
        ...(q.series?.measures.flatMap((m) => [m.label, m.definition, m.limit, m.unit]) ?? []),
        ...(q.brief
          ? [
              q.brief.position,
              q.brief.scope,
              q.brief.benefit,
              ...(q.brief.takeaway ? [q.brief.takeaway] : []),
              q.brief.limit,
              ...(q.brief.guidance?.basis?.locator ? [q.brief.guidance.basis.locator] : []),
              ...(q.brief.guidance?.otherPosition
                ? [q.brief.guidance.otherPosition.heading, q.brief.guidance.otherPosition.text]
                : []),
              ...q.brief.checks,
              ...(q.brief.safety ? [q.brief.safety.body, q.brief.safety.citation] : []),
              ...(q.brief.detail
                ? [q.brief.detail.title, q.brief.detail.body, q.brief.detail.citation]
                : []),
              ...(q.brief.related ? [q.brief.related.label, q.brief.related.position] : []),
            ]
          : []),
        ...(q.background
          ? [
              q.background.title,
              q.background.citation,
              q.background.caseTitle,
              q.background.caseDescription,
              q.background.treatmentContext,
              q.background.conclusion,
              q.background.qualification,
              ...(q.background.diagram ? [q.background.diagram.citation] : []),
              q.background.choiceTitle,
              ...q.background.terms.flatMap((term) => [term.label, term.heading, term.body]),
            ]
          : []),
        ...q.branches.flatMap((b) =>
          b.explanation ? [b.explanation.body, b.explanation.citation] : [],
        ),
        ...q.assertions.flatMap((a) => [
          a.kind,
          a.statement,
          a.grade,
          a.methods,
          a.certainty,
          a.review,
          a.fidelity,
          ...(a.source.publication ? [a.source.publication.type] : []),
          ...(a.source.locator ? [a.source.locator] : []),
          ...(a.source.columns ? [a.source.columns] : []),
          ...(a.observation ? [a.observation.protocol, a.observation.details] : []),
          ...(a.estimate
            ? [a.estimate.comparator, a.estimate.outcome, a.estimate.unit, a.estimate.time]
            : []),
          ...evidenceScopes.map((p) => a.policy[p].reason),
        ]),
        ...(q.reviewMap
          ? [
              ...q.reviewMap.analyses.map((a) => a.locator),
              ...q.reviewMap.groups.flatMap((g) => [g.label, g.headline, g.note]),
              q.reviewMap.overview.locator,
              ...q.reviewMap.analyses.flatMap((a) =>
                a.rows.flatMap(({ report }) => [
                  ...(report.result ? [report.result] : []),
                  ...(report.comparisonNote ? [report.comparisonNote] : []),
                ]),
              ),
            ]
          : []),
        ...project(q, 'allEvidence', initialSelection(q)).nodes.flatMap((n) => [n.name, n.role]),
      ];
      for (const key of labels) expect(text(key), key).toBeTruthy();
    }
  });
});
