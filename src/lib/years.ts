import { experience, profile } from '../data/profile.ts';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Career start as "YYYY-MM": the start of the earliest role's period (e.g. "Jan 2019 – Oct 2019"). */
function careerStart(): string {
  const starts = experience.map((r) => {
    const m = /^([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(r.period);
    const mi = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
    if (!m || mi < 0) throw new Error(`years: cannot parse start of period "${r.period}"`);
    return `${m[2]}-${String(mi + 1).padStart(2, '0')}`;
  });
  return starts.sort()[0];
}

export const START_MONTH = careerStart();

/** Whole years since `start` ("YYYY-MM"), rounded to nearest: 6 months or more rounds up. */
export function yearsSince(start: string, now = new Date()): number {
  const [y, m] = start.split('-').map(Number);
  const months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  return Math.floor((months + 6) / 12);
}

export const yearsOfExperience = (now = new Date()): number => yearsSince(START_MONTH, now);

/** Profile summary with the computed years filled in (profile.summary holds a `{years}` token). */
export const profileSummary = (): string => profile.summary.replace('{years}', String(yearsOfExperience()));
