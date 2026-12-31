// The original batch shares a date. Later summaries carry their own date.
// Both dates are calendar days in Paris, never timestamps to convert to UTC.
export function practiceRecord<T extends { revision: string; date?: string }>(
  card: T,
  batchDate: string,
) {
  const { revision, date = batchDate, ...content } = card;
  const stamp = Date.parse(date + 'T00:00:00Z');
  if (
    typeof date !== 'string' ||
    !Number.isFinite(stamp) ||
    new Date(stamp).toISOString().slice(0, 10) !== date
  ) {
    throw new Error('Invalid clinical reading date: ' + date);
  }
  return { revision, date, content };
}
