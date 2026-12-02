import type { APIRoute } from 'astro';
import { llmsTxt } from '../lib/markdown';
import { publishedPosts } from '../lib/writing';

/** https://llmstxt.org: a Markdown map of the site for AI assistants. */
export const GET: APIRoute = async () => new Response(llmsTxt(await publishedPosts()), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
