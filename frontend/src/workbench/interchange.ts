import {
  eligible,
  type Corpus,
  type EvidenceScope,
  type Selection,
  type Question,
  type Revision,
} from './model';
import { measurement } from './measurements';
import { project, type Translate } from './projection';
import { groupFor, reportUrl } from './reportSets';
export type Inputs = {
  q: Question;
  evidenceScope: EvidenceScope;
  selection: Selection;
  corpus: Corpus;
};

function pairedFields(q: Question, id: string, t: Translate) {
  const { observation: o, measure: m } = measurement(q, id);
  return {
    metric: m.key,
    unit: m.unit,
    unit_label: t(m.unit),
    prefer: m.better,
    system_a: t(q.conditions[0].name),
    system_b: t(q.conditions[1].name),
    value_a: o.values[0],
    value_b: o.values[1],
    protocol: t(o.protocol),
    dataset: o.dataset,
    split: o.split,
    hardware: o.hardware,
    batch_size: o.batch,
    resolution: o.resolution,
    origin: o.origin,
    versions: o.versions,
    preprocessing: o.preprocessing,
    interpretation: t(m.limit),
  };
}

export function packageFor(
  { q, evidenceScope, selection: s, corpus }: Inputs,
  lang: string,
  t: Translate,
  audit: boolean,
) {
  const { nodes, links, omitted } = project(q, evidenceScope, s);
  const ids = new Set([...nodes, ...links].map((n) => n.assertion));
  const items = eligible(q, evidenceScope).filter(
    (a) => ids.has(a.id) || (a.duplicateOf && ids.has(a.duplicateOf)) || a.kind === 'definition',
  );
  const refs = [...new Set(items.map((a) => a.source.id))];
  const comparison = q.series ? 'pairedMeasurements' : q.comparison;
  const snapshot = q.series?.snapshot ?? corpus.snapshot;
  const projection = [
    snapshot,
    corpus.policyVersion,
    q.key,
    lang,
    evidenceScope,
    ...nodes.map((n) => n.id),
  ].join('.');
  const manifest = {
    simulation: true,
    snapshot,
    updated: corpus.updated,
    evidenceScope,
    policy: corpus.policyVersion,
    lang,
    projection,
    question: t(q.title),
    scope: t(q.scope),
    sourceCount: refs.length,
    rule: q.operator,
    junction: q.reviewMap ? 'comparisonContext' : q.junction,
    omitted,
    omissionKind: !nodes.length
      ? 'unavailable'
      : q.reviewMap || q.series
        ? 'other_findings'
        : 'folded_details',
    nodes: nodes.length,
    links: links.length,
  };
  const referenceFor = (id: string) => items.find((a) => a.id === id)!;
  const scoped = q.reviewMap && s.isolateOutcome ? groupFor(q.reviewMap, s.focus) : undefined;
  const nodeRefs = (nodeId: string) => {
    const bindings = links.filter((l) => l.to === nodeId).map((l) => l.assertion);
    return items.filter((a) => bindings.includes(a.id));
  };
  const evidenceFields = (id: string, shared: boolean) => {
    const item = referenceFor(id);
    const contributors = shared && comparison ? items : [item];
    const detail = shared && comparison ? undefined : item.estimate;
    const analysis = !shared && q.reviewMap?.analyses.find((a) => a.assertion === id);
    const bibliography = !shared && q.reviewMap?.bibliography[id];
    return {
      audit_refs: contributors.map((a) => a.id + '-1'),
      source_ids: [...new Set(contributors.map((a) => a.source.id))],
      issuers: [...new Set(contributors.map((a) => a.source.publication?.issuer ?? a.source.id))],
      jurisdictions: [
        ...new Set(
          contributors.flatMap((a) =>
            a.source.publication?.jurisdiction ? [a.source.publication.jurisdiction] : [],
          ),
        ),
      ],
      originals: [...new Set(contributors.map((a) => a.source.language))],
      document_types: [
        ...new Set(
          contributors.flatMap((a) => (a.source.publication ? [a.source.publication.type] : [])),
        ),
      ],
      publications: [...new Set(contributors.map((a) => a.source.citation))],
      urls: [...new Set(contributors.flatMap((a) => (a.source.url ? [a.source.url] : [])))],
      ...(comparison ? { pooling: 'none', comparison } : {}),
      ...(!shared && item.observation ? pairedFields(q, id, t) : {}),
      ...(q.reviewMap &&
      (!scoped || scoped === q.reviewMap.groups[0]) &&
      (shared || groupFor(q.reviewMap, id) === q.reviewMap.groups[0])
        ? { overlap: t('overlapNote') }
        : {}),
      ...(bibliography
        ? {
            bibliography_urls: bibliography.map(reportUrl),
            analysis_locator: t(item.source.locator!),
            report_coverage: 'bibliographic_only',
          }
        : {}),
      ...(analysis
        ? {
            analysis_url: analysis.url,
            analysis_locator: t(analysis.locator),
            report_urls: analysis.rows.map(({ report }) => reportUrl(report)),
          }
        : {}),
      ...(!shared && q.reviewMap?.overview.assertion === id
        ? {
            overview_table_url: q.reviewMap.overview.url,
            displayed_review_ids: q.reviewMap.analyses.map(
              (a) => referenceFor(a.assertion).source.id,
            ),
          }
        : {}),
      ...(detail
        ? {
            outcome: t(detail.outcome),
            comparator: t(detail.comparator),
            time_point: t(detail.time),
            unit: detail.unit,
            estimate: detail.value,
            lower95: detail.lower,
            upper95: detail.upper,
            ...(detail.unit === 'riskRatio' ? { null_value: 1 } : {}),
            ...(typeof detail.studies === 'number'
              ? { studies: detail.studies }
              : {
                  study_count_status: 'conflicting',
                  studies_in_text: detail.studies.text,
                  studies_in_table: detail.studies.table,
                  study_count_text_url: detail.studies.textUrl,
                  study_count_table_url: detail.studies.tableUrl,
                  ...(detail.studies.textCertainty && {
                    certainty_in_text: t(detail.studies.textCertainty),
                  }),
                  ...(detail.studies.tableCertainty && {
                    certainty_in_table: t(detail.studies.tableCertainty),
                  }),
                  ...(detail.studies.plot && {
                    reporting_note: t('plotConflict'),
                    plot_url: detail.studies.plot.url,
                    plot_rows: detail.studies.plot.listed,
                    plot_non_estimable: detail.studies.plot.nonEstimable,
                  }),
                }),
            participants: detail.participants,
            i2_percent: detail.i2,
          }
        : {}),
    };
  };
  return {
    manifest,
    nodes: nodes.map((n) => ({
      id: n.id,
      name: t(n.name),
      kind: n.role,
      role: t(n.role),
      source_ids:
        n.id === 'junction' || (comparison && n.column === 0)
          ? refs.join('|')
          : referenceFor(n.assertion).source.id,
      operator: n.id === 'junction' ? manifest.junction : '',
      audit_ref: comparison && n.column < 2 ? undefined : n.assertion + '-1',
      audit_refs: comparison && n.column < 2 ? items.map((a) => a.id + '-1') : [n.assertion + '-1'],
      ...(q.reviewMap && n.column === 2
        ? {
            audit_ref: undefined,
            audit_refs: nodeRefs(n.id).map((a) => a.id + '-1'),
            source_ids: [...new Set(nodeRefs(n.id).map((a) => a.source.id))].join('|'),
          }
        : {}),
    })),
    relationships: links.map((l) => ({
      id: l.id,
      from_id: l.from,
      to_id: l.to,
      predicate: l.caption,
      caption: t(l.caption),
      scope: t(q.scope),
      qualification: t(
        q.reviewMap
          ? l.to === 'junction'
            ? 'noJointPool'
            : groupFor(q.reviewMap, l.assertion).note
          : q.series && l.from === 'junction'
            ? measurement(q, l.assertion).observation.details
            : q.limits,
      ),
      summary: t(
        q.reviewMap
          ? l.to === 'junction'
            ? 'synthesisScope'
            : referenceFor(l.assertion).statement
          : q.series && l.from === 'junction'
            ? referenceFor(l.assertion).statement
            : q.summary,
      ),
      agreement: t(q.reviewMap ? 'noJointPool' : q.agreement),
      ...(comparison && l.to === 'junction'
        ? {}
        : {
            audit_ref: l.assertion + '-1',
            source_id: referenceFor(l.assertion).source.id,
            citation: referenceFor(l.assertion).source.citation,
            url: referenceFor(l.assertion).source.url ?? '',
            status: t(referenceFor(l.assertion).review),
            ...(!q.series && {
              grade: t(referenceFor(l.assertion).grade),
              certainty: t(referenceFor(l.assertion).certainty),
            }),
          }),
      direction: l.from === 'junction' ? (referenceFor(l.assertion).direction ?? '') : '',
      ...evidenceFields(l.assertion, l.to === 'junction'),
    })),
    references: refs.map((id) => {
      const { source } = items.find((a) => a.source.id === id)!;
      return {
        id,
        citation: source.citation,
        language: source.language,
        publication: source.publication,
        locators: items
          .filter((a) => a.source.id === id)
          .map((a) => ({
            assertion: a.id,
            url: a.source.url,
            page: a.source.page,
            section: a.source.locator ? t(a.source.locator) : undefined,
          })),
      };
    }),
    audit: audit
      ? {
          calculation: q.series ? t('pairedRule') : q.calculation ? t(q.calculation) : undefined,
          assertions: items.map((a) => ({
            id: a.id + '-1',
            assertion: a.id,
            kind: a.kind,
            review: t(a.review),
            source: a.source.id,
            locator: a.source.url,
            statement: t(a.statement),
            decision: t(a.policy[evidenceScope].reason),
            weight: a.weight,
            duplicateOf: a.duplicateOf,
            methods: t(a.methods),
            fidelity: t(a.fidelity),
            bibliography: q.reviewMap?.bibliography[a.id]?.map((report) => report.pmid),
            reports: q.reviewMap?.analyses
              .find((analysis) => analysis.assertion === a.id)
              ?.rows.map(({ report, intervention, control }) => ({
                pmid: report.pmid,
                intervention,
                control,
              })),
          })),
        }
      : undefined,
  };
}

