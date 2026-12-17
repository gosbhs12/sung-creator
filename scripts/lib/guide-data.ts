/**
 * Data-only guides: guides/<slug>.yaml → src/content/guides/<date>-<slug>.mdx
 *
 * A guide is pure data (see guides/README.md and guides/_template.yaml). This module validates the
 * data and turns it into the MDX the site already renders, so the table of contents, the email
 * gate, prompt windows, PDFs and validation all keep working unchanged.
 *
 * Blocks (each item in quickStart / steps[].blocks / extras[].blocks is exactly one of these):
 *   text      paragraph (inline Markdown: **bold**, `code`, [link](https://…))
 *   terminal  commands, one per line → terminal window ("$" drawn, never copied)
 *   claude    text to type into Claude Code → Claude Code window
 *   chatgpt / prompt   prompt cards for ChatGPT / any AI
 *   list      bullet list (array of inline Markdown strings)
 *   numbered  numbered list
 *   table     { head: [...], rows: [[...], ...] }
 *   compare   { weak, better } → a "Weak / Better" example pair
 *   troubleshoot  [{ problem, cause, fix }] → the "What you see / Why / Fix" table
 *   heading   small subheading inside a section
 */
import { z } from 'astro/zod';
import { TOOLS, TOPICS } from '../../src/content/schema.ts';

const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const blockSchema = z.union([
  z.object({ text: z.string().min(1) }).strict(),
  z.object({ terminal: z.string().min(1) }).strict(),
  z.object({ claude: z.string().min(1) }).strict(),
  z.object({ chatgpt: z.string().min(1) }).strict(),
  z.object({ prompt: z.string().min(1) }).strict(),
  z.object({ list: z.array(z.string().min(1)).min(1) }).strict(),
  z.object({ numbered: z.array(z.string().min(1)).min(1) }).strict(),
  z
    .object({
      table: z.object({ head: z.array(z.string()).min(2), rows: z.array(z.array(z.string())).min(1) }).strict(),
    })
    .strict(),
  z.object({ compare: z.object({ weak: z.string(), better: z.string() }).strict() }).strict(),
  z
    .object({
      troubleshoot: z.array(z.object({ problem: z.string(), cause: z.string(), fix: z.string() }).strict()).min(1),
    })
    .strict(),
  z.object({ heading: z.string().min(1) }).strict(),
]);
export type Block = z.infer<typeof blockSchema>;

const sectionSchema = z.object({ title: z.string().min(1), blocks: z.array(blockSchema).min(1) }).strict();
const stepSchema = sectionSchema.extend({ minutes: z.number().int().positive() }).strict();

export const guideDataSchema = z
  .object({
    title: z.string().min(1).max(80),
    summary: z.string().min(1).max(160),
    lead: z.string().max(400).optional(),
    inside: z.string().max(200).optional(),
    publishDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.date()]),
    tools: z.array(z.enum(keys(TOOLS))).min(1),
    topics: z.array(z.enum(keys(TOPICS))).min(1),
    draft: z.boolean().default(false),
    /** how many sections (from Quick Start on) are free before the email gate */
    freeSections: z.number().int().min(0).default(1),
    starter: z
      .object({
        title: z.string().max(120),
        intro: z.string().max(300).optional(),
        tool: z.enum(['chatgpt', 'claude', 'claude-code', 'terminal', 'prompt']).default('prompt'),
        prompt: z.string().min(1),
      })
      .strict()
      .optional(),
    /** up to 4 link cards shown under Quick Start */
    links: z
      .array(z.object({ title: z.string().max(40), url: z.url(), sub: z.string().max(60).optional() }).strict())
      .max(4)
      .optional(),
    quickStart: z.array(blockSchema).min(1),
    steps: z.array(stepSchema).min(1),
    /** extra sections after the steps (no number, no minutes) */
    extras: z.array(sectionSchema).default([]),
    /** rendered last as the "Official links" list */
    officialLinks: z
      .object({
        title: z.string().default('Official links'),
        items: z
          .array(
            z
              .object({
                name: z.string(),
                links: z.array(z.object({ text: z.string(), url: z.url() }).strict()).min(1),
              })
              .strict(),
          )
          .min(1),
      })
      .strict()
      .optional(),
  })
  .strict();
export type GuideData = z.infer<typeof guideDataSchema>;

/* ---------- rendering ---------- */

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

function table(head: string[], rows: string[][]): string {
  return [
    `| ${head.map(cell).join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`),
  ].join('\n');
}

const fence = (lang: string, body: string) => `\`\`\`${lang}\n${body.replace(/\n+$/, '')}\n\`\`\``;

export function renderBlock(b: Block): string {
  if ('text' in b) return b.text.trim();
  if ('terminal' in b) return fence('terminal', b.terminal);
  if ('claude' in b) return fence('claude-code', b.claude);
  if ('chatgpt' in b) return fence('chatgpt', b.chatgpt);
  if ('prompt' in b) return fence('prompt', b.prompt);
  if ('list' in b) return b.list.map((i) => `- ${i.trim()}`).join('\n');
  if ('numbered' in b) return b.numbered.map((i, n) => `${n + 1}. ${i.trim()}`).join('\n');
  if ('table' in b) return table(b.table.head, b.table.rows);
  if ('compare' in b) return `❌ **Weak**: ${b.compare.weak.trim()}\n\n✅ **Better**: ${b.compare.better.trim()}`;
  if ('troubleshoot' in b)
    return table(
      ['What you see', 'Why', 'Fix'],
      b.troubleshoot.map((r) => [r.problem, r.cause, r.fix]),
    );
  return `### ${b.heading.trim()}`;
}

const blocks = (bs: Block[]) => bs.map(renderBlock).join('\n\n');

/** The MDX body: Quick Start, numbered steps, extras (in order), official links. */
export function renderBody(d: GuideData): string {
  const parts: string[] = [`## Quick Start\n\n${blocks(d.quickStart)}`];
  d.steps.forEach((s, i) => parts.push(`## STEP ${i + 1}. ${s.title}: ${s.minutes} min\n\n${blocks(s.blocks)}`));
  for (const x of d.extras) parts.push(`## ${x.title}\n\n${blocks(x.blocks)}`);
  if (d.officialLinks)
    parts.push(
      `## ${d.officialLinks.title}\n\n${d.officialLinks.items
        .map((i) => `- ${i.name}: ${i.links.map((l) => `[${l.text}](${l.url})`).join(' and ')}`)
        .join('\n')}`,
    );
  return parts.join('\n\n') + '\n';
}

/** Frontmatter object in the order the existing guides use (pdf numbers are kept from the last render). */
export function frontmatterOf(
  d: GuideData,
  slug: string,
  pdf: { sizeKB: number; pages?: number } = { sizeKB: 1, pages: 1 },
): Record<string, unknown> {
  const date = typeof d.publishDate === 'string' ? d.publishDate : d.publishDate.toISOString().slice(0, 10);
  return {
    title: d.title,
    summary: d.summary,
    ...(d.lead && { lead: d.lead }),
    ...(d.inside && { inside: d.inside }),
    publishDate: date,
    tools: d.tools,
    topics: d.topics,
    freeSections: d.freeSections,
    ...(d.starter && { starter: d.starter }),
    ...(d.links && { links: d.links }),
    pdf: { file: `/pdfs/${slug}.pdf`, sizeKB: pdf.sizeKB, ...(pdf.pages && { pages: pdf.pages }) },
    draft: d.draft,
  };
}
