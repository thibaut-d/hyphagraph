import type { Lane } from './editorialFiles';

export type CoverageStage = 'idle' | 'reported' | 'changes' | 'submitted' | 'approved' | 'applied';

type Event<Id extends string> = {
  stage: Exclude<CoverageStage, 'idle'>;
  at: string;
  papers: Id[];
};

export type CoverageFile<Id extends string> = {
  stage: CoverageStage;
  selected: Id[];
  origin: string[];
  history: Event<Id>[];
};

export type CoverageAction<Id extends string> =
  | { type: 'select'; paper: Id }
  | { type: 'report'; origin: string[]; at: string }
  | { type: 'return' | 'apply'; at: string }
  | { type: 'submit'; at: string; rechecked: boolean }
  | { type: 'approve'; at: string; population: boolean; scope: boolean };

export function coverageLane(stage: CoverageStage): Lane | undefined {
  if (stage === 'reported' || stage === 'changes') return 'contribute';
  if (stage === 'submitted' || stage === 'approved') return 'review';
}

// A report has no scientific effect. Only an explicit editorial action can
// project an approved, immutable submission into the demonstration dossier.
export function updateCoverage<Id extends string>(
  file: CoverageFile<Id>,
  action: CoverageAction<Id>,
  eligible: readonly Id[],
): CoverageFile<Id> {
  const author = coverageLane(file.stage) === 'contribute';
  const { selected, stage } = file;
  if (action.type === 'select') {
    if (!author || !eligible.includes(action.paper)) return file;
    const next = new Set(selected);
    if (!next.delete(action.paper)) next.add(action.paper);
    return { ...file, selected: eligible.filter((id) => next.has(id)) };
  }
  function record(next: Event<Id>['stage'], at: string): CoverageFile<Id> {
    return {
      ...file,
      stage: next,
      history: [...file.history, { stage: next, at, papers: [...selected] }],
    };
  }
  switch (action.type) {
    case 'report':
      return stage === 'idle' && action.origin.length
        ? { ...record('reported', action.at), origin: [...action.origin] }
        : file;
    case 'submit':
      return author && selected.length && (stage !== 'changes' || action.rechecked)
        ? record('submitted', action.at)
        : file;
    case 'return':
      return stage === 'submitted' ? record('changes', action.at) : file;
    case 'approve':
      return stage === 'submitted' && action.population && action.scope
        ? record('approved', action.at)
        : file;
    case 'apply':
      return stage === 'approved' ? record('applied', action.at) : file;
  }
}
