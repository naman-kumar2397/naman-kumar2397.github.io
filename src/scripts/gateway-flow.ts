/**
 * Canvas layer for src/components/GatewayFlow.astro, loaded on demand. Plain 2D canvas: no
 * dependencies. Every position comes from the figure's own HTML nodes, so the dots follow the
 * drawn layout at any width. Illustrative rates only.
 */

type P = { x: number; y: number };
type Route = { pts: P[]; len: number[]; total: number };
type Kind = 'req' | 'res' | 'log';
type Dot = {
  kind: Kind; route: Route; s: number; dir: 1 | -1; v: number; col: string; a: number;
  i: number; blocked?: boolean; client: number; provider: number; turned?: boolean; delay?: number;
};
type Ring = { x: number; y: number; col: string; t: number };

const RATE = 4.2; // requests a second, across all clients (illustrative)
const BLOCK = 0.07; // share turned back at the blocking check (illustrative)
const STREAM = 4; // response dots per answer: a streamed reply arrives in pieces

function cubic(a: P, b: P, c: P, d: P, n = 24): P[] {
  const out: P[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    out.push({
      x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    });
  }
  return out;
}
function route(pts: P[]): Route {
  const len = [0];
  for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
  return { pts, len, total: len[len.length - 1] };
}
function at(r: Route, s: number, hint: { i: number }): P {
  s = Math.max(0, Math.min(r.total, s));
  let i = Math.max(0, Math.min(hint.i, r.len.length - 2));
  while (i < r.len.length - 2 && r.len[i + 1] < s) i++;
  while (i > 0 && r.len[i] > s) i--;
  hint.i = i;
  const seg = r.len[i + 1] - r.len[i] || 1;
  const t = (s - r.len[i]) / seg;
  return { x: r.pts[i].x + (r.pts[i + 1].x - r.pts[i].x) * t, y: r.pts[i].y + (r.pts[i + 1].y - r.pts[i].y) * t };
}

