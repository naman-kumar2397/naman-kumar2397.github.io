import type { APIRoute } from 'astro';
import { sitemapPaths } from '../lib/sitemap';
import { publishedPosts } from '../lib/writing';

export const GET: APIRoute = async ({ site }) => {
  const urls = sitemapPaths(await publishedPosts()).map((p) => `  <url><loc>${new URL(p, site).toString()}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};
