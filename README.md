# naman-kumar2397.github.io

Personal site: a career told as `git log --graph`. Astro + TypeScript, static output, deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.

## Editing content

All content is typed data; components only render it. Every claim must be traceable to the resume.

- `src/data/profile.ts`: hero copy, impact metrics, experience (`top: true` marks the 3 to 5 headline points per role), skills and the full resume used by the PDF.
- `src/data/caseStudies.ts`: flagship case studies. Sections without source material stay empty (`TODO`) and are not rendered.
- `src/data/journey.ts`: the git log. Branches and commits, oldest first. Lanes, spans, Open/Merged state and HEAD are computed in `src/lib/layout.ts`. `milestone: true` puts a commit in the curated Highlights view; `tag` marks awards and certifications. Blank dates are unknown and marked `TODO`.

### Writing (blog posts)

Posts are Markdown files in `src/content/writing/`. To add one, create `src/content/writing/<slug>.md` (the file name is the URL: lowercase words joined by hyphens) with this frontmatter:

```yaml
---
title: "Plain title of the post"
description: "One or two sentences, at most 160 characters. Used as the meta description and in the RSS feed."
date: 2026-12-02          # YYYY-MM-DD
updated: 2026-12-09       # optional, YYYY-MM-DD
tags: [amazon-bedrock, observability]
related: claude-bedrock-proxy   # optional: id of a case study in src/data/caseStudies.ts that has a page
draft: true               # the default; set draft: false to publish
---
```

Start the body at `##` headings: the page already has the title as its only `<h1>`. Code fences are highlighted at build time (GitHub light/dark themes, no JavaScript).

Drafts (`draft: true`, or no `draft` field) appear in `npm run dev` only, marked as drafts. A production build leaves them out everywhere: no page, no Markdown version, not in the `/writing/` list, header count, sitemap, RSS feed or llms files. Setting `draft: false` publishes the post at `/writing/<slug>/` with a Markdown version at `/writing/<slug>.md`, and adds it to `/writing/`, `/writing/rss.xml`, the sitemap and `/llms.txt`. The build fails if the frontmatter is invalid or `related` names a case study without a page. While there are no published posts, `/writing/` shows "No posts yet." and is `noindex`.

After changing resume or headline content, regenerate the committed assets:

```sh
npm run assets   # builds, then renders /resume -> public/resume.pdf and /og -> public/og.png (needs Chromium; set CHROMIUM_PATH)
```

## Page structure

Home-page sections: Overview (hero + metrics) · Experience · Projects (case studies) · Skills · Contact. Then, after a divider and marked with a page icon, the pages of their own: Journey (git log with Highlights/Full history and filters) · Writing (under `/writing/`). Everything renders without JavaScript; JS adds the graph, the curated view and filters.

Motion: see [docs/MOTION.md](docs/MOTION.md) for the motion tokens, controller contract and inventory.

## Commands

```sh
npm install
npm run dev       # http://localhost:4321
npm test          # layout engine and content checks
npm run build     # astro check + static build to dist/
npm run check:layout  # after a build: renders every page at 4 widths x 2 themes and flags
                      # elements touching dividers, overlapping controls, clipped text,
                      # small tap targets, misaligned connectors and horizontal overflow;
                      # then, with motion on, checks the 3D architecture diagrams' labels
                      # and that they cause no layout shift
npm run check:seo     # after a build: titles/descriptions, canonicals, share images, one h1,
                      # alt text, JSON-LD, internal links, sitemap coverage (no browser)
npm run check:ai      # after a build: AI crawlers allowed in robots.txt, llms.txt structure and
                      # links, a Markdown alternate for every page, Person JSON-LD, no-JS facts
npm run check:bundle  # after a build: every JS chunk under 140 KB gzipped, and no three.js
                      # reachable from the home page (no browser)
# All four run in CI on pull requests and gate every deploy to main.
```

## Analytics

[GoatCounter](https://www.goatcounter.com): open-source and cookie-free, so no consent banner. Stats at https://namankumar.goatcounter.com. The code lives in `src/lib/analytics.ts`; `/og/` render pages are excluded and localhost is never counted.

Page views come from count.js, or a 1x1 `<noscript>` pixel when JavaScript is off. `src/scripts/track.ts` adds custom events from one delegated listener, so components need no per-link hooks (an optional `data-track-from="..."` names where a link sits; otherwise the enclosing section id, `header`, `nav` or `footer` is used). Events are queued until count.js loads and dropped quietly if it never does. Still no cookies, stored identifiers or fingerprinting.

- `resume-pdf/<from>`, `contact-email/<from>`, `contact-linkedin/<from>`: resume PDF, email and LinkedIn links
- `case-study-open/<id>/<from>`: a link to `/projects/<id>/`
- `outbound/<host>`: any other external link
- `read-outcomes/<id>`, `read-end/<id>`: a case study's "Verified outcomes" and closing call to action came into view (once per page load)
- `journey-view/<highlights|full>`, `journey-filter/<type|company>/<value|all>`: career log view and filter changes

Campaigns: when sharing, tag the link with `?ref=` (GoatCounter also reads `utm_source`) so it shows as the referrer, e.g. `https://naman-kumar2397.github.io/?ref=linkedin` or `https://naman-kumar2397.github.io/resume/?ref=email`.

## AI and agentic search

Every indexable page has a Markdown version (`/index.md`, `/resume.md`, `/projects/<id>.md`, `/writing.md`, `/writing/<slug>.md`), linked from the page with `<link rel="alternate" type="text/markdown">`. `/llms.txt` maps the site ([llmstxt.org](https://llmstxt.org)) and `/llms-full.txt` holds everything in one file. All of it is generated from `src/data/` and `src/content/writing/` by `src/lib/markdown.ts`, so it never drifts from the HTML. `robots.txt` explicitly allows search, assistant and training crawlers.

## Credits

- [thinking-orbs](https://github.com/Jakubantalik/thinking-orbs) by Jakub Antalik (MIT): the dotted orb animations.
- [three.js](https://threejs.org) (MIT): the log-stream particles.
