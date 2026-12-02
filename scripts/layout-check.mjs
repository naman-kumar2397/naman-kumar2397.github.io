// Layout lint: renders every page at several widths and both colour schemes, lets all
// motion settle, then measures the DOM for common visual defects:
//   flush      an element sits directly on a divider line (border-top/bottom) with < 4px gap
//   overlap    two interactive elements overlap
//   clipped    text is cut off by its own box (overflow hidden without an ellipsis)
//   target     an interactive element is smaller than 24x24px (WCAG 2.5.8)
//   align      a connector line (::after) and its arrowhead (::before) are off-centre (> 0.5px)
//   overflow   the page scrolls horizontally
// A motion-on pass for the git universe homepage (/home-alternate/): desktop with WebGL
// (SwiftShader) at 1366x768 and 1440x900, phone canvas at 390x844, both schemes:
//   universe   wrong mode, the opening never ending, not exactly 7 stop headings, the name, fact
//              row or resume button outside the first viewport or not fully shown at rest, the
//              readout not naming the stop in view, a stop's caption not shown at its stop, a
//              caption overlapping another (at each stop and mid-flight), (desktop) a WebGL scene
//              that does not animate, horizontal overflow, CLS >= 0.05 over load and a full scroll
// Then a second pass with motion on (WebGL through SwiftShader) for pages with a 3D architecture
// diagram (.arch3d), once its view is ready:
//   arch3d     labels overlap each other or leave the stage, the toggle is under 24px, the
//              page shifts (CLS >= 0.001), or the view never gets ready without a proper
//              fallback (list shown, toggle hidden); also with a stored list choice and
//              with WebGL disabled
// Usage: npm run build && npm run check:layout [-- --url http://localhost:4321]
// Exits non-zero if anything is found. Chromium: CHROMIUM_PATH or the Playwright cache.
import { chromium } from 'playwright-core';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const urlArg = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
const ride = existsSync('dist/home-alternate/index.html') ? ['/home-alternate/'] : [];
const pages = ['/', ...ride, ...readdirSync('dist/projects', { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join('dist/projects', d.name, 'index.html')))
  // skip redirect stubs (meta refresh to a moved page)
  .filter((d) => !readFileSync(join('dist/projects', d.name, 'index.html'), 'utf8').includes('http-equiv="refresh"'))
  .map((d) => `/projects/${d.name}/`),
  // The Writing index (even when empty) and every published post.
  ...(existsSync('dist/writing/index.html') ? ['/writing/'] : []),
  ...(existsSync('dist/writing') ? readdirSync('dist/writing', { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join('dist/writing', d.name, 'index.html')))
    .map((d) => `/writing/${d.name}/`) : [])];
const widths = [360, 768, 1024, 1366];
const schemes = ['light', 'dark'];

const executablePath = [process.env.CHROMIUM_PATH, '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find((p) => p && existsSync(p));
let server;
let base = urlArg;
if (!base) {
  const { preview } = await import('astro');
  server = await preview({ server: { port: 4398 }, logLevel: 'error' });
  base = 'http://localhost:4398';
}
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });

