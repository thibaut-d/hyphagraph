import type { AcupunctureProjection } from './acupunctureCase';
import type { ManualDraft } from './manual';
import type { useCopy } from './useCopy';
import { countSections, publishedBenefit } from './evidence';
import type { Source } from './model';

export type Section = 'effect' | 'relevance' | 'guidance';
type Action = 'approve' | 'request' | 'defer' | 'propose' | 'reopen';
export interface CardItem {
  section: Section;
  lang: 'en' | 'fr';
  sources: { id: string; label: string; url?: string; language: Source['language'] }[];
  basis: string;
  fixed: string[];
  wording: string;
  citation: string;
}

export interface CardDecision {
  item: CardItem;
  sequence: number;
  supersedes?: number;
  at: string;
  actor: 'reviewer' | 'author';
  action: Action;
  checked: boolean;
  reason: string;
  before: string;
  after: string;
}

export function reviewItems(
  study: AcupunctureProjection,
  guidance: boolean,
  copy: ReturnType<typeof useCopy>,
): CardItem[] {
  if (study.barrier) throw new Error('Review requires an eligible preview');
  const { t, lang } = copy;
  const { brief, first, second, third, overview, sources, assessment } = study;
  const { benefit, limit, takeaway } = publishedBenefit(study.q, brief, copy);
  const items: CardItem[] = [];
  // Keep the original links with each decision even when the working graph changes.
  const passage = (s: Source) => ({
    id: s.passageId!,
    label: [s.citation, s.locator && t(s.locator)].filter(Boolean).join(' · '),
    url: s.url,
    language: s.language,
  });
  const result = overview.source;
  const counts = overview.estimate!.studies;
  if (guidance && brief.guidance) {
    const { reference, source } = brief.guidance;
    items.push({
      section: 'guidance',
      lang,
      sources: [
        {
          id: source.id + '#page=' + source.page,
          label: t('cgFrance') + ' · ' + reference + ' · p. ' + source.page,
          url: source.url,
          language: source.language,
        },
      ],
      basis: JSON.stringify(brief.guidance),
      fixed: [t(brief.position)],
      wording: t('cgCare'),
      citation: t('cgFrance') + ' · ' + reference,
    });
  }
  items.push(
    {
      section: 'effect',
      lang,
      sources: sources.slice(0, 2).map(passage),
      basis: JSON.stringify([first, second, assessment]),
      fixed: [],
      wording: takeaway,
      citation: sources
        .slice(0, 2)
        .map((s) => s.citation)
        .join(' ↔ '),
    },
    {
      section: 'relevance',
      lang,
      sources: [
        passage(sources[2]),
        { id: overview.id, label: t(result.locator!), url: result.url, language: result.language },
        ...(typeof counts === 'number'
          ? []
          : countSections(counts).map(({ label, url }) => ({
              id: url,
              label: t(label),
              url,
              language: result.language,
            }))),
      ],
      basis: JSON.stringify([third, overview]),
      fixed: [benefit, limit],
      wording: '',
      citation: sources[2].citation,
    },
  );
  return items;
}

export function reviewState(log: CardDecision[], item: CardItem) {
  const previous = log
    .slice()
    .reverse()
    .find((e) => e.item.section === item.section && e.item.lang === item.lang);
  const current =
    previous && JSON.stringify(previous.item) === JSON.stringify(item) ? previous : undefined;
  const status: Action | 'stale' | 'pending' = current?.action ?? (previous ? 'stale' : 'pending');
  const candidate = current?.after ?? item.wording;
  const applied = status === 'approve' ? candidate : item.wording;
  const actions: Action[] =
    status === 'request'
      ? ['propose', 'reopen']
      : status === 'approve'
        ? ['reopen']
        : ['approve', 'request', 'defer'];
  return { status, candidate, applied, actions, current, previous } as const;
}

export type Input = { action?: Action; reason: string; checked: boolean; proposal: string };
export function canRecord(state: ReturnType<typeof reviewState>, input: Input) {
  const { action, reason, proposal, checked } = input;
  if (!action || !state.actions.includes(action) || !reason.trim()) return false;
  if (action === 'approve' && !checked) return false;
  if (action === 'propose' && (!proposal.trim() || proposal.trim() === state.candidate))
    return false;
  return true;
}

// The reviewer and author are simulated roles. No sign-off or access control is implied.
export function recordCardDecision(
  draft: ManualDraft,
  item: CardItem,
  input: Input,
  at: string,
): ManualDraft {
  const log = draft.cardDecisions ?? [];
  const state = reviewState(log, item);
  if (!canRecord(state, input) || !input.action)
    throw new Error('Incomplete or unavailable wording decision');
  const { action } = input;
  const event: CardDecision = {
    item,
    sequence: log.length + 1,
    supersedes: state.previous?.sequence,
    at,
    actor: action === 'propose' ? 'author' : 'reviewer',
    action,
    reason: input.reason.trim(),
    checked: input.checked,
    before: state.candidate,
    after:
      action === 'propose'
        ? input.proposal.trim()
        : action === 'reopen'
          ? item.wording
          : state.candidate,
  };
  return { ...draft, cardDecisions: [...log, event] };
}
