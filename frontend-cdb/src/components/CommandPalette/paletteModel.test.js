import { describe, expect, it } from 'vitest';
import {
  buildGroups,
  cycleFilter,
  filterActions,
  filterOptions,
  flattenGroups,
  highlightParts,
  matchText,
  moveActive,
  normalizeQuery,
  recentItems,
  searchResultsToItems,
  wordStart,
} from './paletteModel.js';

const action = (id, label, keywords = '') => ({ id, kind: /** @type {const} */ ('action'), label, keywords });
const ACTIONS = [
  action('ctx:run', 'Run code', 'execute test'),
  action('go-hub', 'Go to Battle hub', 'home play hub'),
  action('go-practice', 'Browse challenges', 'practice list problems'),
  action('go-ladder', 'Open the ladder', 'leaderboard rank'),
  action('theme', 'Switch to dark theme', 'dark light mode appearance theme'),
  action('logout', 'Log out', 'sign out exit'),
];

// Shape of GET /search?q=
const SEARCH = {
  challenges: [
    { _id: 'c1', title: 'Sum of Two Numbers', category: 'Math', difficulty: 'Easy', acceptance: 70 },
    { _id: 'c2', title: 'Two Sum', category: 'Arrays', difficulty: 'Medium', acceptance: 43 },
  ],
  players: [{ _id: 'p1', username: 'kabir_builds', score: 450, rank: 2, tier: 'Apex' }],
  rooms: [{ roomId: 'room-1', roomName: 'Evening arrays scrim', status: 'waiting', players: 1, host: 'neha_writes_code' }],
};

describe('matching', () => {
  it('finds word starts after spaces, dots, underscores and dashes', () => {
    expect(wordStart('Go to Battle hub', 'bat')).toBe(6);
    expect(wordStart('kabir_builds', 'bui')).toBe(6);
    expect(wordStart('meera.js', 'js')).toBe(6);
    expect(wordStart('Battle', 'att')).toBe(-1);
  });

  it('ranks a label prefix over a word start over a substring over a keyword', () => {
    expect(matchText('Log out', '', 'log')).toEqual({ score: 0, hl: [0, 3] });
    expect(matchText('Open the ladder', '', 'lad')).toEqual({ score: 1, hl: [9, 3] });
    expect(matchText('Battle', '', 'att')).toEqual({ score: 2, hl: [1, 3] });
    expect(matchText('Open the ladder', 'leaderboard rank', 'leader')).toEqual({ score: 3, hl: null });
    expect(matchText('Open the ladder', 'leaderboard', 'zzz')).toBeNull();
  });

  it('is case-insensitive and ignores surrounding spaces', () => {
    expect(matchText('Two Sum', '', '  SUM ')).toEqual({ score: 1, hl: [4, 3] });
  });
});

describe('filterActions', () => {
  it('keeps matching actions, best match first', () => {
    const out = filterActions(ACTIONS, 'o');
    // "Open…" is a prefix (0), "Log out" a word start (1), the rest contain an "o" (2, in order).
    expect(out.map((a) => a.id)).toEqual(['go-ladder', 'logout', 'ctx:run', 'go-hub', 'go-practice', 'theme']);
    expect(out.map((a) => a.score)).toEqual([0, 1, 2, 2, 2, 2]);
  });

  it('matches through keywords without highlighting', () => {
    const [hit] = filterActions(ACTIONS, 'leaderboard');
    expect(hit.id).toBe('go-ladder');
    expect(hit.hl).toBeNull();
  });

  it('keeps registration order on ties, so page actions stay first', () => {
    const out = filterActions([action('ctx:submit', 'Submit'), action('x', 'Submit feedback')], 'sub');
    expect(out.map((a) => a.id)).toEqual(['ctx:submit', 'x']);
  });
});

describe('highlightParts', () => {
  it('splits the label around the match', () => {
    expect(highlightParts('Two Sum', [4, 3])).toEqual([
      { text: 'Two ', match: false },
      { text: 'Sum', match: true },
    ]);
  });

  it('returns the plain label without a usable range', () => {
    expect(highlightParts('Two Sum', null)).toEqual([{ text: 'Two Sum', match: false }]);
    expect(highlightParts('Two Sum', [20, 3])).toEqual([{ text: 'Two Sum', match: false }]);
  });
});