function audit() {
  const out = [];
  // Visible box after clipping by any overflow-hidden/clip ancestor (e.g. a collapsed preview).
  const clippedRect = (el) => {
    let r = el.getBoundingClientRect();
    let box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowY) || ['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX)) {
        const ar = a.getBoundingClientRect();
        box = { left: Math.max(box.left, ar.left), top: Math.max(box.top, ar.top), right: Math.min(box.right, ar.right), bottom: Math.min(box.bottom, ar.bottom) };
      }
    }
    return box;
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('[hidden],[aria-hidden="true"],.sr-only')) return false;
    const b = clippedRect(el);
    return b.right - b.left > 1 && b.bottom - b.top > 1;
  };
  // Bottom of what a reader actually sees in an element: its text and its controls/media,
  // not padding or the boxes of wrapper elements.
  const contentBottom = (root) => {
    let bottom = -Infinity;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim() || !visible(n.parentElement)) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const rr of range.getClientRects()) bottom = Math.max(bottom, rr.bottom);
    }
    for (const c of root.querySelectorAll('a.btn, button, select, input, img, svg, picture, .chip, .topic, .state')) {
      if (visible(c)) bottom = Math.max(bottom, c.getBoundingClientRect().bottom);
    }
    return bottom;
  };
  const name = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = [...el.classList].filter((c) => !c.startsWith('astro-')).slice(0, 2).map((c) => `.${c}`).join('');
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${id}${cls} "${text}"`;
  };

  // flush: a divider (border-top) touching the previous sibling, or a border-bottom touching the next.
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.position === 'absolute' || cs.position === 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && parseFloat(cs.borderLeftWidth) === 0) {
      let p = el.previousElementSibling;
      while (p && !visible(p)) p = p.previousElementSibling;
      if (p && getComputedStyle(p).position !== 'absolute') {
        // Measure the sibling's visible content, not its box: padding inside it is real spacing.
        const cb = contentBottom(p);
        if (!Number.isFinite(cb)) continue;
        const gap = r.top - cb;
        if (gap >= -0.5 && gap < 4) out.push(['flush', `${name(p)} touches divider ${name(el)} (gap ${gap.toFixed(1)}px)`]);
      }
    }
  }

  // overlap: interactive elements whose boxes intersect.
  const inter = [...document.querySelectorAll('a[href], button, summary, select, input')].filter(visible);
  const boxes = inter.map((el) => { const b = clippedRect(el); return [el, { ...b, width: b.right - b.left, height: b.bottom - b.top }]; });
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, ra] = boxes[i]; const [b, rb] = boxes[j];
    if (a.contains(b) || b.contains(a)) continue;
    const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ix > 1 && iy > 1) out.push(['overlap', `${name(a)} overlaps ${name(b)}`]);
  }

  // clipped: text cut off without an ellipsis.
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || !el.childNodes.length) continue;
    const cs = getComputedStyle(el);
    if (!['hidden', 'clip'].includes(cs.overflowX) || cs.textOverflow === 'ellipsis') continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (el.scrollWidth > el.clientWidth + 1) out.push(['clipped', `${name(el)} (${el.scrollWidth}px content in ${el.clientWidth}px)`]);
  }

  // target size (WCAG 2.5.8, 24px). Inline links inside running text are exempt.
  // Spacing exception: an undersized target passes if a 24px circle on its centre doesn't
  // intersect another target (or its circle).
  const centre = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
  for (const [el, r] of boxes) {
    const inline = getComputedStyle(el).display === 'inline' && el.closest('p, li, dd, td');
    if (inline || (r.width >= 24 && r.height >= 24)) continue;
    const [cx, cy] = centre(r);
    const crowded = boxes.some(([o, or]) => {
      if (o === el || o.contains(el) || el.contains(o)) return false;
      const nx = Math.max(or.left, Math.min(cx, or.right)), ny = Math.max(or.top, Math.min(cy, or.bottom));
      return Math.hypot(cx - nx, cy - ny) < 12 + (or.width < 24 || or.height < 24 ? 12 : 0);
    });
    if (crowded) out.push(['target', `${name(el)} is ${r.width.toFixed(0)}x${r.height.toFixed(0)}px with another target within 24px`]);
  }

  // align: paired absolutely positioned pseudo-elements (connector line + arrowhead) must share
  // a centre line across the connector's direction.
  const pseudoBox = (el, which) => {
    const cs = getComputedStyle(el, which);
    if (cs.content === 'none' || cs.content === 'normal' || cs.position !== 'absolute' || cs.display === 'none') return null;
    const w = parseFloat(cs.width), h = parseFloat(cs.height);
    if (!(w > 0) || !(h > 0)) return null;
    const m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
    const left = parseFloat(cs.left), top = parseFloat(cs.top);
    if (Number.isNaN(left) || Number.isNaN(top)) return null;
    return { cx: left + w / 2 + m.m41, cy: top + h / 2 + m.m42, w, h };
  };
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const line = pseudoBox(el, '::after'), head = pseudoBox(el, '::before');
    if (!line || !head) continue;
    const thin = Math.min(line.w, line.h) <= 4; // only real connector lines
    if (!thin || Math.max(head.w, head.h) > 16) continue;
    const horizontal = line.w > line.h;
    const diff = horizontal ? Math.abs(line.cy - head.cy) : Math.abs(line.cx - head.cx);
    if (diff > 0.5) out.push(['align', `${name(el)}: arrowhead is ${diff.toFixed(1)}px off the connector line`]);
  }

  if (document.documentElement.scrollWidth > innerWidth) out.push(['overflow', `page is ${document.documentElement.scrollWidth}px wide at ${innerWidth}px`]);
  return out;
}

const findings = new Map();
for (const path of pages) for (const w of widths) for (const scheme of schemes) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
  await page.goto(base + path, { waitUntil: 'networkidle' });
  for (const f of await page.evaluate(audit)) {
    const key = `${path} ${f[0]}: ${f[1]}`;
    findings.set(key, [...(findings.get(key) || []), `${w}${scheme === 'dark' ? 'd' : ''}`]);
  }
  await page.close();
}
await browser.close();

// Motion-on pass for the 3D diagrams. `?settle` (a test hook in arch3d.ts) skips the build-in
// and packet cycles.
function audit3d() {
  const out = [];
  const fig = document.querySelector('.arch3d');
  const stage = fig.querySelector('.scene').getBoundingClientRect();
  const labels = [...fig.querySelectorAll('.a3-card, .a3-chip')].map((el) => [el, el.getBoundingClientRect()]);
  const name = (el) => `${el.className.split(' ')[0]} "${el.textContent.trim().slice(0, 30)}"`;
  for (const [el, r] of labels) {
    if (r.left < stage.left - 0.5 || r.top < stage.top - 0.5 || r.right > stage.right + 0.5 || r.bottom > stage.bottom + 0.5) out.push(`${name(el)} is outside the stage`);
  }
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    const [a, ra] = labels[i]; const [b, rb] = labels[j];
    const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ix > 0.5 && iy > 0.5) out.push(`${name(a)} overlaps ${name(b)}`);
  }
  const t = fig.querySelector('.dg-toggle').getBoundingClientRect();
  if (t.width < 24 || t.height < 24) out.push(`toggle is ${t.width.toFixed(0)}x${t.height.toFixed(0)}px`);
  return out;
}
const pages3d = pages.filter((p) => /class="[^"]*\barch3d\b/.test(readFileSync(join('dist', p, 'index.html'), 'utf8')));
// Figure widths across the 3D range (720-896px) and the narrow side of it.
const widths3d = [784, 832, 900, 940, 1366];
const launch3d = (extra = []) => chromium.launch({
  ...(executablePath ? { executablePath } : { channel: 'chrome' }),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...extra],
});
// Sums layout shifts (CLS) from the first paint, before any page script runs.
const watchShifts = () => {
  window.__cls = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
};
const run3d = async (browser, { path, w, scheme, tag = '', init = [] }, check) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme });
  await ctx.addInitScript(watchShifts);
  for (const fn of init) await ctx.addInitScript(fn);
  const page = await ctx.newPage();
  await page.goto(`${base}${path}?settle`, { waitUntil: 'networkidle' });
  const report = (msg) => {
    const key = `${path} arch3d${tag}: ${msg}`;
    findings.set(key, [...(findings.get(key) || []), `${w}${scheme === 'dark' ? 'd' : ''}`]);
  };
  const wide = await page.evaluate(() => {
    const fig = document.querySelector('.arch3d');
    fig.scrollIntoView({ block: 'center' });
    return fig.clientWidth >= 720;
  });
  await check(page, wide, report);
  const cls = await page.evaluate(() => window.__cls);
  if (cls >= 0.001) report(`layout shift ${cls.toFixed(4)} (CLS must stay under 0.001)`);
  await ctx.close();
};
const state3d = () => {
  const fig = document.querySelector('.arch3d');
  return { shown: fig.classList.contains('is-3d'), toggle: !fig.querySelector('.dg-toggle').hidden };
};

const gl = await launch3d();
for (const path of pages3d) for (const w of widths3d) for (const scheme of schemes) {
  await run3d(gl, { path, w, scheme }, async (page, wide, report) => {
    if (!wide) {
      if ((await page.evaluate(state3d)).shown) report('3D view shown in a figure narrower than 720px');
      return;
    }
    // Ready, or a legitimate fallback: the board didn't fit, so the list shows and no toggle is offered.
    const settled = await page.waitForFunction(() => {
      const fig = document.querySelector('.arch3d');
      return fig.dataset.arch3d === 'ready' || (fig.dataset.arch3d === 'fallback' && !fig.classList.contains('is-3d') && fig.querySelector('.dg-toggle').hidden);
    }, null, { timeout: 30000 }).then(() => true, () => false);
    const st = await page.evaluate(state3d);
    if (!settled) report(st.toggle ? '3D view never became ready, but the toggle is offered' : '3D view never became ready');
    else if (st.shown) for (const f of await page.evaluate(audit3d)) report(f);
    await page.waitForTimeout(300);
  });
}
// A stored choice of the list: no shift, list shown, toggle offered to switch back.
for (const path of pages3d) for (const w of [900, 1366]) {
  await run3d(gl, { path, w, scheme: 'light', tag: ' (list preferred)', init: [() => localStorage.setItem('arch3d-view', 'list')] }, async (page, wide, report) => {
    await page.waitForTimeout(2500);
    const st = await page.evaluate(state3d);
    if (st.shown) report('3D view shown although the list was chosen');
    if (wide && !st.toggle) report('toggle missing in list mode');
  });
}
await gl.close();
// No WebGL at all: no shift, list shown, no toggle.
const noGl = await launch3d(['--disable-3d-apis']);
for (const path of pages3d) for (const w of [900, 1366]) {
  await run3d(noGl, { path, w, scheme: 'light', tag: ' (no WebGL)' }, async (page, _wide, report) => {
    await page.waitForTimeout(2500);
    const st = await page.evaluate(state3d);
    if (st.shown || st.toggle) report('3D view or its toggle shown without WebGL');
  });
}
await noGl.close();
// Motion-on pass for the git universe homepage (/home-alternate/): desktop with WebGL (SwiftShader)
// at 1366x768 and 1440x900, and the phone canvas at 390x844, both schemes.
const capOverlaps = () => {
  const caps = [...document.querySelectorAll('.u-cap-in')].filter((el) => {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.bottom > 0 && r.top < innerHeight;
  }).map((el) => [el.closest('.u-stop').id, el.getBoundingClientRect()]);
  const out = [];
  for (let i = 0; i < caps.length; i++) for (let j = i + 1; j < caps.length; j++) {
    const [a, ra] = caps[i], [b, rb] = caps[j];
    if (Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > 0.5 && Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top) > 0.5) out.push(`caption ${a} overlaps caption ${b}`);
  }
  return out;
};
if (ride.length) {
  const ub = await launch3d();
  for (const [w, h] of [[1366, 768], [1440, 900], [390, 844]]) for (const scheme of schemes) {
    const ctx = await ub.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
    await ctx.addInitScript(watchShifts);
    const page = await ctx.newPage();
    const report = (msg) => {
      const key = `/home-alternate/ universe: ${msg}`;
      findings.set(key, [...(findings.get(key) || []), `${w}x${h}${scheme === 'dark' ? 'd' : ''}`]);
    };
    await page.goto(`${base}/home-alternate/`, { waitUntil: 'networkidle' });
    const want = w >= 900 ? 'gl' : 'flat';
    const mode = await page.evaluate(() => document.documentElement.dataset.u);
    if (mode !== want) report(`mode is ${mode} (want ${want})`);
    if (want === 'gl') {
      // The opening plays once and ends at rest by itself.
      const rested = await page.waitForFunction(() => document.querySelector('.u-hero').dataset.phase === 'rest', null, { timeout: 15000 }).then(() => true, () => false);
      if (!rested) report('the opening never reached its end state');
      await page.waitForTimeout(2200);
    } else await page.waitForTimeout(600);
    const first = await page.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); return { bottom: r.bottom, o: Number(getComputedStyle(el).opacity) }; };
      return { facts: box('.u-hero .facts'), resume: box('.u-hero .btn-primary'), h1: box('.u-hero h1'), h2: document.querySelectorAll('.u-stop h2').length };
    });
    if (first.h2 !== 7) report(`${first.h2} stop headings (want 7)`);
    for (const [name, b] of Object.entries({ 'name': first.h1, 'fact row': first.facts, 'resume button': first.resume })) {
      if (b.bottom > h) report(`hero ${name} ends at ${b.bottom.toFixed(0)}px, below the first viewport`);
      if (b.o < 0.99) report(`hero ${name} is not fully visible at rest (opacity ${b.o})`);
    }
    // Each stop: the readout names the stop in view, its caption shows, no caption overlaps another.
    const settles = await page.evaluate(() => [...document.querySelectorAll('.u-stop')].map((s) => ({ id: s.id, y: Number(s.dataset.settle), ref: s.dataset.ref, rev: s.dataset.rev })));
    let prev = 0;
    for (const s of settles) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), (prev + s.y) / 2);
      await page.waitForTimeout(150);
      for (const f of await page.evaluate(capOverlaps)) report(`mid-flight before ${s.id}: ${f}`);
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), s.y);
      await page.waitForTimeout(350);
      const st = await page.evaluate((id) => {
        const cap = document.querySelector(`#${id} .u-cap-in`).getBoundingClientRect();
        return { readout: document.querySelector('.u-readout').textContent.trim().split(/\s+/), o: Number(getComputedStyle(document.querySelector(`#${id} .u-cap-in`)).opacity), inView: cap.top >= 0 && cap.bottom <= innerHeight };
      }, s.id);
      if (st.readout[0] !== s.rev || st.readout[1] !== s.ref) report(`at ${s.id} the readout says "${st.readout.join(' ')}" (want ${s.rev} ${s.ref})`);
      if (st.o < 0.99 || !st.inView) report(`at ${s.id} its caption is not fully shown (opacity ${st.o}, in view ${st.inView})`);
      for (const f of await page.evaluate(capOverlaps)) report(`at ${s.id}: ${f}`);
      prev = s.y;
    }
    if (want === 'gl') {
      // The scene must be animating, not a still: two captures at the same scroll position differ.
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), settles[1].y);
      await page.waitForTimeout(800);
      const a = (await page.screenshot({ type: 'png' })).toString('base64');
      await page.waitForTimeout(600);
      const b = (await page.screenshot({ type: 'png' })).toString('base64');
      if (a === b) report('the WebGL scene is not animating');
    }
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(300);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) report('page scrolls horizontally');
    const cls = await page.evaluate(() => window.__cls);
    if (cls >= 0.05) report(`layout shift ${cls.toFixed(4)} (CLS must stay under 0.05)`);
    await ctx.close();
  }
  await ub.close();
}

if (server) await server.stop();

if (!findings.size) {
  console.log(`layout-check: clean (${pages.length} pages x ${widths.length} widths x ${schemes.length} schemes; universe motion pass: ${ride.length ? '1366x768, 1440x900 and 390x844' : 'none'}; 3D: ${pages3d.length} pages x ${widths3d.length} widths x ${schemes.length} schemes, plus list-preferred and no-WebGL runs, CLS < 0.001)`);
} else {
  for (const [k, where] of findings) console.log(`${k}  [${[...new Set(where)].join(', ')}]`);
  console.log(`\nlayout-check: ${findings.size} finding(s)`);
  process.exitCode = 1;
}
