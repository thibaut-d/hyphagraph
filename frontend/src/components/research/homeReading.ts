export type HomeReading = 'physician' | 'research';

// A reading preference is local to this browser and this signed-in account.
function storageKey(userId: string) {
  if (!userId) throw new Error('A home reading preference requires a user ID.');
  return 'hyphagraph.homeReading.' + userId;
}

export function readHomeReading(userId?: string): HomeReading {
  if (!userId) return 'physician';
  const mode = window.localStorage.getItem(storageKey(userId));
  if (mode === null) return 'physician';
  if (mode === 'physician' || mode === 'research') return mode;
  throw new Error('Invalid home reading preference.');
}

export function saveHomeReading(userId: string, mode: HomeReading) {
  window.localStorage.setItem(storageKey(userId), mode);
}