export type GraphPackage = ReturnType<typeof packageFor>;
export type ExportFormat = 'cypher' | 'json';

// The log is a separate, opt-in index for a specific selection. Never serialize
// a Revision object. It contains private text and can belong to another question.
export function selectedDecisions(data: GraphPackage, events: Revision[]) {
  const refs = new Map(data.audit?.assertions.map((a) => [a.assertion, a.id]));
  const seen = new Map<number, string>();
  return events.flatMap((e) => {
    const ref = refs.get(e.id);
    if (!ref || data.manifest.evidenceScope !== e.evidenceScope) return [];
    const supersedes =
      e.supersedes && seen.get(e.supersedes) === ref ? 'H1.' + e.supersedes : undefined;
    seen.set(e.sequence, ref);
    return [
      {
        audit_ref: ref,
        revision: 'H1.' + e.sequence,
        action: e.action,
        at: e.at,
        passage_checked: e.verified,
        supersedes,
      },
    ];
  });
}

export function prepareFile(
  data: GraphPackage,
  events: Revision[],
  format: ExportFormat,
  audit: boolean,
  shareLog: boolean,
) {
  const available = selectedDecisions(data, events);
  const detailed = format === 'json' && audit && data.audit;
  const decisions = detailed && shareLog ? available : [];
  const payload = {
    ...data,
    audit: detailed
      ? {
          ...detailed,
          ...(decisions.length && {
            review_log: { kind: 'simulated_working_copy', entries: decisions },
          }),
        }
      : undefined,
  };
  return {
    name: 'hyphagraph-simulation.' + format,
    mime: format === 'cypher' ? 'text/plain' : 'application/json',
    available,
    decisions,
    serialize: () => (format === 'cypher' ? renderCypher(data) : JSON.stringify(payload, null, 2)),
  };
}

