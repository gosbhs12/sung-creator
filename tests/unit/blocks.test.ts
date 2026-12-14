import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rehypeGuideBlocks, type HNode } from '../../src/lib/rehype-guide-blocks.ts';

const text = (value: string): HNode => ({ type: 'text', value });
const el = (tagName: string, className: string[] = [], children: HNode[] = []): HNode => ({
  type: 'element',
  tagName,
  properties: className.length ? { className } : {},
  children,
});
const codeBlock = (lang: string, value: string) => el('pre', [], [el('code', [`language-${lang}`], [text(value)])]);

function run(children: HNode[], frontmatter: Record<string, unknown> = {}) {
  const tree: HNode = { type: 'root', children };
  rehypeGuideBlocks()(tree, { data: { astro: { frontmatter } } });
  return tree.children!;
}
const find = (n: HNode, cls: string): HNode | undefined => {
  if ((n.properties?.className as string[] | undefined)?.includes(cls)) return n;
  for (const c of n.children ?? []) {
    const f = find(c, cls);
    if (f) return f;
  }
};
const textOf = (n: HNode): string => (n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(textOf).join(''));

test('```chatgpt block becomes a paste card with caption, copy button and the prompt text', () => {
  const [fig] = run([codeBlock('chatgpt', 'Role: editor\nGoal: <your goal>\n')]);
  assert.equal(fig.tagName, 'figure');
  assert.deepEqual(fig.properties?.className, ['composer']);
  assert.equal(fig.properties?.dataTool, 'chatgpt');
  assert.equal(textOf(find(fig, 'composer__caption')!), 'Paste into ChatGPT');
  const btn = find(fig, 'composer__copy')!;
  assert.equal(btn.tagName, 'button');
  assert.equal(btn.properties?.type, 'button');
  const body = find(fig, 'composer__text')!;
  assert.equal(textOf(body), 'Role: editor\nGoal: <your goal>'); // trailing newline trimmed
  const ph = find(body, 'composer__ph')!;
  assert.equal(ph.tagName, 'mark');
  assert.equal(textOf(ph), '<your goal>');
});

test('caption per tool; plain code blocks are left alone', () => {
  assert.equal(textOf(find(run([codeBlock('claude', 'x')])[0], 'composer__caption')!), 'Paste into Claude');
  assert.equal(textOf(find(run([codeBlock('prompt', 'x')])[0], 'composer__caption')!), 'Copy this prompt');
  const [pre] = run([codeBlock('js', 'let a')]);
  assert.equal(pre.tagName, 'pre');
});

test('frontmatter links become link cards right after the Quick Start heading', () => {
  const out = run([el('h2', [], [text('Quick Start')]), el('p', [], [text('body')])], {
    links: [
      { title: 'Official site', url: 'https://chatgpt.com/' },
      { title: 'Docs', url: 'https://help.openai.com/x', sub: 'Images in ChatGPT' },
    ],
  });
  assert.deepEqual(
    out.map((n) => n.tagName),
    ['h2', 'div', 'p'],
  );
  const cards = out[1].children!;
  assert.equal(cards.length, 2);
  assert.equal(cards[0].properties?.href, 'https://chatgpt.com/');
  assert.equal(cards[0].properties?.target, '_blank');
  assert.equal(textOf(find(cards[0], 'linkbtn__sub')!), 'chatgpt.com'); // defaults to host
  assert.equal(textOf(find(cards[1], 'linkbtn__sub')!), 'Images in ChatGPT');
});

test('no Quick Start heading or no links → nothing inserted', () => {
  assert.equal(run([el('h2', [], [text('Intro')])], { links: [{ title: 'a', url: 'https://a.b' }] }).length, 1);
  assert.equal(run([el('h2', [], [text('Quick Start')])]).length, 1);
});

test('```terminal renders as a terminal window: title, copy, one line per command, text copies without "$"', () => {
  const [term] = run([codeBlock('terminal', 'brew install rtk\nrtk init -g\n')]);
  assert.ok(String(term.properties?.className).includes('win'));
  assert.equal(textOf(find(term, 'win__title')!), 'Terminal');
  assert.ok(find(term, 'win__dots'));
  assert.equal(find(term, 'composer__bar'), undefined);
  const body = find(term, 'composer__text')!;
  assert.equal(textOf(body), 'brew install rtk\nrtk init -g'); // what the copy button copies
  assert.equal((body.children ?? []).filter((c) => c.type === 'element').length, 2);
});

test('```claude-code renders as a Claude Code window with an input box', () => {
  const [cc] = run([codeBlock('claude-code', '/compact keep <the API changes>')]);
  assert.equal(textOf(find(cc, 'win__title')!), 'Claude Code');
  assert.ok(find(cc, 'win__input'));
  assert.equal(textOf(find(cc, 'composer__text')!), '/compact keep <the API changes>');
  assert.ok(find(cc, 'composer__ph'));
});

test('external links in the guide body open in a new tab; in-page links stay as they are', () => {
  const tree = {
    type: 'root',
    children: [
      {
        type: 'element',
        tagName: 'p',
        properties: {},
        children: [
          {
            type: 'element',
            tagName: 'a',
            properties: { href: 'https://example.com/' },
            children: [{ type: 'text', value: 'docs' }],
          },
          {
            type: 'element',
            tagName: 'a',
            properties: { href: '#step-1' },
            children: [{ type: 'text', value: 'step' }],
          },
        ],
      },
    ],
  } as HNode;
  rehypeGuideBlocks()(tree);
  const [ext, inPage] = tree.children![0].children!;
  assert.equal(ext.properties?.target, '_blank');
  assert.equal(ext.properties?.rel, 'noopener');
  assert.match(textOf(ext), /opens in a new tab/);
  assert.equal(inPage.properties?.target, undefined);
});
