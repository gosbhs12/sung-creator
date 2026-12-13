/**
 * Guide body conventions (mirrors the reference guide layout):
 *   ## Quick Start                       → free section, star icon in the TOC
 *   ## STEP 1. Do the thing: 2 min        → numbered step, minutes summed for "about N min"
 *   ## Anything else                      → extra section, listed under a divider in the TOC
 */

export type ParsedHeading =
  | { kind: 'quick'; title: string }
  | { kind: 'step'; num: number; title: string; minutes?: number }
  | { kind: 'extra'; title: string };

const QUICK_RE = /^quick\s*start$/i;
const STEP_RE = /^step\s+(\d+)\.\s*(.+?)(?::\s*(\d+)\s*mins?)?\s*$/i;

export function parseHeading(text: string): ParsedHeading {
  const t = text.trim();
  if (QUICK_RE.test(t)) return { kind: 'quick', title: t };
  const m = STEP_RE.exec(t);
  if (m) {
    const step: ParsedHeading = { kind: 'step', num: Number(m[1]), title: m[2].trim() };
    if (m[3]) step.minutes = Number(m[3]);
    return step;
  }
  return { kind: 'extra', title: t };
}

type Heading = { slug: string; text: string };
type Item<P> = P & { slug: string; index: number };

export type Outline = {
  quick?: Item<{ title: string }>;
  steps: Item<{ num: number; title: string; minutes?: number }>[];
  extras: Item<{ title: string }>[];
  totalMinutes: number;
  sectionCount: number;
};

/** Groups h2 headings (in document order) into Quick Start / steps / extras. */
export function outline(h2s: Heading[]): Outline {
  const o: Outline = { steps: [], extras: [], totalMinutes: 0, sectionCount: h2s.length };
  h2s.forEach((h, i) => {
    const p = parseHeading(h.text);
    const index = i + 1;
    if (p.kind === 'quick' && !o.quick) o.quick = { title: p.title, slug: h.slug, index };
    else if (p.kind === 'step') {
      o.steps.push({ num: p.num, title: p.title, minutes: p.minutes, slug: h.slug, index });
      o.totalMinutes += p.minutes ?? 0;
    } else o.extras.push({ title: p.title, slug: h.slug, index });
  });
  return o;
}

/** Same as outline() but from raw markdown body (for cards and RSS, where headings are not rendered). */
export function outlineFromBody(body: string): Outline {
  const h2s = [...body.matchAll(/^##\s+(.+)$/gm)].map((m, i) => ({ slug: String(i), text: m[1].trim() }));
  return outline(h2s);
}
