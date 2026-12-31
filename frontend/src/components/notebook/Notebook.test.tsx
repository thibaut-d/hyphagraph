import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createNotebook, NotebookContext, readingPath, type Entry } from './notebook';
import { Notebook } from './NotebookMenu';
import { Favorite } from './Favorite';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const item: Entry = {
  kind: 'finding',
  id: 'r1',
  title: 'MEOPA',
  path: '/?topic=ph&claim=c&relation=r1',
  folder: '',
  note: '',
  version: 'one',
};
beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();vi.unstubAllGlobals();
});
describe('Shared notebook', () => {
  it('restores public topic filters without private graph or review parameters', () => {
    const path = readingPath(
      '/?work=1&topic=ph&claim=c&relation=r1&review=1&token=secret&studyTheme=chronic-pain&catalog=Authier&view=question',
    );
    expect(path).toBe(
      '/?catalog=Authier&studyTheme=chronic-pain&topic=ph&view=question&claim=c&relation=r1',
    );
    expect(readingPath(path)).toBe(path);
    expect(() => readingPath('//outside.example')).toThrow();
    expect(() => readingPath('javascript:alert(1)')).toThrow();
  });
  it('separates users and guests and prevents duplicates', () => {
    const guest = createNotebook(null);
    expect(guest.save(undefined, item)).toBe(true);
    expect(guest.save(undefined, item)).toBe(false);
    expect(createNotebook('a').snapshot().entries).toEqual([]);
    createNotebook('a').save(undefined, { ...item, note: 'my note' });
    expect(createNotebook('b').snapshot().entries).toEqual([]);
    expect(createNotebook(null).snapshot().entries).toEqual([item]);
  });
  it('preserves both findings of one claim and refuses stale edits across tabs', () => {
    const a = createNotebook(null);
    a.save(undefined, item);
    const b = createNotebook(null);
    b.save(undefined, { ...item, id: 'r2', path: '/?topic=ph&claim=c&relation=r2' });
    expect(a.save(item, { ...item, note: 'first' })).toBe(true);
    expect(b.save(item, { ...item, note: 'later' })).toBe(false);
    expect(b.snapshot().entries.map((e) => e.note)).toEqual(['', 'first']);
  });
  it('never overwrites corrupted or unsafe local data', () => {
    const store = createNotebook(null);
    store.save(undefined, item);
    const key = 'hyphagraph:notebook:1:guest';
    for (const raw of ['{', JSON.stringify([{ ...item, original: 'javascript:void(0)' }])]) {
      localStorage.setItem(key, raw);
      store.reload();
      expect(store.snapshot().error).toBe('readError');
      expect(store.save(undefined, item)).toBe(false);
      expect(localStorage.getItem(key)).toBe(raw);
    }
  });
  it('keeps unsaved changes out of the list if writes fail', () => {
    const store = createNotebook(null);
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {
      throw Error('quota');
    }});
    expect(store.save(undefined, item)).toBe(false);
    expect(store.snapshot()).toEqual({ entries: [], error: 'writeError' });
  });
  it('keeps a personal note while flagging and acknowledging a revised finding', () => {
    const store = createNotebook(null);
    store.save(undefined, { ...item, note: 'check' });
    render(
      <MemoryRouter initialEntries={[item.path]}>
        <NotebookContext.Provider value={store}>
          <Favorite kind="finding" id="r1" title="New" version="two" />
        </NotebookContext.Provider>
      </MemoryRouter>,
    );
    expect(store.snapshot().entries[0].changed).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'notebook.update · New' }));
    expect(store.snapshot().entries[0]).toMatchObject({
      note: 'check',
      version: 'two',
      title: 'New',
    });
    expect(store.snapshot().entries[0].changed).toBeUndefined();
  });
  it('adds a consultation with list context, classifies, searches and removes it', () => {
    const store = createNotebook(null);
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/',
            search: '?mode=physician&area=migraine&goal=practice&facet=care',
            state: {
              clinicalList: 'mode=physician&q=migraine&clinicalLevel=focused',
              other: 'secret',
            },
          },
        ]}
      >
        <NotebookContext.Provider value={store}>
          <Notebook />
          <Favorite kind="consultation" id="care" title="Migraine" />
        </NotebookContext.Provider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'notebook.add · Migraine' }));
    const stored = store.snapshot().entries[0];
    expect(stored.clinicalList).toContain('q=migraine');
    expect(stored.clinicalList).toContain('clinicalLevel=focused');
    expect(JSON.stringify(stored)).not.toContain('secret');
    fireEvent.click(screen.getByRole('button', { name: 'notebook.title' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByText('notebook.edit'));
    fireEvent.change(dialog.getByLabelText('notebook.note'), { target: { value: 'Hypothèse' } });
    fireEvent.change(dialog.getByLabelText('notebook.folder'), { target: { value: 'Revue' } });
    fireEvent.click(dialog.getByText('notebook.save'));
    expect(createNotebook(null).snapshot().entries[0]).toMatchObject({
      folder: 'Revue',
      note: 'Hypothèse',
    });
    const search = dialog.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(dialog.getByText('notebook.none')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'hypothese' } });
    expect(dialog.getByRole('link').getAttribute('href')).toBe(stored.path);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(dialog.getByText('notebook.delete'));
    expect(createNotebook(null).snapshot().entries).toEqual([]);
  });
});
