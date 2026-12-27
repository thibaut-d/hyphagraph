import type { TFunction } from 'i18next';
import { claimPath, qualifiedName, participantName } from '../../utils/claimPresentation';
import type { ClaimInference } from '../../types/inference';
import type { Finding } from './comparison';
import { comparisonFields } from './comparison';
import { assertionText, originalPassage, publicationUrl, roleKeys } from './readingTrail';
import { directionSummary, firstUnseenDirection, type resolveSelection } from './workGraph';

type Selection = Awaited<ReturnType<typeof resolveSelection>>;

// A topic heading should not assert the predicate of a disputed claim.
export function synthesisHeading(claim: ClaimInference, t: TFunction, language: string) {
  return (
    claim.participants.map((p) => qualifiedName(claim, p, t, language)).join(' · ') || claim.kind
  );
}

// Preserve the distinction between an attributed reading and an unverified extraction.
export function synthesisLine({ relation }: Finding, language: string, t: TFunction) {
  const passage = originalPassage(relation);
  if (passage) return passage.note[language.startsWith('fr') ? 'fr' : 'en'];
  return (
    t('personalSynthesis.extracted') + ' · ' + (assertionText(relation) ?? t('research.noText'))
  );
}

// Export only the selection already checked on screen. Never promote its findings
// to the score of the whole claim or turn an extraction into a source quotation.
export function summaryText(
  selection: Selection,
  entity: string,
  origin: string,
  language: string,
  t: TFunction,
) {
  if (selection.stale.length || !selection.rows.length) throw new Error('Unresolved selection');
  const lines = [
    'HyphaGraph · ' + t('workGraph.summary'),
    t('research.status') + ' ' + t('research.caution'),
    t('research.extractedCount', { count: selection.rows.length }) +
      ' · ' +
      t('research.sourceCount', { count: selection.sourceCount }),
    t('workGraph.exportScope'),
  ];
  const references = ['', t('workGraph.references'), t('research.notQuote')];
  let number = 0;
  for (const { claim, rows, omitted } of selection.groups) {
    const members = [...claim.participants, ...claim.comparators];
    const split = directionSummary(rows);
    lines.push('', synthesisHeading(claim, t, language));
    if (split) lines.push(t(split));
    if (omitted.length) {
      const unseen = firstUnseenDirection(rows, omitted);
      lines.push(
        t('workGraph.omitted', { count: omitted.length }) +
          (unseen ? ' ' + t('workGraph.unseen.' + unseen.relation.direction) : ''),
      );
    }

    for (const row of rows) {
      const { relation, source } = row;
      const fields = comparisonFields(row, members, language);
      if (row.fieldEdit) {
        const e = row.fieldEdit;
        lines.push(
          t('graphEdit.proposed') + ' · ' + e.field + ' · ' + e.original + ' → ' + e.value,
          e.reason,
          e.support.label,
          e.evidence.source_revision +
            ' · ' +
            e.evidence.pin.revision +
            ' · ' +
            e.review_id +
            ' · ' +
            e.opinion_token,
        );
      }
      const citation = [source.source_authors?.join(', '), source.source_title, source.source_year]
        .filter(Boolean)
        .join(' · ');
      const passage = originalPassage(relation);
      const direction = relation.direction;
      const lead = [
        source.source_authors?.[0] || source.source_title || t('research.unknown'),
        source.source_year,
      ]
        .filter(Boolean)
        .join(' ');
      lines.push(
        `[${++number}] ${lead}` +
          (relation.passage?.assessment === 'conflict'
            ? ' · ' + t('passage.conflict')
            : direction
              ? ' · ' + t('evidence.' + direction, { defaultValue: direction })
              : ''),
        '    ' + synthesisLine(row, language, t),
        '    ' + comparisonLine(fields, t),
      );
      references.push('', `[${number}] ${citation || t('research.unknown')}`);
      const url = publicationUrl(source.source_url);
      if (url) references.push(url);
      if (passage) {
        references.push(
          t('passage.original') + ' · ' + passage.locator + ' · ' + passage.url,
          '“' + passage.excerpt + '”',
          t('passage.versions'),
          'DOI · ' + passage.doi + ' · XML SHA-256 · ' + passage.document_sha256,
          t('passage.source') + ' · ' + passage.source_revision_id,
        );
      }
      const labels = new Set<string>();
      for (const role of relation.roles) {
        const member = members.find((p) => p.entity_id === role.entity_id);
        const label = member
          ? participantName(member, language)
          : role.entity_slug || role.entity_id;
        labels.add(label);
        references.push(
          (roleKeys[role.role_type] ? t('research.' + roleKeys[role.role_type]) : role.role_type) +
            ' · ' +
            label,
        );
      }
      if (fields.within) references.push(t('compare.within'));
      for (const key of ['population', 'outcome', 'comparator', 'timeframe', 'analysis'] as const) {
        if (fields[key] && !labels.has(fields[key]))
          references.push(t('compare.' + key) + ' · ' + fields[key]);
      }
      references.push(
        t('research.text') + ' · ' + (assertionText(relation) ?? t('research.noText')),
        t('research.weight') + ' · ' + source.evidence_weight,
        t('research.trace') + ' · ' + origin + '/sources/' + source.source_id,
        t('research.relationRecord') + ' · ' + origin + '/relations/' + relation.id,
        t('research.calculation') + ' · ' + origin + claimPath(entity, claim.claim_id),
        t('workGraph.revision') + ' · ' + relation.roles[0].relation_revision_id,
      );
    }
  }
  return [...lines, ...references].join('\n') + '\n';
}

export function comparisonLine(fields: ReturnType<typeof comparisonFields>, t: TFunction) {
  const comparator = fields.within
    ? t('compare.within')
    : t('research.comparison') + ' · ' + (fields.comparator ?? t('workGraph.unspecified'));
  return fields.timeframe ? comparator + ' · ' + fields.timeframe : comparator;
}

export function downloadSummary(text: string) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.href = url;
  link.download = 'hyphagraph.txt';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