// Keys come exclusively from these fixed maps. Values are data, including scientific captions.
function cypherRows(rows: Record<string, string | number | string[] | undefined>[]) {
  return (
    '[' +
    rows
      .map(
        (row) =>
          '{' +
          Object.entries(row)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => k + ': ' + JSON.stringify(v))
            .join(', ') +
          '}',
      )
      .join(',\n') +
    ']'
  );
}
export function renderCypher(data: ReturnType<typeof packageFor>) {
  const pid = JSON.stringify(data.manifest.projection);
  return [
    '// SIMULATION · HyphaGraph · ' + data.manifest.updated,
    'CREATE CONSTRAINT hg_demo_node IF NOT EXISTS FOR (n:HGNode) REQUIRE (n.projection_id,n.id) IS UNIQUE;',
    'CREATE CONSTRAINT hg_demo_link IF NOT EXISTS FOR ()-[r:HG_LINK]-() REQUIRE (r.projection_id,r.id) IS UNIQUE;',
    'UNWIND ' + cypherRows(data.nodes) + ' AS row',
    'MERGE (n:HGNode {projection_id:' + pid + ', id:row.id}) SET n += row, n.simulation=true;',
    'UNWIND ' + cypherRows(data.relationships) + ' AS row',
    'MATCH (a:HGNode {projection_id:' +
      pid +
      ', id:row.from_id}),(b:HGNode {projection_id:' +
      pid +
      ', id:row.to_id})',
    'MERGE (a)-[r:HG_LINK {projection_id:' +
      pid +
      ', id:row.id}]->(b) SET r += row, r.simulation=true;',
    'MATCH (n:HGNode {projection_id:' + pid + '}) RETURN count(n),collect(n.id);',
    'MATCH ()-[r:HG_LINK {projection_id:' + pid + '}]->() RETURN count(r),collect(r.id);',
  ].join('\n');
}
