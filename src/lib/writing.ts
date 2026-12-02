/**
 * The Writing collection, filtered once for every consumer (pages, header count, sitemap,
 * RSS, llms files), so a draft can't leak through one path the others exclude.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { byNewest, type WritingPost } from './posts';

export type PostEntry = CollectionEntry<'writing'>;

// Drafts render in `astro dev` (marked as drafts) so they can be previewed; production builds
// never see them.
const visible = (e: PostEntry) => import.meta.env.DEV || !e.data.draft;

export const toPost = (e: PostEntry): WritingPost => ({ slug: e.id, ...e.data, body: e.body ?? '' });

/** Visible entries, newest first (for pages that need render()). */
export async function postEntries(): Promise<PostEntry[]> {
  const entries = await getCollection('writing', visible);
  return entries.sort((a, b) => byNewest(toPost(a), toPost(b)));
}

/** Visible posts, newest first. */
export async function publishedPosts(): Promise<WritingPost[]> {
  return (await postEntries()).map(toPost);
}
