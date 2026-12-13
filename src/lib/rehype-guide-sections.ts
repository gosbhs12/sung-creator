/**
 * Wraps each top-level `## heading` and everything after it (until the next h2) in
 *   <section class="guide-section" data-section="n">
 * Sections past frontmatter `freeSections` (default 1) also get `guide-section--locked`;
 * the last free one gets `guide-section--fade`. CSS hides locked sections until the
 * reader unlocks with an email (html.is-unlocked). The TOC links to Astro's h2 ids.
 */
type Node = { type: string; tagName?: string; properties?: Record<string, unknown>; children?: Node[] };
type VFile = { data?: { astro?: { frontmatter?: Record<string, unknown> } } };

export const LOCKED_CLASS = 'guide-section--locked';

const textOf = (n: Node & { value?: string }): string =>
  n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(textOf).join('');

export function rehypeGuideSections() {
  return (tree: Node, file?: VFile) => {
    if (!tree.children) return;
    const raw = file?.data?.astro?.frontmatter?.freeSections;
    const free = typeof raw === 'number' && raw >= 0 ? raw : 1;
    const out: Node[] = [];
    let current: Node | null = null;
    let index = 0;
    for (const node of tree.children) {
      if (node.type === 'element' && node.tagName === 'h2') {
        index += 1;
        const className = ['guide-section'];
        if (index > free) className.push(LOCKED_CLASS);
        if (index === free) className.push('guide-section--fade');
        const children: Node[] = [node];
        const titledQuick = /^quick\s*start$/i.test(textOf(node).trim());
        if (index === 1 && free >= 1 && !titledQuick) {
          children.unshift({
            type: 'element',
            tagName: 'p',
            properties: { className: ['guide-badge'] },
            children: [{ type: 'text', value: 'Quick Start · Free to read' } as Node],
          });
        }
        current = {
          type: 'element',
          tagName: 'section',
          properties: { className, dataSection: String(index) },
          children,
        };
        out.push(current);
      } else if (current) {
        current.children!.push(node);
      } else {
        out.push(node);
      }
    }
    tree.children = out;
  };
}
