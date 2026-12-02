// SEO lint over the built site (dist/). No browser needed. For every page:
//   title 30-65 chars and unique · meta description 70-160 chars and unique · canonical is the
//   absolute page URL (a noindex page that declares a canonical: an absolute URL on the site) · og:title/og:description/og:image/twitter:card present · share image exists
//   and is 1200x630 · exactly one <h1> · <html lang> · every <img> has alt · JSON-LD parses and
//   has @context · internal links and assets resolve.
// Writing: each post page has BlogPosting JSON-LD (dates, author #person) and links the RSS
//   feed; the feed exists; no draft in src/content/writing is built, listed or in the sitemap.
// Site-wide: robots.txt points at the sitemap; sitemap URLs exist and are indexable; every
//   indexable page is in the sitemap.
// Usage: npm run build && npm run check:seo   (exits non-zero on any failure)
import { existsSync, readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const SITE = 'https://naman-kumar2397.github.io';
const fails = [];
let checks = 0;
const check = (ok, page, msg) => { checks++; if (!ok) fails.push(`${page}: ${msg}`); };

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') ? [p] : [];
});
const urlPath = (file) => '/' + relative(DIST, file).replace(/index\.html$/, '').replace(/\\/g, '/');
const attr = (tag, name) => (tag.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i')) || [])[1];
const meta = (html, key) => {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    if (attr(tag, 'name') === key || attr(tag, 'property') === key) return attr(tag, 'content');
  }
};
const decode = (s = '') => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const pngSize = (file) => {
  const fd = openSync(file, 'r'); const b = Buffer.alloc(24); readSync(fd, b, 0, 24, 0); closeSync(fd);
  return b.toString('ascii', 12, 16) === 'IHDR' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
};
const fileFor = (path) => {
  const clean = decodeURI(path.split('#')[0].split('?')[0]);
  const p = join(DIST, clean);
  return [p, join(p, 'index.html'), p + '.html'].find((x) => existsSync(x) && statSync(x).isFile());
};

// Search-engine ownership files (e.g. Google's /google<hex>.html) are plain text, not pages.
const isVerification = (path) => /^\/google[0-9a-f]+\.html$/.test(path);
const pages = walk(DIST).map((file) => ({ file, path: urlPath(file), html: readFileSync(file, 'utf8') })).filter((p) => !isVerification(p.path));
const isRedirect = (h) => /http-equiv="refresh"/i.test(h);
const isNoindex = (h) => /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(h);
const indexable = pages.filter((p) => !isRedirect(p.html) && !isNoindex(p.html) && !p.path.startsWith('/og/') && p.path !== '/404.html');

const titles = new Map(); const descs = new Map();
for (const { path, html } of indexable) {
  const title = decode((html.match(/<title>([^<]*)<\/title>/i) || [])[1]);
  check(title && title.length >= 30 && title.length <= 65, path, `title length ${title?.length ?? 0} (want 30-65): "${title}"`);
  titles.set(title, [...(titles.get(title) || []), path]);
  const desc = decode(meta(html, 'description'));
  check(desc && desc.length >= 70 && desc.length <= 160, path, `meta description length ${desc?.length ?? 0} (want 70-160)`);
  descs.set(desc, [...(descs.get(desc) || []), path]);
  const canonical = attr((html.match(/<link[^>]+rel="canonical"[^>]*>/i) || [''])[0], 'href');
  check(canonical === SITE + path, path, `canonical "${canonical}" should be "${SITE + path}"`);
  for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type', 'twitter:card']) check(!!meta(html, k), path, `missing ${k}`);
  // og:type must match the page's structured data (Article and BlogPosting pages are 'article').
  // Top-level types only: a Blog lists its posts as nested BlogPostings.
  const ldTypes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1])['@type']; } catch { return null; } });
  if (ldTypes.some((t) => t === 'Article' || t === 'BlogPosting')) check(meta(html, 'og:type') === 'article', path, `og:type is "${meta(html, 'og:type')}" but the page is an Article`);
  const og = meta(html, 'og:image');
  if (og) {
    const f = og.startsWith(SITE) ? fileFor(og.slice(SITE.length)) : null;
    check(!!f, path, `og:image ${og} not found in build`);
    if (f && f.endsWith('.png')) { const sz = pngSize(f); check(sz && sz[0] === 1200 && sz[1] === 630, path, `og:image is ${sz?.join('x')} (want 1200x630)`); }
  }
  check((html.match(/<h1[\s>]/gi) || []).length === 1, path, `has ${(html.match(/<h1[\s>]/gi) || []).length} <h1> (want 1)`);
  check(/<html[^>]+lang="[a-z]{2}/i.test(html), path, 'missing <html lang>');
  for (const img of html.match(/<img\b[^>]*>/gi) || []) check(/\balt="/i.test(img), path, `img without alt: ${img.slice(0, 80)}`);
  for (const block of html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi) || []) {
    const json = block.replace(/^<script[^>]*>|<\/script>$/gi, '');
    let parsed = null; try { parsed = JSON.parse(json); } catch { /* reported below */ }
    check(parsed && parsed['@context'] === 'https://schema.org', path, 'JSON-LD does not parse or lacks @context');
  }
  for (const ref of [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1])) {
    if (ref.startsWith('//')) continue;
    check(!!fileFor(ref), path, `broken internal link/asset ${ref}`);
  }
}
// A noindex page may point its canonical elsewhere (an alternate of the home page), but then
// it must be an absolute URL on this site.
for (const { path, html } of pages.filter((p) => isNoindex(p.html) && !isRedirect(p.html))) {
  const canonical = attr((html.match(/<link[^>]+rel="canonical"[^>]*>/i) || [''])[0], 'href');
  if (canonical !== undefined) check(canonical.startsWith(`${SITE}/`), path, `noindex page canonical "${canonical}" is not an absolute URL on ${SITE}`);
}
for (const [t, ps] of titles) check(ps.length === 1, ps.join(', '), `duplicate title "${t}"`);
for (const [, ps] of descs) check(ps.length === 1, ps.join(', '), `duplicate meta description`);

