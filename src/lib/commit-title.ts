// Plain-language title for a row in the career log. The data keeps real git messages
// ("Merge branch 'work/cvent'", "feat: …") for the expanded git-show view; the row a visitor
// scans reads as a sentence instead.
import type { Branch, Commit } from '../data/journey.ts';

const PREFIX = /^(feat|fix|perf|init|chore|ci|docs|refactor|award|cert|sec|test|release)(\([^)]*\))?:\s*/i;

const sentence = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function commitTitle(c: Commit, branches: Record<string, Branch>): string {
  if (c.kind !== 'merge') return sentence(c.message.replace(PREFIX, ''));
  const src = c.source ? branches[c.source] : undefined;
  if (!src) return c.message;
  // Keep any outcome written after the branch name: "Merge branch 'x': live in production".
  const outcome = c.message.match(/^Merge(?: branch '[^']*')?:\s*(.+)$/)?.[1];
  const name = src.type === 'education' ? (src.org ?? src.label) : src.label;
  const verb = src.type === 'project' ? 'Shipped' : src.type === 'education' ? 'Graduated from' : 'Moved on from';
  return outcome ? `${verb} ${name} – ${outcome}` : `${verb} ${name}`;
}
