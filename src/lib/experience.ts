// View model for the home page's Experience section: one entry per role in src/data/profile.ts,
// with what the git-flavoured views need (branch ref and file name, colour, ranked points).
import { experience, type Point, type Role } from '../data/profile.ts';
import { branches, type Branch } from '../data/journey.ts';

export interface RoleView extends Role {
  /** Anchor id of the role's file card; also the long-standing `#role-<branch>` link target. */
  id: string;
  /** Branch ref, e.g. `work/latitude`. */
  ref: string;
  /** File name, from the branch name, e.g. `latitude.md`. */
  file: string;
  /** Short company label in the role list, from the branch, e.g. `Latitude`. */
  company: string;
  /** CSS colour from the same token the git log uses for this branch. */
  colour: string;
  current: boolean;
  /** `top: true` points first, then the rest; the first two are shown, the others expand. */
  ranked: Point[];
}

export const VISIBLE_LINES = 2;

export function roleViews(): RoleView[] {
  const B = branches as Record<string, Branch>;
  return experience.map((r) => {
    const b = B[r.branch];
    const name = b?.name ?? `work/${r.branch}`;
    return {
      ...r,
      id: `role-${r.branch}`,
      ref: name,
      file: `${name.split('/').pop()}.md`,
      company: b?.label ?? r.employer,
      colour: `var(--c-${b?.colour ?? 'gray'})`,
      current: r.period.includes('Present'),
      ranked: [...r.points.filter((p) => p.top), ...r.points.filter((p) => !p.top)],
    };
  });
}

/** Summary facts for the PR header and the Conversation sidebar. */
export function experienceSummary(roles: RoleView[]) {
  const achievements = roles.reduce((n, r) => n + r.points.length, 0);
  const startYear = roles.map((r) => r.period.match(/\d{4}/)?.[0]).filter(Boolean).sort()[0];
  const start = roles[roles.length - 1].period.split('–')[0].trim();
  const head = roles.find((r) => r.current) ?? roles[0];
  const stack = [...new Set(roles.flatMap((r) => r.stack))].slice(0, 14);
  return { achievements, startYear, start, head, stack };
}