// Sitemap and robots.
const sitemap = existsSync(join(DIST, 'sitemap.xml')) ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
check(!!sitemap, '/sitemap.xml', 'missing');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const loc of locs) {
  const page = pages.find((p) => SITE + p.path === loc);
  check(!!page, '/sitemap.xml', `${loc} does not exist`);
  if (page) check(!isNoindex(page.html) && !isRedirect(page.html), '/sitemap.xml', `${loc} is noindex or a redirect`);
}
for (const p of indexable) check(locs.includes(SITE + p.path), '/sitemap.xml', `indexable page ${p.path} missing from sitemap`);
const robots = existsSync(join(DIST, 'robots.txt')) ? readFileSync(join(DIST, 'robots.txt'), 'utf8') : '';
check(robots.includes(`Sitemap: ${SITE}/sitemap.xml`), '/robots.txt', 'does not reference the sitemap');

// Writing. Posts are /writing/<slug>/; drafts (draft: true, or no draft field) must not ship.
const posts = indexable.filter((p) => /^\/writing\/[^/]+\/$/.test(p.path));
for (const { path, html } of posts) {
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return {}; } });
  const post = ld.find((x) => x['@type'] === 'BlogPosting');
  check(!!post, path, 'no BlogPosting JSON-LD');
  if (post) {
    check(/^\d{4}-\d{2}-\d{2}/.test(post.datePublished ?? '') && /^\d{4}-\d{2}-\d{2}/.test(post.dateModified ?? ''), path, 'BlogPosting needs datePublished and dateModified');
    check(post.author?.['@id'] === `${SITE}/#person`, path, 'BlogPosting author should be the site #person');
  }
  check(ld.some((x) => x['@type'] === 'BreadcrumbList'), path, 'no BreadcrumbList JSON-LD');
  check(/<link[^>]+type="application\/rss\+xml"/.test(html), path, 'does not link the RSS feed');
}
const rss = existsSync(join(DIST, 'writing/rss.xml')) ? readFileSync(join(DIST, 'writing/rss.xml'), 'utf8') : '';
check(rss.includes('<rss'), '/writing/rss.xml', 'missing');
for (const { path } of posts) check(rss.includes(`<link>${SITE}${path}</link>`), '/writing/rss.xml', `${path} not in the feed`);
const srcDir = 'src/content/writing';
const drafts = existsSync(srcDir)
  ? readdirSync(srcDir).filter((f) => f.endsWith('.md') && !/^draft:\s*false\s*$/m.test((readFileSync(join(srcDir, f), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || ''))
  : [];
for (const f of drafts) {
  const slug = f.replace(/\.md$/, '');
  check(!existsSync(join(DIST, 'writing', slug)) && !existsSync(join(DIST, 'writing', `${slug}.md`)), `draft ${f}`, 'was built');
  check(!sitemap.includes(`/writing/${slug}/`) && !rss.includes(`/writing/${slug}/`), `draft ${f}`, 'is in the sitemap or feed');
}

const score = Math.round(((checks - fails.length) / checks) * 100);
if (fails.length) { for (const f of fails) console.log(`FAIL ${f}`); }
console.log(`seo-check: ${checks - fails.length}/${checks} checks passed (${score}%) across ${indexable.length} indexable pages`);
if (fails.length) process.exitCode = 1;
