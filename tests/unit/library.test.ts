import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuery, toQuery, matches, activeCount, type LibState } from '../../src/lib/library-filter.ts';

const TOOLS = ['gamdo', 'instagram', 'chatgpt'];
const TOPICS = ['card-news', 'short-form'];
const empty: LibState = { tool: '', topic: '', q: '' };

test('parseQuery reads tool/topic/q and drops unknown values', () => {
  assert.deepEqual(parseQuery('?tool=chatgpt&topic=short-form&q=Reels', TOOLS, TOPICS), {
    tool: 'chatgpt',
    topic: 'short-form',
    q: 'Reels',
  });
  assert.deepEqual(parseQuery('?tool=nope&topic=&q=', TOOLS, TOPICS), empty);
  assert.deepEqual(parseQuery('', TOOLS, TOPICS), empty);
});

test('toQuery writes only what is set, in a stable order', () => {
  assert.equal(toQuery(empty), '');
  assert.equal(toQuery({ tool: 'chatgpt', topic: '', q: '' }), '?tool=chatgpt');
  assert.equal(
    toQuery({ tool: 'chatgpt', topic: 'short-form', q: 'first line' }),
    '?tool=chatgpt&topic=short-form&q=first+line',
  );
  assert.equal(toQuery({ tool: '', topic: '', q: '   ' }), '');
});

test('round trip', () => {
  const s: LibState = { tool: 'gamdo', topic: 'card-news', q: 'hook' };
  assert.deepEqual(parseQuery(toQuery(s), TOOLS, TOPICS), s);
});

test('matches: tool and topic are exact, q is case-insensitive over the search text', () => {
  const g = {
    tools: ['instagram', 'tiktok'],
    topics: ['short-form'],
    search: '4 reels openings instagram tiktok short-form video',
  };
  assert.equal(matches(g, empty), true);
  assert.equal(matches(g, { ...empty, tool: 'instagram' }), true);
  assert.equal(matches(g, { ...empty, tool: 'chatgpt' }), false);
  assert.equal(matches(g, { ...empty, topic: 'card-news' }), false);
  assert.equal(matches(g, { ...empty, q: 'REELS' }), true);
  assert.equal(matches(g, { ...empty, q: '  openings  ' }), true);
  assert.equal(matches(g, { ...empty, q: 'carousel' }), false);
});

test('activeCount counts tool and topic filters (the mobile "Filters" badge)', () => {
  assert.equal(activeCount(empty), 0);
  assert.equal(activeCount({ tool: 'a', topic: '', q: 'x' }), 1);
  assert.equal(activeCount({ tool: 'a', topic: 'b', q: '' }), 2);
});
