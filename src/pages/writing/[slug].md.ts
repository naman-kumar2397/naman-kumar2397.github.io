import type { APIRoute, GetStaticPaths } from 'astro';
import type { WritingPost } from '../../lib/posts';
import { postMd } from '../../lib/markdown';
import { publishedPosts } from '../../lib/writing';

export const getStaticPaths: GetStaticPaths = async () => (await publishedPosts()).map((p) => ({ params: { slug: p.slug }, props: { p } }));

export const GET: APIRoute = ({ props }) => new Response(postMd(props.p as WritingPost), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
