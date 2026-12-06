import { caseStudies } from '../data/caseStudies.ts';
import { postPath, type WritingPost } from './posts.ts';

/**
 * Indexable pages, generated from data so new case studies and posts are never missing from the
 * sitemap. /writing/ is only indexable once it lists a post (an empty index is noindex).
 */
export function sitemapPaths(posts: WritingPost[] = []): string[] {
  return [
    '/',
    '/resume/',
    '/journey/',
    '/lab/devops-loop/',
    ...caseStudies.filter((c) => c.feature).map((c) => `/projects/${c.id}/`),
    ...(posts.length ? ['/writing/', ...posts.map((p) => postPath(p.slug))] : []),
  ];
}
