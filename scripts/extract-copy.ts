/**
 * Copy inventory: every English string a visitor can see, in one Markdown file with stable IDs,
 * so the wording can be reviewed (by people or other sessions) without reading the code.
 *
 *   pnpm build && pnpm copy:extract      → docs/copy/english-copy.md
 *
 * - Site interface: read from the built pages in a real browser (what visitors actually see,
 *   including aria-labels, placeholders and meta descriptions), with the source file of each string.
 * - Script-only messages (form errors and so on): string literals from the scripts that show them.
 * - Guides: frontmatter text and body, split into headings, paragraphs, list items, table rows
 *   and natural-language prompts. Terminal commands and code are left out on purpose.
 */
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execSync } from 'node:child_process';
import { parse as parseYaml } from 'yaml';
import { chromium } from '@playwright/test';
import { serveDir } from './lib/static-server.ts';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
// --guide <slug>: only that guide page (its interface text and the guide itself) → docs/copy/guide-<slug>.md
const guideArg = process.argv.indexOf('--guide');
const ONLY = guideArg > -1 ? process.argv[guideArg + 1] : '';
const OUT = join(ROOT, ONLY ? `docs/copy/guide-${ONLY}.md` : 'docs/copy/english-copy.md');
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('No build found. Run `pnpm build` first.');
  process.exit(1);
}

/* ---------- helpers ---------- */
const norm = (s: string) => s.replace(/\s+/g, ' ').replace(/ /g, ' ').trim();
const hasWords = (s: string) => /[A-Za-z]{2,}/.test(s);
const walk = (d: string, ok: (f: string) => boolean, out: string[] = []) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p, ok, out);
    else if (ok(p)) out.push(p);
  }
  return out;
};
const SOURCES = walk(join(ROOT, 'src'), (f) => /\.(astro|ts)$/.test(f) && !f.includes('/content/')).map((f) => ({
  file: relative(ROOT, f),
  text: readFileSync(f, 'utf8').replace(/&apos;|&#39;/g, "'"),
}));
/** Source file(s) containing the longest literal fragment of a string; components and pages first. */
const rank = (f: string) => (/\.astro$/.test(f) ? 0 : /site\.config|subscribe|scripts\//.test(f) ? 1 : 2);
function sourceOf(fragments: string[]): string {
  const probes = [...fragments]
    .map((f) => norm(f).replace(/[’]/g, "'"))
    .filter((f) => f.length >= 3)
    .sort((a, b) => b.length - a.length);
  for (const probe of probes) {
    const p = probe.slice(0, 48);
    const hits = SOURCES.filter((s) => s.text.replace(/[’]/g, "'").replace(/\s+/g, ' ').includes(p))
      .map((s) => s.file)
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) return `${hits[0]} (+${hits.length - 1} more)`;
  }
  return '(built from data)';
}

/* ---------- 1. site interface, from the built pages ---------- */
const site = await serveDir(DIST);

const guideFiles = readdirSync(join(ROOT, 'src/content/guides'))
  .filter((f) => f.endsWith('.mdx'))
  .sort();
const firstGuide = guideFiles
  .map((f) => f.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.mdx$/, ''))
  .find((s) => existsSync(join(DIST, 'guides', s)))!;
const allGuideText = norm(
  guideFiles
    .map((f) => readFileSync(join(ROOT, 'src/content/guides', f), 'utf8'))
    .join('\n')
    .replace(/''/g, "'"),
).replace(/[’]/g, "'");
/** Plain text for matching rendered copy against Markdown source. */
const plain = (t: string) =>
  t
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // markdown link → its text
    .replace(/\*\*|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const plainGuides = plain(allGuideText);
/** Text that comes from a guide (titles, summaries, body) is listed under Guides, not here. */
const fromGuide = (t: string, strict = false) => {
  const p = plain(t);
  return (strict ? p.length >= 3 : p.length >= 20) && plainGuides.includes(p.slice(0, 60));
};

const taxonomyLabels = new Set(
  [...readFileSync(join(ROOT, 'src/content/schema.ts'), 'utf8').matchAll(/^\s+'?[\w-]+'?:\s*'([^']+)',$/gm)].map(
    (m) => m[1],
  ),
);

