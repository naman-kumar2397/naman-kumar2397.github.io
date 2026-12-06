/**
 * Client behaviour for /new: audience toggle, scroll-linked aurora, 3D portrait tilt,
 * scroll reveals and count-up numbers. No dependencies; everything degrades to a static,
 * complete page without JavaScript or with reduced motion.
 */
// Self-contained GoatCounter event (not src/scripts/track.ts: sharing it would re-chunk, and so
// change, the live pages' bundles). Cookie-free; silently skipped if count.js is not loaded.
function track(path: string, title = '') {
  try {
    const gc = (window as Window & { goatcounter?: { count?: (o: object) => void } }).goatcounter;
    gc?.count?.({ path, title, event: true });
  } catch { /* never break the page */ }
}

type Audience = 'recruiter' | 'technical';
const KEY = 'nk-audience';
const root = document.documentElement;
const motionOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

function current(): Audience {
  return root.getAttribute('data-audience') === 'technical' ? 'technical' : 'recruiter';
}

function syncButtons() {
  const a = current();
  document.querySelectorAll<HTMLButtonElement>('[data-audience-set]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.audienceSet === a));
  });
}

function setAudience(a: Audience) {
  if (a === current()) return;
  const views = document.getElementById('content');
  const header = document.querySelector<HTMLElement>('.bar');
  const apply = () => {
    root.setAttribute('data-audience', a);
    syncButtons();
    try { localStorage.setItem(KEY, a); } catch { /* private mode: still switches */ }
    // Reading deep in one view? Land at the start of the other one, not somewhere random.
    if (views) {
      const top = views.getBoundingClientRect().top + window.scrollY - (header?.offsetHeight ?? 0);
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
    }
    countUp(document);
  };
  const status = document.getElementById('audience-status');
  if (status) status.textContent = a === 'technical' ? 'Showing the technical view.' : 'Showing the recruiter view.';
  track(`audience/${a}`, `Audience: ${a}`);

  // The state change is always synchronous. Motion is decoration on top, and only starts in a
  // rendered frame: a browser that renders no frames still switches, it just does not animate.
  apply();
  armReveals();
  if (motionOK()) {
    root.classList.remove('switching');
    requestAnimationFrame(() => {
      root.classList.add('switching');
      window.setTimeout(() => root.classList.remove('switching'), 600);
    });
  }
}

function initToggle() {
  syncButtons();
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-audience-set]')];
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => setAudience(b.dataset.audienceSet as Audience));
    // Arrow keys move between the two segments, like a native segmented control.
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
      next.focus();
      setAudience(next.dataset.audienceSet as Audience);
    });
  });
  // Another tab changed the choice: follow it.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && (e.newValue === 'recruiter' || e.newValue === 'technical')) {
      root.setAttribute('data-audience', e.newValue);
      syncButtons();
    }
  });
}

/** Aurora washes drift with scroll: transform only, written on one element, once per frame. */
function initAurora() {
  const el = document.querySelector<HTMLElement>('.aurora');
  if (!el || !motionOK()) return;
  let queued = false;
  const update = () => {
    queued = false;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    el.style.setProperty('--p', (Math.min(1, scrollY / max)).toFixed(4));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/** Portrait card: follows a fine pointer with a damped spring; on touch, a gentle scroll tilt. */
function initTilt() {
  const stage = document.querySelector<HTMLElement>('[data-tilt]');
  if (!stage || !motionOK()) return;
  const card = stage.querySelector<HTMLElement>('.card3d');
  if (!card) return;
  let tx = 0, ty = 0, x = 0, y = 0, vx = 0, vy = 0, raf = 0, gx = 50, gy = 30;
  const K = 0.08, D = 0.72; // stiffness and damping per frame
  const frame = () => {
    vx = (vx + (tx - x) * K) * D;
    vy = (vy + (ty - y) * K) * D;
    x += vx; y += vy;
    card.style.setProperty('--rx', `${y.toFixed(2)}deg`);
    card.style.setProperty('--ry', `${x.toFixed(2)}deg`);
    card.style.setProperty('--gx', `${gx.toFixed(1)}%`);
    card.style.setProperty('--gy', `${gy.toFixed(1)}%`);
    raf = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) > 0.01 ? requestAnimationFrame(frame) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      tx = px * 16; ty = -py * 12; gx = 50 + px * 80; gy = 30 + py * 80;
      kick();
    });
    stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; gx = 50; gy = 30; kick(); });
  } else {
    const onScroll = () => {
      const r = stage.getBoundingClientRect();
      const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight));
      ty = p * 8; tx = p * -4; gy = 30 - p * 30;
      kick();
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
}

