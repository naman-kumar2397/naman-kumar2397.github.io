import type { APIRoute } from 'astro';
import { llmsFullTxt } from '../lib/markdown';
import { publishedPosts } from '../lib/writing';

export const GET: APIRoute = async () => new Response(llmsFullTxt(await publishedPosts()), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
