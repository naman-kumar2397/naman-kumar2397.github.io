import type { APIRoute } from 'astro';
import { devopsLoopMd } from '../../lib/markdown';

export const GET: APIRoute = () => new Response(devopsLoopMd(), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
