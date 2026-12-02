// GoatCounter custom events (https://www.goatcounter.com/help/events), detected from the
// page itself so components need no per-link attributes. Cookie-free: nothing is stored and
// nothing identifies the visitor; each event is just a path and a title.
//
// Events: resume-pdf/<from>, contact-email/<from>, contact-linkedin/<from>,
// case-study-open/<id>/<from>, outbound/<host>, read-outcomes/<id>, read-end/<id>,
// journey-view/<highlights|full>, journey-filter/<type|company>/<value|all>.

type GC = { count?: (o: { path: string; title?: string; event?: boolean }) => void };
type Ev = { path: string; title: string };

const queue: Ev[] = [];
let tries = 0;
let timer = 0;

// count.js loads async (and may be blocked or never load): hold events until its API exists,
// retrying for a while, and drop them quietly if it never arrives.
function flush() {
  const gc = (window as Window & { goatcounter?: GC }).goatcounter;
  if (typeof gc?.count === 'function') {
    while (queue.length) {
      const e = queue.shift()!;
      try { gc.count({ path: e.path, title: e.title, event: true }); } catch { /* never break the page */ }
    }
    return;
  }
  if (!timer && queue.length && tries < 20) {
    tries++;
    timer = window.setTimeout(() => { timer = 0; flush(); }, 1000);
  }
}

// Same event twice within a moment (double click, capture + bubble) counts once.
let last = '';
let lastAt = 0;
export function track(path: string, title = '') {
  const now = Date.now();
  if (path === last && now - lastAt < 400) return;
  last = path;
  lastAt = now;
  if (queue.length < 30) queue.push({ path, title: title.replace(/\s+/g, ' ').trim().slice(0, 80) });
  flush();
}

// The case study this page is, if any: /projects/<id>/.
const caseStudyId = () => /^\/projects\/([\w-]+)\/?$/.exec(location.pathname)?.[1] ?? null;

// Where on the page a link sits: an explicit data-track-from, else the nearest landmark.
function fromOf(el: Element): string {
  const tagged = el.closest('[data-track-from]')?.getAttribute('data-track-from');
  if (tagged) return tagged;
  const box = el.closest('section[id], header, nav, footer');
  if (box?.tagName === 'SECTION') return box.id;
  if (box) return box.tagName.toLowerCase();
  const cs = caseStudyId();
  return cs ? `case-study:${cs}` : 'page';
}

function onLink(e: MouseEvent) {
  if (e.type === 'auxclick' && e.button !== 1) return; // middle click opens a tab too
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a) return;
  let url: URL;
  try { url = new URL(a.href, location.href); } catch { return; }
  const title = a.textContent?.trim() || a.getAttribute('aria-label') || '';
  const host = url.hostname.replace(/^www\./, '');
  const from = () => fromOf(a);
  const cs = url.origin === location.origin && /^\/projects\/([\w-]+)\/?$/.exec(url.pathname);

  if (/\.pdf$/i.test(url.pathname)) track(`resume-pdf/${from()}`, title);
  else if (url.protocol === 'mailto:') track(`contact-email/${from()}`, title);
  else if (/(^|\.)linkedin\.com$/.test(host)) track(`contact-linkedin/${from()}`, title);
  else if (cs) track(`case-study-open/${cs[1]}/${from()}`, title);
  else if (/^https?:$/.test(url.protocol) && url.origin !== location.origin) track(`outbound/${host}`, title);
}

// Read depth on a case study: once each when the outcomes and the closing call to action show.
function initReadDepth(id: string) {
  if (!('IntersectionObserver' in window)) return;
  const once = (sel: string, event: string, threshold: number) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting && en.intersectionRatio >= threshold)) {
        io.disconnect();
        track(`${event}/${id}`, el.textContent || '');
      }
    }, { threshold });
    io.observe(el);
  };
  once('#out', 'read-outcomes', 0.5);
  once('#cta-h', 'read-end', 0);
}

// Career log controls. Only trusted (user) events count, so GitLog's own initial render and
// its programmatic resets are never reported.
function onJourney(e: Event) {
  if (!e.isTrusted) return;
  const t = e.target as Element | null;
  if (!t?.closest?.('#journey')) return;
  if (e.type === 'click') {
    const b = t.closest<HTMLButtonElement>('button[data-view]');
    // Capture phase runs before GitLog's handler: a press on the active view changes nothing.
    if (b && b.getAttribute('aria-pressed') !== 'true') track(`journey-view/${b.dataset.view}`, b.textContent || '');
  } else if (t instanceof HTMLSelectElement && t.dataset.filter) {
    track(`journey-filter/${t.dataset.filter}/${t.value || 'all'}`, t.selectedOptions[0]?.textContent || '');
  }
}

let started = false;
export function initTracking() {
  if (started) return;
  started = true;
  const opts = { capture: true, passive: true };
  document.addEventListener('click', onLink, opts);
  document.addEventListener('auxclick', onLink, opts);
  document.addEventListener('click', onJourney, opts);
  document.addEventListener('change', onJourney, opts);
  const cs = caseStudyId();
  if (cs) initReadDepth(cs);
  // Anything queued before count.js arrived goes out once the page has loaded.
  window.addEventListener('load', flush, { once: true });
}
