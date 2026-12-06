# /new — Aurora Depth home page (preview)

Self-contained: nothing here is imported by the live site, and nothing outside this folder (and
`src/pages/new.astro`) was changed to build it. Design system: `naman-kumar2397/design`
(derived tokens in `tokens.css`; no material from its private `mirror/`).

## What we are betting on (Lean UX)

Assumptions, riskiest first:

1. **Visitors will notice and use the audience toggle.** (high risk, high uncertainty)
2. Recruiters act sooner on an outcome-first page than on the engineering-flavoured classic home.
3. Recruiter is the right default: most first-time visitors are hiring, not engineering.

Hypotheses, with success criteria agreed before looking at data (GoatCounter events, 4 weeks
or 200 visits to /new, whichever comes later):

| # | We believe… | We'll know when… | Invalidated if… |
|---|---|---|---|
| H1 | engineers will switch to the technical view | `audience/technical` ≥ 15% of `new/landed/recruiter` | < 5% switch: make the choice a first-screen question instead |
| H2 | recruiters reach the résumé or email faster | `new/recruiter/resume-pdf` + `contact-email` per visit ≥ the classic home's `resume-pdf` + `contact-email` per visit | lower than the classic home: the classic stays the home page |
| H3 | the technical view earns deep reads | `new/technical/case-study-open/*` per technical visit ≥ 0.3 | < 0.1: cut the technical case-study section to cards |

Events (cookie-free, see `new.ts`): `new/landed/<view>`, `audience/<view>`,
`new/<view>/resume-pdf`, `new/<view>/contact-email`, `new/<view>/contact-linkedin`,
`new/<view>/case-study-open/<id>`.

Cheapest next experiment before replacing `/`: share `/new?ref=linkedin` for two weeks and
compare H2 against `/?ref=linkedin` over the same period.
