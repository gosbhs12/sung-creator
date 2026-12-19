/**
 * Guide frontmatter schema, shared by Astro (src/content.config.ts) and the
 * validation/scaffolding scripts. No `astro:*` imports here so plain Node can load it.
 *
 * Changes from the spec draft (docs/reference-audit.md §5):
 *  - `category` → `tools[]` + `topics[]` (the reference filters on both axes)
 *  - `cover` is optional (the reference shows no thumbnails; site default OG is used)
 *  - `inside`, `freeSections` added for the email gate
 *  - `slug` is derived from the file name, never written in frontmatter
 */
import { z } from 'astro/zod';

export const TOOLS = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  'claude-code': 'Claude Code',
  grok: 'Grok',
  canva: 'Canva',
} as const;

export const TOPICS = {
  'card-news': 'Carousels',
  'short-form': 'Short-form video',
  scheduling: 'Scheduling',
  planning: 'Planning',
  copywriting: 'Copywriting',
  growth: 'Growth',
  skills: 'Skills & MCP',
  editing: 'Editing',
  setup: 'Setup',
  agents: 'Agents',
  tokens: 'Saving tokens',
} as const;

export type ToolKey = keyof typeof TOOLS;
export type TopicKey = keyof typeof TOPICS;

const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ENTRY_ID_RE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export const guideFields = z.object({
  title: z.string().min(1).max(80),
  summary: z.string().min(1).max(160, 'summary는 160자 이내 (160 characters max)'),
  inside: z.string().max(200).optional(),
  /** Opening callout: first sentence is bolded, the rest underlined. Falls back to summary. */
  lead: z.string().max(400).optional(),
  /** ⚡ copy-paste starter prompt shown (open) above the summary box. */
  starter: z
    .object({
      title: z.string().max(120),
      intro: z.string().max(300).optional(),
      tool: z.enum(['chatgpt', 'claude', 'claude-code', 'terminal', 'prompt']).default('prompt'),
      prompt: z.string().min(1),
    })
    .optional(),
  /** Official links shown as cards under "## Quick Start". */
  links: z
    .array(z.object({ title: z.string().max(40), url: z.url(), sub: z.string().max(60).optional() }))
    .max(4)
    .optional(),
  publishDate: z.coerce.date(),
  updatedDate: z.coerce.date().optional(),
  tools: z.array(z.enum(keys(TOOLS))).min(1),
  topics: z.array(z.enum(keys(TOPICS))).min(1),
  freeSections: z.number().int().min(0).default(1),
  pdf: z.object({
    file: z.string().regex(/^\/pdfs\/[a-z0-9-]+\.pdf$/, 'pdf.file은 /pdfs/{slug}.pdf 형식'),
    sizeKB: z.number().int().nonnegative(),
    pages: z.number().int().positive().optional(),
  }),
  draft: z.boolean().default(false),
});

export type GuideFields = z.infer<typeof guideFields>;
