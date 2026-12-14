/** Guide list filtering + URL sync (reference: /guides?tool=…&topic=…&q=…). DOM-free. */

export type LibState = { tool: string; topic: string; q: string };

export function parseQuery(search: string, tools: string[], topics: string[]): LibState {
  const p = new URLSearchParams(search);
  const pick = (v: string | null, allowed: string[]) => (v && allowed.includes(v) ? v : '');
  return { tool: pick(p.get('tool'), tools), topic: pick(p.get('topic'), topics), q: (p.get('q') ?? '').trim() };
}

export function toQuery(s: LibState): string {
  const p = new URLSearchParams();
  if (s.tool) p.set('tool', s.tool);
  if (s.topic) p.set('topic', s.topic);
  if (s.q.trim()) p.set('q', s.q.trim());
  const str = p.toString();
  return str ? `?${str}` : '';
}

export function matches(g: { tools: string[]; topics: string[]; search: string }, s: LibState): boolean {
  if (s.tool && !g.tools.includes(s.tool)) return false;
  if (s.topic && !g.topics.includes(s.topic)) return false;
  const q = s.q.trim().toLowerCase();
  return !q || g.search.toLowerCase().includes(q);
}

export function activeCount(s: LibState): number {
  return (s.tool ? 1 : 0) + (s.topic ? 1 : 0);
}