const PAGES: [string, string][] = ONLY
  ? [['Guide page (everything around the guide text)', `/guides/${ONLY}/`]]
  : [
      ['Home', '/'],
      ['Guide list', '/guides/'],
      ['Guide page (template, guide text excluded)', `/guides/${firstGuide}/`],
      ['Contact', '/contact/'],
      ['Privacy policy', '/privacy/'],
      ['404', '/404.html'],
    ];
if (ONLY && !existsSync(join(DIST, 'guides', ONLY, 'index.html'))) {
  console.error(`No built page for guide "${ONLY}". Is it published (not a draft) and built?`);
  process.exit(1);
}

type Item = { kind: string; text: string; fragments: string[]; region: string };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
// tsx adds a __name() helper to named functions; define it in the page so page.evaluate works
await page.addInitScript('window.__name = (f) => f');
const seen = new Set<string>();
const sections: { title: string; items: (Item & { id: string; src: string })[] }[] = [];
let shared: (Item & { id: string; src: string })[] = [];

for (const [title, path] of PAGES) {
  await page.goto(`${site.url}${path}`, { waitUntil: 'load' });
  const items: Item[] = await page.evaluate(() => {
    const out: { kind: string; text: string; fragments: string[]; region: string }[] = [];
    // a forced line break shows up as " / " so headings do not read as one glued word
    document.querySelectorAll('br').forEach((b) => b.replaceWith(' / '));
    const regionOf = (el: Element) =>
      el.closest('header.nav, .nav__sheet, [class*="nav"]')?.closest('header')
        ? 'shared:header'
        : el.closest('footer')
          ? 'shared:footer'
          : el.closest('.stickybar')
            ? 'shared:sticky bar'
            : 'page';
    const isInline = (el: Element) => {
      const d = getComputedStyle(el).display;
      if (d === 'inline' || d === 'contents') return true;
      // highlights inside a sentence (box highlight, marker) are inline-block spans: keep the sentence whole
      // alternate labels (before/after unlock, mobile/desktop) are separate strings
      if (el.matches('.unlocked-hide, .unlocked-show, .hide-sm, .show-sm')) return false;
      const phrasing = /^(SPAN|B|STRONG|EM|I|MARK|SMALL)$/.test(el.tagName);
      // spans inside a flex button are "blockified" by CSS but still read as one label
      return phrasing && (d.startsWith('inline') || !!el.parentElement?.closest('button, a.btn'));
    };
    const blockOf = (n: Node) => {
      let el = n.parentElement;
      while (el && isInline(el)) el = el.parentElement;
      return el;
    };
    const groups = new Map<Element, string[]>();
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const p = n.parentElement;
      if (!p || p.closest('script, style, noscript, svg, pre, .composer__text, .print-brand')) continue;
      const b = blockOf(n);
      if (!b) continue;
      if (!groups.has(b)) groups.set(b, []);
      groups.get(b)!.push(n.textContent ?? '');
    }
    for (const [el, frags] of groups) {
      const tag = el.tagName.toLowerCase();
      const kind = /^h[1-6]$/.test(tag)
        ? `heading ${tag}`
        : tag === 'button' || el.classList.contains('btn')
          ? 'button'
          : tag === 'label'
            ? 'label'
            : tag === 'li'
              ? 'list item'
              : el.closest('nav')
                ? 'nav'
                : 'text';
      out.push({ kind, text: frags.join(''), fragments: frags, region: regionOf(el) });
    }
    for (const el of document.querySelectorAll('[aria-label], [placeholder], [alt], [title]')) {
      for (const a of ['aria-label', 'placeholder', 'alt', 'title']) {
        const v = el.getAttribute(a);
        if (v) out.push({ kind: a, text: v, fragments: [v], region: regionOf(el) });
      }
    }
    for (const el of document.querySelectorAll('*')) {
      for (const a of el.getAttributeNames()) {
        if (!a.startsWith('data-') || /^data-(search|topics|tools|guide)$/.test(a)) continue;
        const v = el.getAttribute(a) ?? '';
        if (/[A-Za-z]{2,}\s+[A-Za-z]/.test(v) && !/^[\w-]+$/.test(v) && !/^https?:/.test(v))
          out.push({ kind: `${a} (shown by script)`, text: v, fragments: [v], region: regionOf(el) });
      }
    }
    const meta = document.querySelector('meta[name="description"]')?.getAttribute('content');
    if (meta) out.push({ kind: 'meta description', text: meta, fragments: [meta], region: 'page' });
    out.push({ kind: 'page title', text: document.title, fragments: [document.title], region: 'page' });
    return out;
  });

  const keep: (Item & { id: string; src: string })[] = [];
  for (const it of items) {
    // the local build prints localhost; show the address the live site and PDFs use
    const text = norm(it.text).replace(/http:\/\/localhost:4321/g, 'https://gosbhs12.github.io/sung-creator');
    if (!hasWords(text)) continue;
    if (taxonomyLabels.has(text) || taxonomyLabels.has(text.replace(/\s*\d+$/, ''))) continue; // listed under "Filter and tag labels"
    const key = `${it.kind}|${text.replace(/\d+/g, 'N')}`; // "2 min read" and "3 min read" are one string
    if (seen.has(key)) continue;
    const isGuidePage = path.startsWith('/guides/') && path !== '/guides/';
    if (fromGuide(text, isGuidePage)) continue;
    if (/^[\w.-]+\.(com|ai|dev|io|org|sh|app|so)$/.test(text)) continue; // link-card domain, from the URL
    if (/^[^\d]{2,30} \d+$/.test(text) && it.kind === 'button') continue; // filter chip with a count
    seen.add(key);
    keep.push({ ...it, text, id: '', src: sourceOf(it.fragments) });
  }
  if (title === 'Home' || ONLY) shared = keep.filter((i) => i.region.startsWith('shared'));
  sections.push({ title, items: keep.filter((i) => !i.region.startsWith('shared')) });
}
await browser.close();
site.close();