/**
 * Reveal on scroll. Hiding is opt-in and self-checking: reveals turn on (html.reveal-on) only
 * once the observer has proved it delivers, and turn off again if it ever goes quiet after being
 * (re)armed. So a browser that renders no frames never ends up with invisible sections.
 */
let revealIO: IntersectionObserver | null = null;
let ioTicks = 0;
function armReveals() {
  if (!revealIO) return;
  const pending = [...document.querySelectorAll('.reveal:not(.in)')];
  const before = ioTicks;
  // Re-observing makes the observer report every target once: proof that it is running.
  pending.forEach((el) => { revealIO!.unobserve(el); revealIO!.observe(el); });
  if (pending.length) window.setTimeout(() => { if (ioTicks === before) root.classList.remove('reveal-on'); }, 1000);
}
function initReveal() {
  if (!motionOK() || !('IntersectionObserver' in window)) return;
  revealIO = new IntersectionObserver((entries) => {
    if (ioTicks++ === 0) {
      // First delivery: the observer works here. Hide what is still below the fold, then reveal
      // as it scrolls in. Anything already on screen is marked in first, so it never blinks.
      for (const e of entries) if (e.isIntersecting) e.target.classList.add('in');
      root.classList.add('reveal-on');
    }
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('in'); revealIO!.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  armReveals();
  // Backstop on a plain timer (timers run even where frames and observers stall): anything on
  // screen that is still waiting to reveal is revealed. The observer is the fast path; this
  // only guarantees that nothing a reader is looking at can stay invisible.
  window.setInterval(() => {
    if (!root.classList.contains('reveal-on')) return;
    for (const el of document.querySelectorAll<HTMLElement>('.reveal:not(.in)')) {
      const r = el.getBoundingClientRect();
      if (r.height && r.top < innerHeight && r.bottom > 0) el.classList.add('in');
    }
  }, 400);

  // Flow diagrams animate only while on screen.
  const flows = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('running', e.isIntersecting);
  });
  document.querySelectorAll('[data-flow]').forEach((el) => flows.observe(el));
}

/** Numbers count up the first time they are seen. The final text is in the HTML already. */
const counted = new WeakSet<Element>();
let countIO: IntersectionObserver | null = null;
function animateCount(el: HTMLElement) {
  const final = el.dataset.count ?? el.textContent ?? '';
  const m = final.match(/^(~?)(\d+(?:\.\d+)?)(.*)$/);
  if (!m) return;
  const [, pre, num, post] = m;
  const target = parseFloat(num);
  const t0 = performance.now();
  const dur = 1100;
  // Whatever happens to frames from here on, the true number is back on screen.
  window.setTimeout(() => { el.textContent = final; }, dur + 200);
  el.textContent = `${pre}0${post}`;
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 4);
    el.textContent = `${pre}${Math.round(target * e)}${post}`;
    if (k < 1) requestAnimationFrame(step); else el.textContent = final;
  };
  requestAnimationFrame(step);
}
function countUp(scope: ParentNode) {
  if (!motionOK() || !('IntersectionObserver' in window)) return;
  countIO ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && !counted.has(e.target)) {
        counted.add(e.target);
        countIO!.unobserve(e.target);
        animateCount(e.target as HTMLElement);
      }
    }
  }, { threshold: 0.6 });
  scope.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    // The real number stays in the DOM until the count actually starts (in a rendered frame).
    if (!counted.has(el)) countIO!.observe(el);
  });
}

/**
 * Outcome signals (see README.md in this folder): which audience view was in use when someone
 * took an action that matters. Events only, cookie-free, nothing about the visitor is stored.
 */
function initOutcomes() {
  track(`new/landed/${current()}`, 'Landed on /new');
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.getAttribute('href') ?? '';
    let ev = '';
    if (href.endsWith('.pdf')) ev = 'resume-pdf';
    else if (href.startsWith('mailto:')) ev = 'contact-email';
    else if (href.includes('linkedin.com')) ev = 'contact-linkedin';
    else if (href.startsWith('/projects/')) ev = `case-study-open/${href.split('/')[2]}`;
    if (ev) track(`new/${current()}/${ev}`, ev);
  }, { capture: true });
}

export function initNew() {
  (window as Window & { __newReady?: boolean }).__newReady = true;
  initToggle();
  initReveal();
  initAurora();
  initTilt();
  countUp(document);
  initOutcomes();
}
