/**
 * Hero portrait ring: the real photo shows sharp from the first frame, and a ring of dots
 * sampled from the photo's own pixels fades in and orbits just outside it. No dot is ever
 * drawn over the face. The ring slows to a stop after RING_RUN seconds (WCAG 2.2.2) and
 * orbits again while the photo is hovered.
 *
 * Gate (decided before first paint by the inline script in Hero.astro, which adds `.fx` to
 * the photo wrapper): JS on, no reduced motion (html.motion), no Save-Data, desktop layout.
 */

const FADE_IN = 0.6; // seconds for the ring to fade in
const RING_RUN = 10; // seconds of orbit before slowing to a stop
const RING_STOP = 1.6; // seconds to slow down
const STEP = 4; // CSS px between sampled pixels
const RING_SHARE = 3; // every Nth sampled pixel joins the ring

type Dot = { r: number; g: number; b: number; ringR: number; ringA: number; ringW: number; ringZ: number };

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));

export function initPortrait(wrap: HTMLElement) {
  const canvas = wrap.querySelector<HTMLCanvasElement>('canvas.portrait-fx');
  const img = wrap.querySelector<HTMLImageElement>('img');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !img || !ctx) return;

  const dark = matchMedia('(prefers-color-scheme: dark)');
  let W = 0, dpr = 1, dots: Dot[] = [];
  let raf = 0, last = 0, clock = 0, visible = true;
  // Sample from a plain copy of the chosen file: an <img> with srcset reports a
  // density-corrected natural size that does not match its bitmap, which skewed the crop.
  let src: HTMLImageElement = img;
  // Ring angle advances with its own clock so it can slow to a stop and start again on hover.
  let ringClock = 0, ringSpeed = 1, ringUntil = RING_RUN;

  function build() {
    const css = canvas!.clientWidth;
    const photo = img!.getBoundingClientRect().width;
    if (!css || !photo) return false;
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = css;
    const PR = photo / 2;
    canvas!.width = Math.round(css * dpr);
    canvas!.height = Math.round(css * dpr);
    const c = css / 2, size = Math.round(PR * 2);
    // Sample the photo as displayed (object-fit: cover onto a square) on a STEP px grid.
    const off = document.createElement('canvas');
    off.width = off.height = size;
    const o = off.getContext('2d', { willReadFrequently: true });
    if (!o) return false;
    const ratio = (src.naturalWidth || 1) / (src.naturalHeight || 1);
    const dw = ratio >= 1 ? size * ratio : size, dh = ratio >= 1 ? size : size / ratio;
    o.drawImage(src, (size - dw) / 2, (size - dh) / 2, dw, dh);
    let data: Uint8ClampedArray;
    try { data = o.getImageData(0, 0, size, size).data; } catch { return false; }
    dots = [];
    let k = 0;
    for (let y = STEP / 2; y < size; y += STEP) {
      for (let x = STEP / 2; x < size; x += STEP) {
        const dx = x - size / 2, dy = y - size / 2;
        if (dx * dx + dy * dy > (PR - 1) * (PR - 1)) continue;
        if (k++ % RING_SHARE !== 0) continue;
        const i = (Math.floor(y) * size + Math.floor(x)) * 4;
        const lane = Math.random();
        dots.push({
          r: data[i], g: data[i + 1], b: data[i + 2],
          // Every lane sits outside the photo's edge, so the face is never covered.
          ringR: PR + 7 + lane * Math.max(4, c - PR - 11),
          ringA: Math.atan2(dy, dx),
          ringW: 0.5 - lane * 0.22, // inner lanes orbit slightly faster
          ringZ: Math.random() * Math.PI * 2,
        });
      }
    }
    return true;
  }

  function draw(t: number) {
    const c = W / 2;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, W, W);
    const fade = ease(t / FADE_IN);
    const lift = (dark.matches ? 55 : 0);
    for (const d of dots) {
      const ang = d.ringA + d.ringW * ringClock;
      const wob = Math.sin(d.ringZ + ringClock * 1.3) * 0.5 + 0.5;
      ctx!.fillStyle = `rgba(${Math.min(255, d.r + lift)},${Math.min(255, d.g + lift)},${Math.min(255, d.b + lift)},${fade * (0.45 + 0.55 * wob)})`;
      ctx!.beginPath();
      ctx!.arc(c + Math.cos(ang) * d.ringR, c + Math.sin(ang) * d.ringR, 0.55 + 0.75 * wob, 0, Math.PI * 2);
      ctx!.fill();
    }
  }

  function tick(now: number) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    // After RING_RUN seconds of orbit the ring eases to a stop; hover sets a new deadline.
    const target = clock < ringUntil ? 1 : 0;
    ringSpeed += (target - ringSpeed) * Math.min(1, dt / (RING_STOP / 3));
    ringClock += dt * ringSpeed;
    draw(clock);
    const moving = clock < FADE_IN || ringSpeed > 0.002;
    if (moving && visible && !document.hidden) raf = requestAnimationFrame(tick);
    else last = 0;
  }

  const run = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick); };

  function start() {
    if (!build()) return;
    canvas!.classList.add('on');
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) run(); }).observe(canvas!);
    document.addEventListener('visibilitychange', run);
    // Hover: orbit again for another RING_RUN seconds.
    wrap.addEventListener('pointerenter', () => { if (clock >= FADE_IN) { ringUntil = clock + RING_RUN; run(); } });
    dark.addEventListener('change', () => { if (!raf) draw(clock); });
    let resizeT = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = window.setTimeout(() => { if (build() && !raf) draw(Math.max(clock, FADE_IN)); }, 150);
    }, { passive: true });
    run();
  }

  const begin = () => {
    const copy = new Image();
    copy.decoding = 'async';
    copy.onload = () => { src = copy; start(); };
    copy.src = img.currentSrc || img.src;
  };
  if (img.complete && img.naturalWidth) begin();
  else img.addEventListener('load', begin, { once: true });
}