const scriptMsgs: (Item & { id: string; src: string })[] = [];

/* prompt-card captions (only some appear on the sample guide page) */
const blocksSrc = readFileSync(join(ROOT, 'src/lib/rehype-guide-blocks.ts'), 'utf8');
const captionBlock = /const CAPTIONS[^{]*\{([\s\S]*?)\}/.exec(blocksSrc)?.[1] ?? '';
for (const m of ONLY ? [] : captionBlock.matchAll(/:\s*'([^']+)'/g)) {
  if (seen.has(`caption|${m[1]}`)) continue;
  seen.add(`caption|${m[1]}`);
  scriptMsgs.push({
    kind: 'prompt card caption',
    text: m[1],
    fragments: [m[1]],
    region: 'page',
    id: '',
    src: 'src/lib/rehype-guide-blocks.ts',
  });
}

/* category labels (filters, tags) */
const schemaSrc = readFileSync(join(ROOT, 'src/content/schema.ts'), 'utf8');
const labelsOf = (name: string) =>
  [
    ...(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\}`).exec(schemaSrc)?.[1] ?? '').matchAll(/:\s*'([^']+)'/g),
  ].map((m) => m[1]);
const entriesOf = (name: string) =>
  [
    ...(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\}`).exec(schemaSrc)?.[1] ?? '').matchAll(
      /'?([\w-]+)'?:\s*'([^']+)'/g,
    ),
  ].map((m) => ({ key: m[1], label: m[2] }));
let usedKeys: Set<string> | null = null;
if (ONLY) {
  const src = readFileSync(
    join(
      ROOT,
      'src/content/guides',
      guideFiles.find((g) => g.endsWith(`-${ONLY}.mdx`))!,
    ),
    'utf8',
  );
  const list = (field: string) =>
    (new RegExp(`^${field}: \\[([^\\]]*)\\]`, 'm').exec(src)?.[1] ?? '').split(',').map((x) => x.trim());
  usedKeys = new Set([...list('tools'), ...list('topics')]);
}
const taxonomy = [
  ...entriesOf('TOOLS').map((t) => ({ ...t, kind: 'tool label' })),
  ...entriesOf('TOPICS').map((t) => ({ ...t, kind: 'topic label' })),
]
  .filter((t) => !usedKeys || usedKeys.has(t.key))
  .map((t) => ({
    kind: t.kind,
    text: t.label,
    fragments: [t.label],
    region: 'page',
    id: '',
    src: 'src/content/schema.ts',
  }));
