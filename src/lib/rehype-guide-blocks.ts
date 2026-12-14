/**
 * Guide body blocks (mirrors the reference guide components):
 *  - ```chatgpt / ```claude / ```claude-code / ```prompt fences → "paste into …" prompt card with a copy button
 *  - ```terminal fences → "run in your terminal" command card (monospace, no chat bar)
 *    (`<placeholders>` inside the prompt are highlighted)
 *  - frontmatter `links: [{ title, url, sub? }]` → link cards right under "## Quick Start"
 * Copy behaviour lives in src/scripts/copy.ts.
 */
import { iconPaths, ICON_VIEWBOX, type IconName } from './icons.ts';

export type HNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HNode[];
};
type VFile = { data?: { astro?: { frontmatter?: Record<string, unknown> } } };

const CAPTIONS: Record<string, string> = {
  chatgpt: 'Paste into ChatGPT',
  claude: 'Paste into Claude',
  prompt: 'Copy this prompt',
  'claude-code': 'Type into Claude Code',
  terminal: 'Run in your terminal',
};

const h = (tagName: string, properties: Record<string, unknown> = {}, children: HNode[] = []): HNode => ({
  type: 'element',
  tagName,
  properties,
  children,
});
const t = (value: string): HNode => ({ type: 'text', value });
const icon = (name: IconName, size = 16): HNode =>
  h(
    'svg',
    {
      className: ['icon'],
      width: size,
      height: size,
      viewBox: ICON_VIEWBOX,
      fill: 'currentColor',
      ariaHidden: 'true',
      focusable: 'false',
    },
    iconPaths(name).map((d) => h('path', { d })),
  );

const textOf = (n: HNode): string => (n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(textOf).join(''));

/** Splits prompt text, wrapping `<…>` placeholders in <mark class="composer__ph">. */
function promptChildren(value: string): HNode[] {
  const out: HNode[] = [];
  let last = 0;
  for (const m of value.matchAll(/<[^<>\n]{1,120}>/g)) {
    if (m.index! > last) out.push(t(value.slice(last, m.index)));
    out.push(h('mark', { className: ['composer__ph'] }, [t(m[0])]));
    last = m.index! + m[0].length;
  }
  if (last < value.length) out.push(t(value.slice(last)));
  return out;
}

function composer(tool: string, value: string): HNode {
  return h('figure', { className: ['composer'], dataTool: tool }, [
    h('figcaption', { className: ['composer__cap'] }, [
      h('span', { className: ['composer__mark'] }, [icon(tool === 'terminal' ? 'terminal' : 'chat')]),
      h('span', { className: ['composer__caption'] }, [t(CAPTIONS[tool])]),
      h('button', { type: 'button', className: ['composer__copy'], dataCopy: '', ariaLabel: 'Copy prompt' }, [
        icon('copy', 14),
        h('span', { className: ['composer__copy-label'] }, [t('Copy')]),
      ]),
    ]),
    h('div', { className: ['composer__box'] }, [
      h('div', { className: ['composer__text'] }, promptChildren(value)),
      ...(tool === 'terminal' ? [] : [composerBar()]),
    ]),
  ]);
}

function composerBar(): HNode {
  return h('div', { className: ['composer__bar'], ariaHidden: 'true' }, [
    h('span', { className: ['composer__tools'] }, [icon('plus', 18)]),
    h('span', { className: ['composer__right'] }, [
      icon('mic', 16),
      h('span', { className: ['composer__send'] }, [icon('send', 16)]),
    ]),
  ]);
}

type Link = { title: string; url: string; sub?: string };

function linkCards(links: Link[]): HNode {
  return h(
    'div',
    { className: ['linkbtns'] },
    links.map((l) => {
      let sub = l.sub;
      if (!sub) {
        try {
          sub = new URL(l.url).host.replace(/^www\./, '');
        } catch {
          sub = l.url;
        }
      }
      return h('a', { className: ['linkbtn'], href: l.url, target: '_blank', rel: 'noopener' }, [
        h('span', { className: ['linkbtn__icon'] }, [icon('globe', 20)]),
        h('span', { className: ['linkbtn__text'] }, [
          h('span', { className: ['linkbtn__title'] }, [t(l.title)]),
          h('span', { className: ['linkbtn__sub'] }, [t(sub)]),
        ]),
        h('span', { className: ['linkbtn__go'] }, [icon('arrow-up-right', 18)]),
        h('span', { className: ['sr-only'] }, [t('(opens in a new window)')]),
      ]);
    }),
  );
}

function transform(nodes: HNode[]): HNode[] {
  return nodes.map((n) => {
    if (n.type === 'element' && n.tagName === 'pre' && n.children?.[0]?.tagName === 'code') {
      const cls = (n.children[0].properties?.className as string[] | undefined) ?? [];
      const lang = cls.find((c) => c.startsWith('language-'))?.slice('language-'.length);
      if (lang && lang in CAPTIONS) return composer(lang, textOf(n.children[0]).replace(/\n+$/, ''));
    }
    if (n.children) n.children = transform(n.children);
    return n;
  });
}

export function rehypeGuideBlocks() {
  return (tree: HNode, file?: VFile) => {
    if (!tree.children) return;
    tree.children = transform(tree.children);

    const links = file?.data?.astro?.frontmatter?.links as Link[] | undefined;
    if (!links?.length) return;
    const i = tree.children.findIndex((n) => n.tagName === 'h2' && /^quick\s*start$/i.test(textOf(n).trim()));
    if (i >= 0) tree.children.splice(i + 1, 0, linkCards(links));
  };
}
