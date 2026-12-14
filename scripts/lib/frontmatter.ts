import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parse } from 'yaml';
import type { GuideEntry } from './validate.ts';

export const GUIDES_DIR = 'src/content/guides';
/** Rendered guide PDFs (not committed, not served by the site): uploaded to the private Workers KV namespace (PDFS). */
export const PDF_DIR = '.pdfs';

const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---/;

export function readGuideEntries(dir = GUIDES_DIR): GuideEntry[] {
  return readdirSync(dir)
    .filter((f) => /\.mdx?$/.test(f))
    .sort()
    .map((f) => {
      const file = join(dir, f);
      const m = FM_RE.exec(readFileSync(file, 'utf8'));
      const data = m ? ((parse(m[1]) ?? {}) as Record<string, unknown>) : {};
      return { id: basename(f).replace(/\.mdx?$/, ''), file, data };
    });
}

/** Rewrites pdf.sizeKB / pdf.pages inside the frontmatter without touching the rest of the file. */
export function writePdfMeta(file: string, sizeKB: number, pages?: number): void {
  const src = readFileSync(file, 'utf8');
  const m = FM_RE.exec(src);
  if (!m) throw new Error(`${file}: frontmatter not found`);
  let fm = m[1];
  const pdfBlock = /^pdf:\s*\n((?:[ \t]+.*\n?)*)/m.exec(fm + '\n');
  if (!pdfBlock) throw new Error(`${file}: pdf: block not found`);
  const indent = /^([ \t]+)/.exec(pdfBlock[1])?.[1] ?? '  ';
  let block = pdfBlock[1].replace(/\n$/, '');
  const setKey = (key: string, value: number) => {
    const re = new RegExp(`^${indent}${key}:.*$`, 'm');
    block = re.test(block) ? block.replace(re, `${indent}${key}: ${value}`) : `${block}\n${indent}${key}: ${value}`;
  };
  setKey('sizeKB', sizeKB);
  if (pages !== undefined) setKey('pages', pages);
  fm = (fm + '\n').replace(pdfBlock[1], block + '\n').replace(/\n$/, '');
  writeFileSync(file, src.replace(m[1], fm));
}
