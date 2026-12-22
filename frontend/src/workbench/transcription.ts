import type { Measure, PairedObservation, Question } from './model';
import { measurement } from './measurements';
import type { Lane } from './editorialFiles';

type Values = PairedObservation['values'];
export type Entry = [string, string];
type Event = { at: string } & (
  | { kind: 'submitted'; values: Values }
  | { kind: 'returned'; reason: string }
  | { kind: 'checked' }
);
export interface Transcription {
  draft?: Entry;
  events: Event[];
}
export type Transcriptions = Partial<Record<string, Transcription>>;

// Session-only. Changing the source or snapshot must never inherit an old check.
export function transcriptionKey(q: Question, id: string) {
  const { item } = measurement(q, id);
  return JSON.stringify([q.key, q.series!.snapshot, id, item.source.id, item.source.locator]);
}
export function transcriptionState(file?: Transcription) {
  const last = file?.events[file.events.length - 1];
  const recent = file?.events
    .slice()
    .reverse()
    .find((event): event is Extract<Event, { kind: 'submitted' }> => event.kind === 'submitted');
  const lane: Lane | undefined =
    last?.kind === 'submitted'
      ? 'review'
      : last?.kind === 'returned' || file?.draft
        ? 'contribute'
        : undefined;
  return { last, recent, lane };
}
export function pendingTranscriptions(q: Question, files: Transcriptions) {
  if (!q.series) return [];
  return q.assertions.flatMap(({ id }) => {
    const { lane } = transcriptionState(files[transcriptionKey(q, id)]);
    return lane ? [{ id, lane }] : [];
  });
}

export function parseEntry(value: string, measure: Measure) {
  const literal = value.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(literal)) return;
  const [whole, fraction = ''] = literal.split(/[.,]/);
  if (fraction.length > measure.digits || !Number.isSafeInteger(Number(whole + fraction))) return;
  const number = Number(literal.replace(',', '.'));
  if (
    (measure.scaleMax !== undefined && number > measure.scaleMax) ||
    (measure.ratePerSecond && number === 0)
  )
    return;
  return number;
}

export function transcriptionEntry(
  file: Transcription | undefined,
  published: Values,
  language: string,
): Entry {
  if (file?.draft) return file.draft;
  const { recent } = transcriptionState(file);
  const values = recent?.values ?? published;
  const format = (value: number) => String(value).replace('.', language === 'fr' ? ',' : '.');
  return [format(values[0]), format(values[1])];
}
export function sameValues(submitted: Values, published: Values) {
  return submitted.every((v, index) => v === published[index]);
}
export type TranscriptionAction =
  | { kind: 'edit'; draft: Entry }
  | { kind: 'submit'; entry: Entry }
  | { kind: 'return'; reason: string }
  | { kind: 'check' };

// A checked transcription has no effect on the published observation or its evidence policy.
export function updateTranscription(
  file: Transcription | undefined,
  q: Question,
  id: string,
  action: TranscriptionAction,
  at: string,
): Transcription {
  const { observation, measure } = measurement(q, id);
  const { last } = transcriptionState(file);
  const events = file?.events ?? [];
  const append = (event: Event) => ({ events: [...events, event] });
  if (action.kind === 'edit' || action.kind === 'submit') {
    if (last && last.kind !== 'returned') throw new Error('Transcription locked');
    if (action.kind === 'edit') return { events, draft: action.draft };
    const a = parseEntry(action.entry[0], measure);
    const b = parseEntry(action.entry[1], measure);
    if (a === undefined || b === undefined) throw new Error('Invalid measurement');
    return append({ kind: 'submitted', values: [a, b], at });
  }
  if (last?.kind !== 'submitted') throw new Error('No submitted transcription');
  if (action.kind === 'return') {
    if (!action.reason.trim()) throw new Error('Missing correction reason');
    return append({ kind: 'returned', reason: action.reason.trim(), at });
  }
  if (!sameValues(last.values, observation.values)) throw new Error('Unresolved difference');
  return append({ kind: 'checked', at });
}
