// Carry only public reading state across topics. Keep private review parameters out.
export function physicianSelection(params: URLSearchParams) {
  const keys = ['care', 'option', 'edition', 'published'];
  return Object.fromEntries(
    keys.filter((key) => params.has(key)).map((key) => [key, params.get(key)!]),
  );
}

export function publicationPath(card: { entry: string; id: string }) {
  return '/?' + new URLSearchParams({ mode: 'physician', care: card.entry, published: card.id });
}
