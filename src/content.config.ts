import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { caseStudies } from './data/caseStudies';

// Only case studies with their own page can be linked from a post.
const caseStudyIds = caseStudies.filter((c) => c.feature).map((c) => c.id);

// YAML reads an unquoted 2026-12-02 as a Date and a quoted one as a string: accept both, but
// only in YYYY-MM-DD form, and pin it to UTC midnight so the day never shifts with time zone.
const day = z
  .union([z.date(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD')])
  .transform((d) => (typeof d === 'string' ? new Date(`${d}T00:00:00Z`) : d))
  .refine((d) => !Number.isNaN(d.valueOf()), 'not a real date');

/** Blog posts: src/content/writing/<slug>.md. The file name is the URL slug. */
const writing = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/writing' }),
  schema: z.object({
    title: z.string().min(1),
    // Used as the meta description: search results truncate past ~160 characters.
    description: z.string().min(1).max(160),
    date: day,
    updated: day.optional(),
    tags: z.array(z.string()).default([]),
    related: z
      .string()
      .refine((id) => caseStudyIds.includes(id), { message: `must be a case study with a page: ${caseStudyIds.join(', ')}` })
      .optional(),
    // Safe by default: a post is unpublished until it says otherwise.
    draft: z.boolean().default(true),
  }),
});

export const collections = { writing };
