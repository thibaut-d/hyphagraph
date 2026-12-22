import { describe, expect, it } from 'vitest';
import { classifierQuestion as q } from '../benchmarks';
import { measurement } from '../measurements';
import {
  parseEntry,
  pendingTranscriptions,
  transcriptionKey,
  transcriptionEntry,
  updateTranscription,
  type Transcription,
} from '../transcription';

describe('paired transcription', () => {
  it('checks decimal precision, units and scale without rounding', () => {
    const batch = measurement(q, 'B2').measure;
    for (const invalid of ['', '-1', '1e3', '1.02', '1,0.2', '1 000', '0x12', 'NaN'])
      expect(parseEntry(invalid, batch)).toBeUndefined();
    expect(parseEntry('13,4', batch)).toBe(13.4);
    expect(parseEntry('13.4', batch)).toBe(13.4);
    expect(parseEntry('0', measurement(q, 'B3').measure)).toBeUndefined();
    expect(parseEntry('100.1', measurement(q, 'B6').measure)).toBeUndefined();
    expect(parseEntry('0', measurement(q, 'B6').measure)).toBe(0);
  });
  it('binds a check to the protocol, document and snapshot, and keeps each round immutable', () => {
    const id = 'B2',
      key = transcriptionKey(q, id);
    const { observation } = measurement(q, id);
    const edit = (
      file: Transcription | undefined,
      action: Parameters<typeof updateTranscription>[3],
    ) => updateTranscription(file, q, id, action, '2026-12-22T09:10:11Z');
    const draft = edit(undefined, { kind: 'edit', draft: ['31,4', '35,1'] });
    const pending = (file: Transcription) => pendingTranscriptions(q, { [key]: file });
    expect(pending(draft)).toEqual([{ id, lane: 'contribute' }]);
    expect(() => edit(draft, { kind: 'check' })).toThrow('No submitted');
    expect(() => edit(draft, { kind: 'submit', entry: ['', '35.1'] })).toThrow('Invalid');
    const sent = edit(draft, { kind: 'submit', entry: draft.draft! });
    expect(pending(sent)).toEqual([{ id, lane: 'review' }]);
    expect(() => edit(sent, { kind: 'check' })).toThrow('Unresolved difference');
    expect(() => edit(sent, { kind: 'return', reason: ' ' })).toThrow('Missing');
    expect(() => edit(sent, { kind: 'edit', draft: ['13.4', '35.1'] })).toThrow('locked');
    const back = edit(sent, { kind: 'return', reason: 'Check the first row' });
    expect(pending(back)).toEqual([{ id, lane: 'contribute' }]);
    expect(transcriptionEntry(back, observation.values, 'fr')).toEqual(['31,4', '35,1']);
    const fixed = edit(back, { kind: 'submit', entry: ['13.4', '35.1'] });
    const done = edit(fixed, { kind: 'check' });
    expect(pending(done)).toEqual([]);
    expect(done.events.map((event) => event.kind)).toEqual([
      'submitted',
      'returned',
      'submitted',
      'checked',
    ]);
    expect(sent.events).toHaveLength(1);
    expect(done.events[0]).toMatchObject({ values: [31.4, 35.1] });
    expect(observation.values).toEqual([13.4, 35.1]);
    expect(() => edit(done, { kind: 'submit', entry: ['13.4', '35.1'] })).toThrow('locked');
    expect(transcriptionKey(q, 'B1')).not.toBe(key);
    expect(transcriptionKey({ ...q, series: { ...q.series!, snapshot: 'new' } }, id)).not.toBe(key);
    const assertions = q.assertions.map((a) =>
      a.id === id ? { ...a, source: { ...a.source, id: 'other' } } : a,
    );
    expect(transcriptionKey({ ...q, assertions }, id)).not.toBe(key);
  });
});