describe('search results', () => {
  it('maps the API shape to palette items that open through the router', () => {
    const { challenges, players, rooms } = searchResultsToItems(SEARCH);
    expect(challenges[1]).toMatchObject({ kind: 'challenge', label: 'Two Sum', right: '43%', to: '/challenges?selected=c2', sub: 'Arrays · Medium' });
    expect(players[0]).toMatchObject({ kind: 'player', label: 'kabir_builds', sub: '#2 · 450 pts · Apex', to: '/leaderboard?player=kabir_builds' });
    expect(rooms[0]).toMatchObject({ kind: 'room', label: 'Evening arrays scrim', to: '/multiplayer?room=room-1' });
    expect(rooms[0].sub).toBe('Open · 1 player · host neha_writes_code');
  });

  it('treats a missing payload as no results', () => {
    expect(searchResultsToItems(undefined)).toEqual({ challenges: [], players: [], rooms: [] });
  });
});

describe('recentItems', () => {
  it('keeps the newest attempt per challenge, up to the limit', () => {
    const recent = [
      { challengeId: 'a', title: 'Valid Parentheses', difficulty: 'Medium', verdict: 'Wrong answer', at: '2026-11-09T08:45:48Z' },
      { challengeId: 'b', title: 'Reverse String', difficulty: 'Easy', verdict: 'Accepted', at: '2026-11-08T21:26:06Z' },
      { challengeId: 'a', title: 'Valid Parentheses', difficulty: 'Medium', verdict: 'Wrong answer', at: '2026-11-07T23:45:48Z' },
      { challengeId: 'c', title: 'Two Sum', difficulty: 'Medium', verdict: 'Accepted', at: '2026-11-06T10:00:00Z' },
    ];
    const items = recentItems(recent, () => '9 Nov', 2);
    expect(items.map((i) => i.label)).toEqual(['Valid Parentheses', 'Reverse String']);
    expect(items[0].sub).toBe('Medium · wrong answer 9 Nov');
    expect(items[0].to).toBe('/challenges?selected=a');
  });
});

describe('buildGroups', () => {
  const results = searchResultsToItems(SEARCH);

  it('shows the empty-input groups (skipping empty ones) when there is no query', () => {
    const groups = buildGroups({
      q: '  ',
      filter: 'all',
      actions: ACTIONS,
      results,
      empty: [
        { key: 'context', label: 'Two Sum', items: [] },
        { key: 'recent', label: 'Recent', items: [ACTIONS[0]] },
      ],
    });
    expect(groups.map((g) => g.key)).toEqual(['recent']);
  });

  it('orders Actions, Challenges, Players, Rooms and caps each under All', () => {
    const groups = buildGroups({ q: 's', filter: 'all', actions: ACTIONS, results });
    expect(groups.map((g) => g.key)).toEqual(['action', 'challenge', 'player', 'room']);
    const actionGroup = groups[0];
    expect(actionGroup.items.length).toBeLessThanOrEqual(4);
    expect(actionGroup.total).toBe(filterActions(ACTIONS, 's').length);
  });

  it('shows one type in full under a filter', () => {
    const groups = buildGroups({ q: 's', filter: 'challenge', actions: ACTIONS, results });
    expect(groups).toHaveLength(1);
    expect(groups[0].items).toHaveLength(2);
    expect(groups[0].items[1].hl).toEqual([4, 1]);
  });

  it('lists filter options only for types with results', () => {
    const opts = filterOptions({ q: 'two', actions: ACTIONS, results: { ...results, players: [], rooms: [] } });
    expect(opts.map((o) => o.kind)).toEqual(['challenge']);
  });

  it('flattens groups in keyboard order', () => {
    const groups = buildGroups({ q: 's', filter: 'all', actions: ACTIONS, results });
    expect(flattenGroups(groups)).toHaveLength(groups.reduce((n, g) => n + g.items.length, 0));
  });
});

describe('keyboard helpers', () => {
  it('Tab cycles all → each type with results → all; Shift+Tab goes back', () => {
    const kinds = ['action', 'challenge', 'room'];
    expect(cycleFilter(kinds, 'all')).toBe('action');
    expect(cycleFilter(kinds, 'room')).toBe('all');
    expect(cycleFilter(kinds, 'all', true)).toBe('room');
    expect(cycleFilter(kinds, 'player')).toBe('action');
  });

  it('arrow keys clamp to the list', () => {
    expect(moveActive(0, -1, 5)).toBe(0);
    expect(moveActive(4, 1, 5)).toBe(4);
    expect(moveActive(2, 1, 5)).toBe(3);
    expect(moveActive(3, 1, 0)).toBe(0);
  });

  it('trims queries to what the API accepts', () => {
    expect(normalizeQuery('  two sum  ')).toBe('two sum');
    expect(normalizeQuery('x'.repeat(80))).toHaveLength(50);
    expect(normalizeQuery(null)).toBe('');
  });
});
