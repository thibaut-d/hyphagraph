import { jin2026 } from './cardVersions';
import { anotherSource, compareReadings, recordComparison, recordLink } from './manual';
import { latestSubmission, snapshotGraph, type GraphFile } from './graphSubmission';
import { currentEdition, currentNotice } from './editorialCard';
import { arayaConclusion, disputedRelation } from './acupunctureNotice';
import { isPublished } from './publication';
import type { useCopy } from './useCopy';

type Copy = ReturnType<typeof useCopy>;

// Only the Deare sham comparison in this exercise has a prepared follow-up.
// Never attach the example to a free-text match, another outcome or a different graph.
export function canReceiveJin(file: GraphFile) {
  const edition = currentEdition(file);
  const first = edition?.graph.links[0];
  return (
    file.target?.key === 'acupuncture' &&
    isPublished(file) &&
    !file.alert &&
    edition?.graph.links.length === 1 &&
    first?.passage.origin === 'library' &&
    first.passage.source.passageId === 'PMID-23728665-analysis-2.1' &&
    !first.link.alternative
  );
}

export function receiveJin(file: GraphFile, at: string): GraphFile {
  const edition = currentEdition(file);
  if (!edition || !canReceiveJin(file))
    throw new Error('Unexpected or duplicate surveillance result');
  return {
    ...file,
    alert: {
      at,
      edition: edition.number,
      source: structuredClone({
        ...jin2026.source,
        locator: 'pubLocator',
        methodsExcerpt: jin2026.methods,
      }),
    },
  };
}

// These are prepared extraction and comparison examples for human review, never a
// computed recommendation. The two published contrasts remain separate.
export function submitEvidenceUpdate(file: GraphFile, copy: Copy, at: string): GraphFile {
  const edition = currentEdition(file);
  const { alert } = file;
  const disputed = alert?.source.passageId === arayaConclusion;
  const prior = disputed ? disputedRelation(file) : edition?.graph.links[0];
  if (
    !edition ||
    !alert ||
    !prior ||
    (disputed ? !currentNotice(file) : alert.source.passageId !== jin2026.source.passageId) ||
    edition.number !== alert.edition ||
    !isPublished(file) ||
    file.target?.language !== copy.lang ||
    latestSubmission(file)?.decision?.kind !== 'approved'
  )
    throw new Error('Invalid review scope');
  const { t } = copy;
  const next = anotherSource(file.draft, prior.id);
  const added = recordLink(
    {
      ...next,
      step: 'relation',
      passage: { origin: 'library', source: alert.source },
      link: {
        ...next.link,
        predicate: t(disputed ? 'noticeEffect' : 'pubEffect'),
        condition: t(disputed ? 'noticeControls' : 'pubControls'),
      },
    },
    at,
    'example-author',
  );
  const pair = compareReadings(added, prior.id, added.selected!);
  const draft = recordComparison(
    {
      ...pair,
      assessment: {
        ids: pair.assessment!.ids,
        kind: 'divergence',
        reason: t(disputed ? 'noticeDifference' : 'pubDifference'),
      },
    },
    at,
    'example-author',
  );
  const round = snapshotGraph(draft, file.rounds.length + 1, at);
  return { ...file, draft, edition: undefined, rounds: [...file.rounds, round], checked: [] };
}