void labelsOf;

/* script-only messages */
for (const f of [
  'src/lib/subscribe-core.ts',
  ...walk(join(ROOT, 'src/scripts'), (p) => p.endsWith('.ts')).map((p) => relative(ROOT, p)),
]) {
  const src = readFileSync(join(ROOT, f), 'utf8');
  // one pass per quote type, so "You're in" is not cut at its apostrophe
  const matches = [/'([^'\n]{4,}?)'/g, /"([^"\n]{4,}?)"/g, /`([^`\n]{4,}?)`/g].flatMap((re) =>
    [...src.matchAll(re)].map((m) => Object.assign([m[0], '', m[1]], { index: m.index })),
  );
  for (const m of matches) {
    const v = m[2];
    // sentences, plus one-word labels set as textContent (e.g. 'Copied')
    const label = /textContent = $/.test(src.slice(0, m.index).slice(-16));
    if (!/^[A-Z][^{}<>=]*[a-z][^{}<>=]*[.!?…]?$/.test(v) || (!/\s/.test(v) && !label) || /^[A-Z_]+$/.test(v)) continue;
    if (seen.has(`script|${v}`)) continue;
    seen.add(`script|${v}`);
    scriptMsgs.push({ kind: 'message (shown by script)', text: v, fragments: [v], region: 'page', id: '', src: f });
  }
}

/* ---------- 2. guides ---------- */
type GItem = { id: string; kind: string; text: string };
const guides: { slug: string; file: string; title: string; items: GItem[] }[] = [];
for (const f of ONLY ? guideFiles.filter((g) => g.endsWith(`-${ONLY}.mdx`)) : guideFiles) {
  const raw = readFileSync(join(ROOT, 'src/content/guides', f), 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) continue;
  type Fm = {
    title: string;
    summary?: string;
    lead?: string;
    inside?: string;
    draft?: boolean;
    starter?: { title?: string; intro?: string; tool?: string; prompt?: string };
    links?: { title: string; sub?: string }[];
  };
  const fm = parseYaml(m[1]) as Fm;
  if (fm.draft) continue;
  const slug = f.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.mdx$/, '');
  const items: Omit<GItem, 'id'>[] = [];
  const add = (kind: string, text?: string) => text && hasWords(text) && items.push({ kind, text: text.trimEnd() });
  add('title (≤80)', fm.title);
  add('summary (≤160)', fm.summary);
  add('lead (≤400)', fm.lead);
  add('inside (≤200)', fm.inside);
  if (fm.starter) {
    add('starter title (≤120)', fm.starter.title);
    add('starter intro (≤300)', fm.starter.intro);
    add(`starter prompt (${fm.starter.tool})`, fm.starter.prompt);
  }
  for (const l of fm.links ?? []) {
    add('link title (≤40)', l.title);
    add('link subtitle (≤60)', l.sub);
  }
  // drop the generated-file note ({/* … */}) so it is not reviewed as copy
  const lines = m[2].replace(/^\{\/\*[\s\S]*?\*\/\}\s*$/m, '').split('\n');
  let para: string[] = [];
  const flush = () => {
    if (para.length) add('paragraph', para.join(' '));
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = /^```(\w[\w-]*)?/.exec(line);
    if (fence) {
      flush();
      const lang = fence[1] ?? '';
      const body: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
      if (['chatgpt', 'claude', 'claude-code', 'prompt'].includes(lang)) add(`prompt (${lang})`, body.join('\n'));
      continue;
    }
    if (/^#{2,4}\s/.test(line)) {
      flush();
      add('heading', line.replace(/^#+\s/, ''));
    } else if (/^\s*([-*]|\d+\.)\s/.test(line)) {
      flush();
      add('list item', line.replace(/^\s*([-*]|\d+\.)\s/, ''));
    } else if (/^\|/.test(line)) {
      flush();
      if (!/^\|[\s|:-]+\|$/.test(line)) add('table row', line);
    } else if (!line.trim()) flush();
    else para.push(line.trim());
  }
  flush();
  guides.push({
    slug,
    file: `src/content/guides/${f}`,
    title: fm.title,
    items: items.map((it, k) => ({ ...it, id: `G-${slug}-${String(k + 1).padStart(2, '0')}` })),
  });
}

/* ---------- 3. write ---------- */
let n = 0;
const uiId = () => `UI-${String(++n).padStart(3, '0')}`;
for (const it of shared) it.id = uiId();
for (const s of sections) for (const it of s.items) it.id = uiId();
for (const it of scriptMsgs) it.id = uiId();
for (const it of taxonomy) it.id = uiId();

const quote = (t: string) =>
  t
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n');
const uiBlock = (it: { id: string; kind: string; text: string; src: string }) =>
  `- **${it.id}** · ${it.kind} · \`${it.src}\`\n\n${quote(it.text)
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n')}\n`;

const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'unknown';
  }
})();
const uiCount = n;
const gCount = guides.reduce((a, g) => a + g.items.length, 0);

