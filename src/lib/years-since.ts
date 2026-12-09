/** Whole years since `start` ("YYYY-MM"), rounded to nearest: 6 months or more rounds up.
 *  No imports, so the browser script can use it without pulling in the site data. */
export function yearsSince(start: string, now = new Date()): number {
  const [y, m] = start.split('-').map(Number);
  const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  return Math.floor((months + 6) / 12);
}
