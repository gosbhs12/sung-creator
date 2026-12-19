/**
 * One-off migration helper: turn a hand-written guide page into data.
 *   pnpm tsx scripts/guide-from-mdx.ts <slug>   → guides/<slug>.yaml
 * Then `pnpm guide:build <slug>` regenerates the page from that YAML.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import type { Block } from './lib/guide-data.ts';

const slug = process.argv[2];
const file = readdirSync('src/content/guides').find((f) => f.endsWith(`-${slug}.mdx`));
if (!slug || !file) {
  console.error('Usage: pnpm tsx scripts/guide-from-mdx.ts <slug>');
  process.exit(1);
}
const src = readFileSync(join('src/content/guides', file), 'utf8');
const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(src)!;
const fm = parse(m[1]) as Record<string, unknown>;
const body = m[2].replace(/^\{\/\*[\s\S]*?\*\/\}\s*/m, '');

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));

function blocks(text: string): Block[] {
  const out: Block[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    const fence = /^```([\w-]+)?/.exec(l);
    if (fence) {
      const buf: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) buf.push(lines[i]);
      const v = buf.join('\n');
      const lang = fence[1] ?? 'prompt';
      out.push(
        lang === 'claude-code'
          ? { claude: v }
          : lang === 'terminal'
            ? { terminal: v }
            : lang === 'chatgpt'
              ? { chatgpt: v }
              : { prompt: v },
      );
      continue;
    }
    if (l.startsWith('### ')) {
      out.push({ heading: l.slice(4).trim() });
      continue;
    }
    if (l.startsWith('|')) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i].startsWith('|'); i++)
        if (!/^\|[\s|:-]+\|$/.test(lines[i].trim())) rows.push(cells(lines[i]));
      i--;
      out.push({ table: { head: rows[0], rows: rows.slice(1) } });
      continue;
    }
    if (/^(-|\d+\.) /.test(l)) {
      const numbered = /^\d+\. /.test(l);
      const items: string[] = [];
      for (; i < lines.length && /^(-|\d+\.) /.test(lines[i]); i++) items.push(lines[i].replace(/^(-|\d+\.) /, ''));
      i--;
      out.push(numbered ? { numbered: items } : { list: items });
      continue;
    }
    // "❌ Weak: …" followed (directly or after a blank line) by "✅ Better: …"
    const weak = /^❌ (?:\*\*)?Weak(?:\*\*)?:\s*(.*)$/.exec(l);
    const next = lines[i + 1]?.trim() ? i + 1 : i + 2;
    const better = weak ? /^✅ (?:\*\*)?Better(?:\*\*)?:\s*(.*)$/.exec(lines[next] ?? '') : null;
    if (weak && better) {
      out.push({ compare: { weak: weak[1].trim(), better: better[1].trim() } });
      i = next;
      continue;
    }
    const para: string[] = [];
    for (; i < lines.length && lines[i].trim() && !/^(```|### |\||- |\d+\. )/.test(lines[i]); i++)
      para.push(lines[i].trim());
    i--;
    out.push({ text: para.join(' ') });
  }
  return out;
}

const sections = body
  .split(/^## /m)
  .slice(1)
  .map((s) => {
    const nl = s.indexOf('\n');
    return { title: s.slice(0, nl).trim(), text: s.slice(nl + 1) };
  });

const data: Record<string, unknown> = {
  title: fm.title,
  summary: fm.summary,
  lead: fm.lead,
  inside: fm.inside,
  publishDate: fm.publishDate instanceof Date ? fm.publishDate.toISOString().slice(0, 10) : fm.publishDate,
  tools: fm.tools,
  topics: fm.topics,
  draft: fm.draft ?? false,
  freeSections: fm.freeSections ?? 1,
  starter: fm.starter,
  links: fm.links,
  quickStart: [] as Block[],
  steps: [] as unknown[],
  extras: [] as unknown[],
};
for (const s of sections) {
  const step = /^STEP \d+\. (.+): (\d+) min$/.exec(s.title);
  if (/^quick start$/i.test(s.title)) data.quickStart = blocks(s.text);
  else if (step) (data.steps as unknown[]).push({ title: step[1], minutes: Number(step[2]), blocks: blocks(s.text) });
  else if (/^When something goes wrong$/i.test(s.title)) {
    const t = blocks(s.text).find((b) => 'table' in b) as { table: { rows: string[][] } } | undefined;
    if (t)
      (data.extras as unknown[]).push({
        title: s.title,
        blocks: [{ troubleshoot: t.table.rows.map(([problem, cause, fix]) => ({ problem, cause, fix })) }],
      });
  } else if (/^Official links$/i.test(s.title)) {
    const items = s.text
      .split('\n')
      .filter((l) => l.startsWith('- '))
      .map((l) => {
        const [name, rest] = l.slice(2).split(/:\s(.+)/);
        return { name, links: [...rest.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map((x) => ({ text: x[1], url: x[2] })) };
      });
    data.officialLinks = { title: s.title, items };
  } else (data.extras as unknown[]).push({ title: s.title, blocks: blocks(s.text) });
}
for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];

writeFileSync(
  `guides/${slug}.yaml`,
  `# Guide data: edit this, then run \`pnpm guide:build ${slug}\`.\n` + stringify(data, { lineWidth: 0 }),
);
console.log(`✔ guides/${slug}.yaml`);