const md = `# ${ONLY ? `English copy: ${guides[0]?.title ?? ONLY} (guide page)` : 'English copy inventory'}

${ONLY ? `Every English string on the guide page /guides/${ONLY}/ (the page around the guide and the guide itself), for a wording review.` : 'Every English string a visitor sees on the site, for a wording review.'} Generated by
\`scripts/extract-copy.ts\` from commit \`${commit}\` (${new Date().toISOString().slice(0, 10)}).
${uiCount} interface strings and ${gCount} guide strings across ${guides.length} guides.

## How to review this

Read it as a native US-English editor. Flag anything that sounds translated from Korean, stiff,
vague, salesy or AI-written, and propose a rewrite written from scratch, not a word swap.

**Reply with a table**, one row per change, using the IDs below:

| ID | Proposed text | Why (3 to 8 words) |
| -- | ------------- | ------------------ |
| UI-012 | … | … |
| G-find-skills-04 | … | … |

**Rules for proposals**

- Voice: first person ("I"), plain, friendly, direct. US spelling. Contractions are fine.
- No em dashes or en dashes (— –). Use a period, comma, colon or parentheses.
- Keep facts exactly: tool names, commands, numbers, prices, versions, URLs, \`<placeholders>\`, slash commands.
- Keep honesty caveats (for example "the project's own claim", "research only, not financial advice").
- Length limits for guide fields are shown in brackets, e.g. \`summary (≤160)\`.
- Button labels (\`Subscribe free\`, \`Browse guides\`, \`Unlock all\`) are shared site-wide: change them only
  together and keep them 1 to 3 words.
- Guide headings keep the format \`STEP n. Title: N min\`.
- Strings marked "shown by script" appear after an action (form errors, counts, copy feedback).

## Site interface

${ONLY ? '### Header and footer on this page' : '### Shared on every page (header, footer, bottom bar)'}

${shared.map(uiBlock).join('\n')}
${sections.map((s) => `### ${s.title}\n\n${s.items.map(uiBlock).join('\n')}`).join('\n')}
### Messages shown by scripts

${scriptMsgs.map(uiBlock).join('\n')}
### Filter and tag labels (tools are product names: keep them)

${taxonomy.map(uiBlock).join('\n')}

## Guides

${guides
  .map(
    (g) =>
      `### ${g.title}\n\n\`${g.file}\`\n\n${g.items
        .map(
          (it) =>
            `- **${it.id}** · ${it.kind}\n\n${quote(it.text)
              .split('\n')
              .map((l) => `  ${l}`)
              .join('\n')}\n`,
        )
        .join('\n')}`,
  )
  .join('\n')}
`;

mkdirSync(join(ROOT, 'docs/copy'), { recursive: true });
writeFileSync(OUT, md);
console.log(
  `✔ ${relative(ROOT, OUT)}: ${uiCount} interface strings, ${gCount} guide strings (${guides.length} guides)`,
);
