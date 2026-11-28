import { describe, expect, it } from 'vitest';
import {
  categoriesOf,
  countByDifficulty,
  filterChallenges,
  groupByCategory,
  isFiltered,
  moveSelection,
  nextChallengeId,
  orderedIds,
  pointsFor,
  readBrowserState,
  resolveSelection,
  statusOf,
} from './challengeBrowser.js';

const C = [
  { _id: 'a', title: 'Two Sum', functionName: 'twoSum', category: 'Arrays', difficulty: 'Medium', acceptance: 40, myStatus: 'tried' },
  { _id: 'b', title: 'Reverse String', functionName: 'reverse', category: 'Strings', difficulty: 'Easy', acceptance: 80, myStatus: 'solved' },
  { _id: 'c', title: 'Max Subarray', functionName: 'maxSub', category: 'Arrays', difficulty: 'Easy', acceptance: 60, myStatus: 'new' },
  { _id: 'd', title: 'Edit Distance', functionName: 'minDistance', category: 'Dynamic Programming', difficulty: 'Hard', acceptance: 25 },
  { _id: 'e', title: 'Contains Dup', functionName: 'hasDup', category: 'Arrays', difficulty: 'Easy', acceptance: 90 },
  { _id: 'f', title: 'Mystery', functionName: 'solve', difficulty: 'Medium' },
];
const solved = new Set(['b']);

describe('readBrowserState (URL → state)', () => {
  it('gives the defaults for an empty search', () => {
    expect(readBrowserState('')).toEqual({ q: '', difficulty: 'all', category: 'all', status: 'any', selected: '' });
  });

  it('reads every param', () => {
    expect(readBrowserState('?q=sum&difficulty=Easy&category=Hash%20Map&status=tried&selected=abc')).toEqual({
      q: 'sum',
      difficulty: 'Easy',
      category: 'Hash Map',
      status: 'tried',
      selected: 'abc',
    });
  });

  it('falls back on unknown difficulty / status and trims the category', () => {
    const s = readBrowserState('?difficulty=Insane&status=wat&category=%20%20');
    expect(s.difficulty).toBe('all');
    expect(s.status).toBe('any');
    expect(s.category).toBe('all');
  });

  it('knows when filters are on (selection does not count)', () => {
    expect(isFiltered(readBrowserState('?selected=a'))).toBe(false);
    expect(isFiltered(readBrowserState('?q=x'))).toBe(true);
    expect(isFiltered(readBrowserState('?status=new'))).toBe(true);
  });
});

describe('statusOf', () => {
  it('is null signed out and uses the solved list first', () => {
    expect(statusOf(C[0], null)).toBeNull();
    expect(statusOf({ _id: 'b', myStatus: 'new' }, solved)).toBe('solved');
    expect(statusOf(C[0], solved)).toBe('tried');
    expect(statusOf(C[4], solved)).toBe('new');
  });
});

describe('filterChallenges', () => {
  it('searches title, function and category', () => {
    expect(filterChallenges(C, { q: 'TWOSUM' }).map((c) => c._id)).toEqual(['a']);
    expect(filterChallenges(C, { q: 'dynamic' }).map((c) => c._id)).toEqual(['d']);
    expect(filterChallenges(C, { q: 'rev' }).map((c) => c._id)).toEqual(['b']);
  });

  it('combines difficulty, category and status', () => {
    expect(filterChallenges(C, { difficulty: 'Easy', category: 'Arrays' }).map((c) => c._id)).toEqual(['c', 'e']);
    expect(filterChallenges(C, { status: 'solved' }, solved).map((c) => c._id)).toEqual(['b']);
    expect(filterChallenges(C, { status: 'new' }, solved).map((c) => c._id)).toEqual(['c', 'd', 'e', 'f']);
    expect(filterChallenges(C, { category: 'Other' }).map((c) => c._id)).toEqual(['f']);
  });

  it('ignores the status filter when signed out', () => {
    expect(filterChallenges(C, { status: 'solved' }, null)).toHaveLength(C.length);
  });
});

describe('groupByCategory', () => {
  it('groups A–Z with Other last, sorted Easy → Hard then acceptance', () => {
    const groups = groupByCategory(C, C, solved);
    expect(groups.map((g) => g.name)).toEqual(['Arrays', 'Dynamic Programming', 'Strings', 'Other']);
    expect(groups[0].items.map((c) => c._id)).toEqual(['e', 'c', 'a']);
    expect(orderedIds(groups)).toEqual(['e', 'c', 'a', 'd', 'b', 'f']);
  });

  it('counts your solves over the whole category, not the filtered rows', () => {
    const rows = filterChallenges(C, { q: 'reverse' });
    const [strings] = groupByCategory(rows, C, solved);
    expect(strings).toMatchObject({ name: 'Strings', total: 1, solved: 1 });
    expect(groupByCategory(rows, C, null)[0].solved).toBeNull();
  });
});

describe('selection', () => {
  const ids = ['e', 'c', 'a', 'd'];
  it('keeps a visible selection, otherwise picks the first row', () => {
    expect(resolveSelection(ids, 'a')).toBe('a');
    expect(resolveSelection(ids, 'zzz')).toBe('e');
    expect(resolveSelection([], 'a')).toBe('');
  });

  it('moves with the arrow keys and stops at the ends', () => {
    expect(moveSelection(ids, 'c', 'ArrowDown')).toBe('a');
    expect(moveSelection(ids, 'c', 'ArrowUp')).toBe('e');
    expect(moveSelection(ids, 'e', 'ArrowUp')).toBe('e');
    expect(moveSelection(ids, 'd', 'ArrowDown')).toBe('d');
    expect(moveSelection(ids, 'c', 'End')).toBe('d');
    expect(moveSelection(ids, 'a', 'Home')).toBe('e');
    expect(moveSelection(ids, 'e', 'PageDown', 2)).toBe('a');
    expect(moveSelection(ids, 'e', 'Enter')).toBeNull();
    expect(moveSelection([], 'e', 'ArrowDown')).toBeNull();
  });
});

describe('nextChallengeId', () => {
  it('goes to the next unsolved challenge in browser order, wrapping', () => {
    // order: e c a d b f; b is solved
    expect(nextChallengeId(C, 'd', solved)).toBe('f');
    expect(nextChallengeId(C, 'f', solved)).toBe('e');
    expect(nextChallengeId([C[0]], 'a', solved)).toBeNull();
  });
});

describe('counts and points', () => {
  it('counts difficulties and categories', () => {
    expect(countByDifficulty(C)).toEqual({ all: 6, Easy: 3, Medium: 2, Hard: 1 });
    expect(categoriesOf(C)).toEqual([
      { name: 'Arrays', count: 3 },
      { name: 'Dynamic Programming', count: 1 },
      { name: 'Strings', count: 1 },
      { name: 'Other', count: 1 },
    ]);
  });

  it('gives first-solve points by difficulty', () => {
    expect(pointsFor({ difficulty: 'Hard' })).toBe(30);
    expect(pointsFor({})).toBe(10);
  });
});
