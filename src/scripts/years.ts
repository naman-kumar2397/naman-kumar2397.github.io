import { yearsSince } from '../lib/years-since.ts';

// Keep the build-time years of experience correct between deploys (same formula as the build).
export function initYears() {
  document.querySelectorAll<HTMLElement>('[data-years-since]').forEach((el) => {
    el.textContent = String(yearsSince(el.dataset.yearsSince!));
  });
}