export function start(fig: HTMLElement, reduce: MediaQueryList) {
  const stage = fig.querySelector<HTMLElement>('.stage')!;
  const canvas = fig.querySelector<HTMLCanvasElement>('canvas.fx')!;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const clientEls = [...stage.querySelectorAll<HTMLElement>('[data-role="client"]')];
  const providerEls = [...stage.querySelectorAll<HTMLElement>('[data-role="provider"]')];
  const checkEls = [...stage.querySelectorAll<HTMLElement>('[data-role="check"]')];
  const gatewayEl = stage.querySelector<HTMLElement>('[data-role="gateway"]')!;
  const observeEl = stage.querySelector<HTMLElement>('[data-role="observe"]')!;
  const blockIdx = Math.max(0, checkEls.findIndex((e) => e.hasAttribute('data-block')));
  // Weights: how often each client sends (illustrative). Claude Code only calls Anthropic models.
  const weights = clientEls.map((_, i) => [0.3, 0.16, 0.24, 0.16, 0.14][i] ?? 0.15);
  const anthropicOnly = clientEls.map((e) => /claude/i.test(e.textContent ?? ''));

  // Everything is computed in flow space: x along the flow, y across it. On the phone layout the
  // flow runs top to bottom, so the axes swap when reading the DOM and again when drawing.
  let W = 0, H = 0, dpr = 1, vertical = false;
  let clients: P[] = [], providers: P[] = [], checks: number[] = [], gw: P = { x: 0, y: 0 }, obs: P = { x: 0, y: 0 };
  let band = 0;
  let cols = { client: [] as string[], ok: '', no: '', log: '', accent: '' };
  const flash: { a: number; red: boolean }[] = checkEls.map(() => ({ a: 0, red: false }));
  let dots: Dot[] = [];
  let rings: Ring[] = [];
  let acc = 0;

  const centre = (el: HTMLElement): P => (vertical ? { x: el.offsetTop, y: el.offsetLeft } : { x: el.offsetLeft, y: el.offsetTop });
  function measure() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    vertical = sh > sw;
    W = vertical ? sh : sw; H = vertical ? sw : sh;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(sw * dpr); canvas.height = Math.round(sh * dpr);
    clients = clientEls.map(centre);
    providers = providerEls.map(centre);
    checks = checkEls.map((e) => (vertical ? e.offsetTop : e.offsetLeft));
    gw = centre(gatewayEl);
    obs = centre(observeEl);
    band = ((vertical ? checkEls[0]?.offsetWidth : checkEls[0]?.offsetHeight) ?? H * 0.25) / 2;
    dots = []; rings = [];
  }
  function colours() {
    const cs = getComputedStyle(stage);
    cols = {
      client: clientEls.map((e) => getComputedStyle(e).getPropertyValue('--c').trim() || cs.getPropertyValue('--accent').trim()),
      ok: cs.getPropertyValue('--c-ok').trim(),
      no: cs.getPropertyValue('--c-no').trim(),
      log: cs.getPropertyValue('--c-log').trim(),
      accent: cs.getPropertyValue('--accent').trim(),
    };
  }

  function requestRoute(ci: number, pi: number, lane: number): Route {
    const c = clients[ci], p = providers[pi];
    const x0 = checks[0] ?? gw.x + W * 0.1;
    const xn = (checks[checks.length - 1] ?? x0) + W * 0.025;
    const y = gw.y + lane;
    const a = cubic(c, { x: c.x + (gw.x - c.x) * 0.6, y: c.y }, { x: gw.x - (gw.x - c.x) * 0.35, y: gw.y }, gw);
    const b = cubic(gw, { x: gw.x + (x0 - gw.x) * 0.5, y: gw.y }, { x: x0 - (x0 - gw.x) * 0.3, y }, { x: x0, y }, 10);
    const d = cubic({ x: xn, y }, { x: xn + (p.x - xn) * 0.5, y }, { x: p.x - (p.x - xn) * 0.35, y: p.y }, p);
    return route([...a, ...b.slice(1), ...d]);
  }
  function spawnRequest() {
    let r = Math.random() * weights.reduce((x, y) => x + y, 0), ci = 0;
    while (ci < weights.length - 1 && (r -= weights[ci]) > 0) ci++;
    const pi = anthropicOnly[ci] || providers.length < 2 ? 0 : Math.random() < 0.6 ? 0 : 1;
    const lane = (Math.random() * 2 - 1) * band * 0.55;
    dots.push({
      kind: 'req', route: requestRoute(ci, pi, lane), s: 0, dir: 1, v: W * (0.2 + Math.random() * 0.05),
      col: cols.client[ci], a: 1, i: 0, blocked: Math.random() < BLOCK, client: ci, provider: pi,
    });
  }
  function spawnLog(from: P) {
    const mid = (from.y + obs.y) / 2;
    dots.push({
      kind: 'log', route: route(cubic(from, { x: from.x, y: mid }, { x: obs.x, y: mid }, obs, 16)), s: 0, dir: 1,
      v: W * 0.11, col: cols.log, a: 0.8, i: 0, client: -1, provider: -1,
    });
  }
  function spawnResponse(d: Dot) {
    const back = route(d.route.pts.map((p) => ({ x: p.x, y: p.y + 3 })).reverse());
    for (let k = 0; k < STREAM; k++) {
      dots.push({
        kind: 'res', route: back, s: 0, dir: 1, v: W * 0.3, col: cols.ok, a: 0.9, i: 0,
        client: d.client, provider: d.provider, delay: 0.25 + k * 0.09,
      });
    }
  }

  function step(dt: number) {
    acc += dt * RATE;
    while (acc >= 1) { acc -= 1; spawnRequest(); }
    for (const f of flash) f.a = Math.max(0, f.a - dt * 2.4);
    rings = rings.filter((r) => (r.t += dt) < 0.7);

    const next: Dot[] = [];
    for (const d of dots) {
      if (d.delay && (d.delay -= dt) > 0) { next.push(d); continue; }
      const prev = at(d.route, d.s, d);
      d.s += d.dir * d.v * dt;
      const now = at(d.route, d.s, d);
      if (d.kind === 'req' && d.dir === 1) {
        checks.forEach((x, k) => {
          if (prev.x < x && now.x >= x) {
            if (k === blockIdx && d.blocked) {
              flash[k] = { a: 1, red: true };
              d.dir = -1; d.turned = true; d.col = cols.no; d.v *= 0.8;
            } else {
              if (!flash[k].red || flash[k].a < 0.3) flash[k] = { a: Math.max(flash[k].a, 0.8), red: false };
            }
            // Every call is logged with usage metrics by the gateway, blocked or not.
            if (k === 0 && Math.random() < 0.7) spawnLog(gw);
          }
        });
      }
      if (d.kind === 'req' && d.turned) d.a -= dt * 0.9;
      if (d.s >= d.route.total) {
        if (d.kind === 'req') {
          rings.push({ ...providers[d.provider], col: cols.ok, t: 0 });
          spawnResponse(d);
          // ...and Bedrock writes its own invocation log.
          if (Math.random() < 0.7) spawnLog({ x: (checks[checks.length - 1] ?? gw.x) + W * 0.025, y: gw.y });
        }
        else if (d.kind === 'res' && Math.random() < 0.3) rings.push({ ...clients[d.client], col: cols.ok, t: 0 });
        else if (d.kind === 'log' && Math.random() < 0.5) rings.push({ ...obs, col: cols.log, t: 0 });
        continue;
      }
      if (d.s <= 0 || d.a <= 0) continue;
      next.push(d);
    }
    dots = next;
  }

  function draw() {
    if (vertical) ctx!.setTransform(0, dpr, dpr, 0, 0, 0); else ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, W, H);
    // Check gates light up as requests pass (red when one is turned back).
    checks.forEach((x, k) => {
      const f = flash[k];
      if (f.a <= 0.01) return;
      ctx!.globalAlpha = f.a;
      ctx!.strokeStyle = f.red ? cols.no : cols.accent;
      ctx!.lineWidth = 4; ctx!.lineCap = 'round';
      ctx!.shadowColor = ctx!.strokeStyle; ctx!.shadowBlur = 14;
      ctx!.beginPath(); ctx!.moveTo(x, gw.y - band * 0.9); ctx!.lineTo(x, gw.y + band * 0.9); ctx!.stroke();
    });
    ctx!.shadowBlur = 0;
    for (const r of rings) {
      const t = r.t / 0.7;
      ctx!.globalAlpha = (1 - t) * 0.7;
      ctx!.strokeStyle = r.col; ctx!.lineWidth = 1.5;
      ctx!.beginPath(); ctx!.arc(r.x, r.y, 7 + t * 14, 0, Math.PI * 2); ctx!.stroke();
    }
    for (const d of dots) {
      if (d.delay && d.delay > 0) continue;
      const hint = { i: d.i };
      const p = at(d.route, d.s, hint);
      const tail = at(d.route, d.s - d.dir * (d.kind === 'log' ? 6 : 12), hint);
      ctx!.globalAlpha = Math.max(0, d.a) * 0.45;
      ctx!.strokeStyle = d.col; ctx!.lineWidth = d.kind === 'req' ? 2.4 : 1.8; ctx!.lineCap = 'round';
      ctx!.beginPath(); ctx!.moveTo(tail.x, tail.y); ctx!.lineTo(p.x, p.y); ctx!.stroke();
      ctx!.globalAlpha = Math.max(0, d.a);
      ctx!.fillStyle = d.col;
      ctx!.beginPath(); ctx!.arc(p.x, p.y, d.kind === 'req' ? 2.4 : 1.7, 0, Math.PI * 2); ctx!.fill();
    }
    ctx!.globalAlpha = 1;
  }

  let raf = 0, last = 0, visible = true;
  const loop = (t: number) => {
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0);
    last = t;
    step(dt); draw();
    raf = requestAnimationFrame(loop);
  };
  const run = () => { if (!raf && visible && !reduce.matches && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };

  measure(); colours();
  // Pre-warm so the figure never starts empty.
  for (let k = 0; k < 90; k++) step(1 / 30);
  fig.classList.add('live');
  run();

  let lastW = stage.clientWidth;
  new ResizeObserver(() => { const w = stage.clientWidth; if (w && w !== lastW) { lastW = w; measure(); for (let k = 0; k < 90; k++) step(1 / 30); } }).observe(stage);
  new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting); if (visible) run(); else halt(); }).observe(fig);
  document.addEventListener('visibilitychange', () => (document.hidden ? halt() : run()));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colours);
  new MutationObserver(colours).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  reduce.addEventListener('change', () => {
    if (reduce.matches) { halt(); fig.classList.remove('live'); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    else { fig.classList.add('live'); run(); }
  });
}
