export type Direction = 1 | 0 | -1;

/** Same formulas as backend/app/services/inference (claims.py, math.py). */
export function computeReading(studies: Array<{ weight: number; direction: Direction }>) {
  const votes = studies.filter((s) => s.weight > 0);
  const total = votes.reduce((sum, s) => sum + s.weight, 0);
  const signed = votes.reduce((sum, s) => sum + s.weight * s.direction, 0);
  const absolute = votes.reduce((sum, s) => sum + s.weight * Math.abs(s.direction), 0);
  return {
    score: total > 0 ? signed / total : null,
    confidence: total > 0 ? 1 - Math.exp(-total) : 0,
    disagreement: absolute > 0 ? 1 - Math.abs(signed) / absolute : 0,
  };
}
