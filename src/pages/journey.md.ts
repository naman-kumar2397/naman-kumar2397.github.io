import type { APIRoute } from 'astro';
import { journeyMd } from '../lib/markdown';

export const GET: APIRoute = () => new Response(journeyMd(), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
