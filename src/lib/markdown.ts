/**
 * Markdown versions of every page, plus llms.txt and llms-full.txt, for AI assistants and
 * agentic search. Generated from the same data as the HTML, so they cannot drift out of date.
 */
import { caseStudies, type CaseStudy } from '../data/caseStudies.ts';
import { accolades, capabilities, certification, education, experience, profile, projects, resumeSkills, talks, type Role } from '../data/profile.ts';
import { isoDay, longDay, postPath, readingMinutes, type WritingPost } from './posts.ts';
import { profileSummary, yearsOfExperience } from './years.ts';
import { branches, commits, type Branch } from '../data/journey.ts';
import { loopStages } from '../data/devopsLoop.ts';

export const SITE = 'https://naman-kumar2397.github.io';
const featured = caseStudies.filter((c) => c.feature);

/** Markdown URL for an HTML page path: / -> /index.md, /resume/ -> /resume.md, /projects/x/ -> /projects/x.md */
export const mdPath = (path: string) => (path === '/' ? '/index.md' : `${path.replace(/\/$/, '')}.md`);
const abs = (path: string) => SITE + path;
const tidy = (md: string) => md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
const list = (items: string[] = []) => items.map((i) => `- ${i}`).join('\n');
const section = (heading: string, body: string | undefined) => (body ? `## ${heading}\n\n${body}\n` : '');
const orgLine = (r: Role) => {
  const extra = [r.via && `via ${r.via}`, r.client && `for ${r.client}`].filter(Boolean).join(', ');
  return extra ? `${r.employer} (${extra})` : r.employer;
};
const contact = list([
  `Email: ${profile.email}`,
  `LinkedIn: ${profile.linkedin}`,
  `Website: ${SITE}/`,
  `Resume (PDF): ${SITE}/resume.pdf`,
]);

export function homeMd(): string {
  return tidy(`# ${profile.name}

${profile.role} · ${profile.location}, Australia

${profile.pitch}

${section('Summary', profileSummary())}
${section('Key numbers', list(profile.metrics.map((m) => `**${m.value}** ${m.label}: ${m.context}`)))}
${section('Experience', experience.map((r) => `- **${r.title}**, ${orgLine(r)}, ${r.period}: ${r.headline}`).join('\n') + `\n\nFull detail: [resume](${abs('/resume.md')})`)}
${section('Case studies', caseStudies.map((c) => `- ${c.feature ? `[${c.title}](${abs(mdPath(`/projects/${c.id}/`))})` : `**${c.title}**`} (${c.context}): ${c.headline}`).join('\n'))}
${section('Side projects', list(projects.filter((p) => p.home).map((p) => `**${p.name}**: ${p.text}${p.links ? ` (${p.links.map((l) => `[${l.label}](${l.href})`).join(', ')})` : ''}`)))}
${section('Capabilities', list(capabilities.map((c) => `**${c.group}**: ${c.evidence}`)))}
${section('Contact', contact)}`);
}

export function resumeMd(): string {
  const roles = experience
    .map((r) => `### ${r.title}, ${orgLine(r)}\n\n${r.period}${r.terms ? ` · ${r.terms}` : ''}\n\n${list(r.points.map((p) => (p.label ? `**${p.href ? `[${p.label}](${abs(p.href)})` : p.label}**: ${p.text}` : p.text)))}`)
    .join('\n\n');
  return tidy(`# ${profile.name}

${profile.role} · ${profile.location}, Australia · ${profile.email} · ${profile.linkedin}

${section('Summary', profileSummary())}
${section('Experience', roles)}
${section('Skills', list(resumeSkills.map((s) => `**${s.group}**: ${s.items.join(', ')}`)))}
${section('Projects', list(projects.map((p) => `**${p.name}**: ${p.text}${p.links ? ` (${p.links.map((l) => `[${l.label}](${l.href})`).join(', ')})` : ''}`)))}
${section('Awards', list(accolades))}
${section('Talks', list(talks.map((t) => `[${t.title}](${t.href}), ${t.venue}, ${t.date}`)))}
${section('Education', education)}
${section('Certifications', certification)}`);
}

export function caseStudyMd(c: CaseStudy): string {
  const f = c.feature;
  const parts = [
    `# ${c.title}`,
    `${c.context} · ${c.status}${f ? ` · Role: ${f.role}` : ''}`,
    `**${c.headline}**`,
    c.overview,
    f?.publicLink ? `Public write-up: [${f.publicLink.label}](${f.publicLink.href})` : '',
    section('Key facts', f && list(f.facts.map((x) => `**${x.label}**: ${x.href ? `[${x.value}](${x.href})` : x.value}`))),
    section('Problem', c.problem),
    section('Architecture', f
      ? `${f.diagram.caption}\n\n${f.diagram.columns.map((col, i) => `${i + 1}. **${col.title}**: ${col.nodes.map((n) => (n.detail ? `${n.label} (${n.detail})` : n.label)).join('; ')}`).join('\n')}`
      : c.architecture && `${c.architecture.caption}\n\n${c.architecture.steps.map((s, i) => `${i + 1}. **${s.label}**${s.detail ? `: ${s.detail}` : ''}`).join('\n')}`),
    section('How it evolved', f?.evolution?.map((e) => `### ${e.phase}${e.when ? ` (${e.when})` : ''}\n\n${list(e.points)}`).join('\n\n')),
    section('My contribution', f && list(f.contributions)),
    section('Key decisions', c.decisions?.length ? list(c.decisions) : undefined),
    section('Trade-offs', f?.tradeoffs?.length ? list(f.tradeoffs) : undefined),
    section('Implementation', c.implementation?.length ? list(c.implementation) : undefined),
    section('Reliability and safety', c.reliability?.length ? list(c.reliability) : undefined),
    section('Outcomes', c.outcomes?.length ? list(c.outcomes) : undefined),
    section('Stack', c.stack.join(', ')),
    f ? `_${f.confidentiality}_` : '',
    f ? `Web page: ${abs(`/projects/${c.id}/`)} · Author: ${profile.name}, ${profile.role} (${profile.email})` : '',
  ];
  return tidy(parts.filter(Boolean).join('\n\n'));
}

