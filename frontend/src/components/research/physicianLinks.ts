// Carry only public reading state across topics. Keep private review parameters out.
export function physicianSelection(params: URLSearchParams) {
  const keys = ['care', 'option', 'edition'];
  return Object.fromEntries(
    keys.filter((key) => params.has(key)).map((key) => [key, params.get(key)!]),
  );
}
