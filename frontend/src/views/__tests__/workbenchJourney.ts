import { screen, within } from '@testing-library/react';

// These journeys keep a single session across many views. Even in isolation,
// computing accessible names across several MUI screens can take over a minute on a two-core machine.
export const journeyOptions = { timeout: 180_000 };

export function journeyButton(name: string | RegExp) {
  // Avoid computing accessible names for the entire page behind a modal.
  const dialog = screen.queryByRole('dialog');
  return within(dialog ?? document.body).getByRole('button', { name });
}
