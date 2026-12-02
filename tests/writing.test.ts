import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { caseStudies } from '../src/data/caseStudies.ts';
import { postTitle } from '../src/lib/posts.ts';

// The build validates the full schema (src/content.config.ts); this reads the two fields it
// needs straight from the frontmatter so it runs without Astro.
const dir = 'src/content/writing';
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')) : [];
const field = (fm: string, key: string) => fm.match(new RegExp(`^${key}:\\s*["']?([^"'\\n#]*?)["']?\\s*(?:#.*)?$`, 'm'))?.[1];
const posts = files.map((file) => {
  const fm = readFileSync(`${dir}/${file}`, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  return { file, draft: field(fm, 'draft') !== 'false', related: field(fm, 'related') || undefined };
});

test('post file names are URL slugs', () => {
  for (const { file } of posts) assert.match(file, /^[a-z0-9]+(-[a-z0-9]+)*\.md$/, file);
});

test("each published post's related case study exists and has a page", () => {
  const pages = new Set(caseStudies.filter((c) => c.feature).map((c) => c.id));
  for (const p of posts.filter((x) => !x.draft && x.related)) assert.ok(pages.has(p.related!), `${p.file}: related "${p.related}" is not a case study with a page`);
});

test('post <title>s stay within 30-65 characters', () => {
  for (const t of ['Short', 'Building a governed AI gateway on Amazon Bedrock: what the docs didn\'t tell me', 'x'.repeat(90)]) {
    const s = postTitle(t);
    assert.ok(s.length >= 30 && s.length <= 65, `${s.length}: ${s}`);
  }
});
