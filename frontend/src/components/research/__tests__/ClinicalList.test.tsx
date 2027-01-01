import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { DiscoveryGuide } from '../DiscoveryGuide';
// DiscoveryGuide loads this page lazily. Load it here, outside the timed queries.
import '../PracticeGuide';

const scrollIntoView = HTMLElement.prototype.scrollIntoView;
const list = '/?mode=physician&area=migraine&goal=practice&clinicalSort=az';
const id = 'migraine-acute-treatment';

function Previous() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Previous</button>;
}

function visit(path: string, mobile = true) {
  vi.stubGlobal('matchMedia', () => ({
    matches: mobile,
    addEventListener() {},
    removeEventListener() {},
  }));
  const align = vi.fn();
  HTMLElement.prototype.scrollIntoView = align;
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  const { container } = render(
    <MemoryRouter initialEntries={['/', path]}>
      <Previous />
      <DiscoveryGuide physician lang="fr" guidance={null} renderQuestions={() => null} />
    </MemoryRouter>,
  );
  return {
    align,
    scroll,
    row: () => container.querySelector<HTMLAnchorElement>(`[data-question="${id}"]`)!,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
});

describe('Clinical question navigation', () => {
  it.each(['link', 'browser'])('returns to the same filtered row via %s', async (via) => {
    const { align, scroll, row } = visit(list);
    await screen.findByText('Migraine', { selector: 'h2' });
    expect(scroll).not.toHaveBeenCalled();
    vi.spyOn(row(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 340, 300, 58));
    fireEvent.click(row());

    const back = await screen.findByText(/Retour aux questions/);
    expect(back).toHaveFocus();
    expect(back).toHaveAttribute('href', list);
    expect(align.mock.contexts).toEqual([back]);

    fireEvent.click(via === 'link' ? back : screen.getByText('Previous'));
    await screen.findByText('Migraine', { selector: 'h2' });
    expect(row()).toHaveFocus();
    expect(scroll).toHaveBeenCalledExactlyOnceWith(0, -340);
    expect(align).toHaveBeenCalledTimes(1);
  });

  it('opens an addressed consultation at its title unless an anchor is specified', () => {
    const { align } = visit('/?mode=physician&goal=consultation&facet=consultation-06');
    const title = document.querySelector('[data-consultation-title]');
    expect(title).toHaveFocus();
    expect(align.mock.contexts).toEqual([title]);
  });

  it('does not reposition a shared consultation with an anchor', () => {
    const { align } = visit('/?mode=physician&goal=consultation&facet=consultation-06#references');
    expect(align).not.toHaveBeenCalled();
  });

  it('opens shared mobile questions at the title with precautions before actions', async () => {
    const { align } = visit(list + '&facet=migraine-cgrp-injections');
    const warning = await screen.findByText('Précautions et limites');
    const heading = document.querySelector('[data-practice-guide] h2');
    expect(heading).toHaveFocus();
    expect(align.mock.contexts).toEqual([heading]);
    expect(warning.compareDocumentPosition(screen.getByText('En consultation'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('respects a shared link with an explicit anchor', async () => {
    const { align, scroll } = visit(list + '&facet=' + id + '#references');
    await screen.findByText('Historique de cette fiche');
    expect(screen.queryByText(/Retour aux questions/)).not.toBeInTheDocument();
    expect(align).not.toHaveBeenCalled();
    expect(scroll).not.toHaveBeenCalled();
  });

  it('keeps the existing opening on larger screens and restores the selected row', async () => {
    const { row, scroll, align } = visit(list, false);
    await screen.findByText('Migraine', { selector: 'h2' });
    vi.spyOn(row(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 387, 300, 58));
    fireEvent.click(row());
    const back = await screen.findByText(/Retour aux questions/);
    expect(back).not.toHaveFocus();
    expect(back.closest('[data-discovery]')).toHaveFocus();
    expect(align.mock.contexts).toEqual([back.closest('[data-discovery]')]);
    fireEvent.click(back);
    await screen.findByText('Migraine', { selector: 'h2' });
    expect(row()).toHaveFocus();
    expect(scroll).toHaveBeenCalledExactlyOnceWith(0, -387);
    expect(align).toHaveBeenCalledTimes(1);
  });
});