/** Root-relative links in a post body become absolute, so the Markdown works away from the site. */
const absLinks = (md: string) => md.replace(/\]\(\/(?!\/)/g, `](${SITE}/`);
const postLine = (p: WritingPost) => `[${p.title}](${abs(mdPath(postPath(p.slug)))}) (${isoDay(p.date)}): ${p.description}`;

/** /journey/: the career log, newest first, highlights marked. */
export function journeyMd(): string {
  const B = branches as Record<string, Branch>;
  const line = (c: (typeof commits)[number]) => `${c.date ? `${c.date}: ` : ''}${c.message} (${B[c.branch]?.name ?? c.branch})${c.highlight ? ' [highlight]' : ''}`;
  return tidy(`# Career journey

My career as a git history, newest first (${profile.name}). Each company is a branch off main that merged back when I moved on; projects branch off their company.

${list([...commits].reverse().map(line))}

Web page: ${abs('/journey/')} · Overview: ${abs('/index.md')}`);
}

/** /lab/devops-loop/: tools and work at each stage of the DevOps loop. */
export function devopsLoopMd(): string {
  return tidy(`# Across the DevOps loop

The tools I have used at each stage, and what I did with them (${profile.name}).

${loopStages.map((s) => `## ${s.name} (${s.half === 'dev' ? 'Dev' : 'Ops'})\n\n${s.what}\n\nTools: ${s.tools.join(', ')}\n\n${list(s.work.map(([k, v]) => `**${k}**: ${v}`))}\n`).join('\n')}
Web page: ${abs('/lab/devops-loop/')} · Overview: ${abs('/index.md')}`);
}

export function writingIndexMd(posts: WritingPost[]): string {
  return tidy(`# Writing

Notes by ${profile.name}, ${profile.role}, on running production systems.

${posts.length ? list(posts.map(postLine)) : 'No posts yet.'}

Web page: ${abs('/writing/')} · RSS: ${abs('/writing/rss.xml')} · Overview: ${abs('/index.md')}`);
}

export function postMd(p: WritingPost): string {
  const related = p.related && featured.find((c) => c.id === p.related);
  const dates = `${longDay(p.date)}${p.updated ? ` (updated ${longDay(p.updated)})` : ''}`;
  const head = tidy(`# ${p.title}

${profile.name}, ${profile.role} · ${dates} · ${readingMinutes(p.body)} min read${p.tags.length ? ` · Tags: ${p.tags.join(', ')}` : ''}

> ${p.description}`);
  const foot = tidy(`${related ? `Related case study: [${related.title}](${abs(mdPath(`/projects/${related.id}/`))})\n\n` : ''}Web page: ${abs(postPath(p.slug))} · All writing: ${abs('/writing.md')} · Author: ${profile.name} (${profile.email})`);
  // The body is passed through untouched (apart from links): tidy() would merge blank lines in code.
  return `${head}\n${absLinks(p.body.trim())}\n\n${foot}`;
}

export function llmsTxt(posts: WritingPost[] = []): string {
  return `# ${profile.name}

> ${profile.role} in ${profile.location}, Australia, with ${yearsOfExperience()} years running AWS at scale: site reliability, observability, infrastructure as code, incident automation and AI-assisted operations. Currently ${profile.current.role} at ${profile.current.employer}, for client ${profile.current.client}.

Every claim on this site is taken from his resume. Contact: ${profile.email} or ${profile.linkedin}.

Key numbers:

${list(profile.metrics.map((m) => `${m.value} ${m.label}: ${m.context}`))}

## Profile

- [Overview](${abs('/index.md')}): summary, key numbers, career, case studies and capabilities
- [Resume](${abs('/resume.md')}): full resume with every role, skill, award and certification
- [Resume PDF](${abs('/resume.pdf')}): the same resume as a printable PDF
- [Career journey](${abs('/journey.md')}): every role, project, award and certification as a dated log
- [Across the DevOps loop](${abs('/lab/devops-loop.md')}): tools used at each DevOps stage and the work done with them

## Case studies

${featured.map((c) => `- [${c.title}](${abs(mdPath(`/projects/${c.id}/`))}): ${c.headline}`).join('\n')}

${posts.length ? `## Writing

${posts.map((p) => `- ${postLine(p)}`).join('\n')}

` : ''}## Optional

- [Everything in one file](${abs('/llms-full.txt')}): ${posts.length ? 'the overview, resume, all case studies and all posts' : 'the overview, resume and all case studies'}
- [LinkedIn](${profile.linkedin}): professional profile
- [GitHub](${profile.github}): public repositories
`;
}

export function llmsFullTxt(posts: WritingPost[] = []): string {
  return [homeMd(), resumeMd(), ...caseStudies.map(caseStudyMd), ...posts.map(postMd)].join('\n\n---\n\n');
}
