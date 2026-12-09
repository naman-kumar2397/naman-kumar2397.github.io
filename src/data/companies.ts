/**
 * Company logo per role, keyed by branch id in src/data/journey.ts. `file` is a file in
 * src/assets/companies (credits in src/assets/logos/README.md). `name` is whose mark it is:
 * the employer or the client the role is best known for, so it can differ from `employer`.
 * A role without an entry gets a monogram tile in its branch colour.
 */
export const companyLogos: Record<string, { name: string; file: string }> = {
  latitude: { name: 'Latitude Financial Services', file: 'latitude.png' },
  cit: { name: 'CI&T', file: 'cit.png' },
  akqa: { name: 'AKQA', file: 'akqa.svg' },
  cvent: { name: 'Cvent', file: 'cvent.png' },
  infraguard: { name: 'Infraguard', file: 'infraguard.png' },
};
