import type { APIRoute } from 'astro';
import { profile } from '../../data/profile';
import { postPath } from '../../lib/posts';
import { publishedPosts } from '../../lib/writing';

// RSS 2.0 by hand: a dozen lines, so no @astrojs/rss dependency.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ site }) => {
  const posts = await publishedPosts();
  const url = (path: string) => new URL(path, site).toString();
  const items = posts.map((p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${url(postPath(p.slug))}</link>
      <guid isPermaLink="true">${url(postPath(p.slug))}</guid>
      <pubDate>${p.date.toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
${p.tags.map((t) => `      <category>${esc(t)}</category>`).join('\n')}
    </item>`.replace(/\n\n/g, '\n'));
  // The latest post date, not the build time, so an unchanged feed stays byte-identical.
  const latest = Math.max(...posts.map((p) => (p.updated ?? p.date).valueOf()));
  const updated = posts.length ? `\n    <lastBuildDate>${new Date(latest).toUTCString()}</lastBuildDate>` : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(`${profile.name}: Writing`)}</title>
    <link>${url('/writing/')}</link>
    <description>${esc(`Notes by ${profile.name}, ${profile.role}, on running production systems.`)}</description>
    <language>en-AU</language>
    <atom:link href="${url('/writing/rss.xml')}" rel="self" type="application/rss+xml" />${updated}
${items.join('\n')}
  </channel>
</rss>
`;
  return new Response(xml.replace(/\n\n/g, '\n'), { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
