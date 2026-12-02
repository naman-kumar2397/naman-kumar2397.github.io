/**
 * GoatCounter (https://www.goatcounter.com): open-source, cookie-free visit counts, no
 * consent banner needed. Stats: https://namankumar.goatcounter.com. count.js ignores
 * localhost, so dev, CI checks and asset rendering are never counted.
 *
 * Besides page views, src/scripts/track.ts sends custom events (no cookies, no stored or
 * fingerprinted identifiers), detected from links and landmarks so components need no hooks:
 *   resume-pdf/<from>             a link to the PDF resume
 *   contact-email/<from>          a mailto: link
 *   contact-linkedin/<from>       a LinkedIn link
 *   case-study-open/<id>/<from>   a link to /projects/<id>/
 *   outbound/<host>               any other external link
 *   read-outcomes/<id>            a case study's "Verified outcomes" came into view
 *   read-end/<id>                 a case study's closing call to action came into view
 *   journey-view/<highlights|full>, journey-filter/<type|company>/<value|all>   career log
 * <from> is the nearest data-track-from, else the enclosing section id, header, nav or
 * footer, else the page. Without JavaScript a 1x1 pixel (pixel() below) counts the view.
 * Campaigns: share links with ?ref=<source> (e.g. /?ref=linkedin); GoatCounter records it
 * as the referrer.
 */
export const GOATCOUNTER = 'https://namankumar.goatcounter.com/count';

/** No-JS tracking pixel for a page path (GoatCounter's documented /count?p=<path>); slashes
    stay readable, anything unusual is percent-encoded. */
export const pixel = (path: string) => `${GOATCOUNTER}?p=${encodeURI(path).replace(/[?&#+]/g, encodeURIComponent)}`;
