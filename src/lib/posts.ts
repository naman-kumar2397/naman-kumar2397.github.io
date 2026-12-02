/**
 * Plain helpers for Writing posts. No astro:content import here, so node --test and the
 * Markdown/sitemap builders can use them; src/lib/writing.ts loads the collection.
 */

/** A post as the rest of the site sees it (the collection entry, flattened). */
export interface WritingPost {
  slug: string;
  title: string;
  description: string;
  date: Date;
  updated?: Date;
  tags: string[];
  related?: string;
  draft: boolean;
  /** Raw Markdown body, without frontmatter. */
  body: string;
}

export const postPath = (slug: string) => `/writing/${slug}/`;

/** 2026-12-02. Dates are UTC midnight (see src/content.config.ts), so read them in UTC. */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** 2 December 2026 */
export const longDay = (d: Date) => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Minutes to read at ~220 words a minute, counting prose and code alike. */
export const readingMinutes = (md: string) => Math.max(1, Math.round(md.split(/\s+/).filter((w) => /\w/.test(w)).length / 220));

/** Newest first; ties broken by slug so the order is stable between builds. */
export const byNewest = (a: WritingPost, b: WritingPost) => b.date.valueOf() - a.date.valueOf() || a.slug.localeCompare(b.slug);

/**
 * <title> for a post, kept to 30-65 characters (scripts/seo-check.mjs). Very short titles get a
 * longer suffix; long ones drop the suffix, then the part after a colon, and only then get cut at
 * a word.
 */
export function postTitle(title: string, site = 'Naman Kumar'): string {
  const head = title.split(/:\s/)[0];
  const options = [`${title} | Writing | ${site}`, `${title} | Writing | ${site}, Lead SRE`, `${title} | ${site}`, title, `${head} | ${site}`, head];
  const fit = options.find((t) => t.length >= 30 && t.length <= 65);
  if (fit) return fit;
  return `${title.slice(0, 64).replace(/[\s,;:]+\S*$/, '')}…`;
}
