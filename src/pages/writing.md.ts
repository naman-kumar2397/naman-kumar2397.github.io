import type { APIRoute } from 'astro';
import { writingIndexMd } from '../lib/markdown';
import { publishedPosts } from '../lib/writing';

export const GET: APIRoute = async () => new Response(writingIndexMd(await publishedPosts()), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
