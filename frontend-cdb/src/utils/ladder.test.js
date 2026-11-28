import { describe, expect, it } from 'vitest';
import {
  battleSummary,
  calendarStats,
  compareSeries,
  extendSeries,
  ladderNeighbours,
  rankAfterGain,
  rankForScore,
  scoreHistogram,
  sumDaily,
  tierBands,
} from './ladder.js';

const rows = [
  { _id: 'a', username: 'priya', score: 460, rank: 1 },
  { _id: 'b', username: 'kabir', score: 395, rank: 2 },
  { _id: 'c', username: 'aarav', score: 395, rank: 2 },
  { _id: 'd', username: 'demo', score: 145, rank: 4 },
  { _id: 'e', username: 'new', score: 0, rank: 5 },
];

describe('rankForScore / rankAfterGain', () => {
  it('shares ranks on ties', () => {
    expect(rankForScore([460, 395, 395, 145], 395)).toBe(2);
    expect(rankForScore([460, 395, 395, 145], 145)).toBe(4);
    expect(rankForScore([], 10)).toBe(1);
  });

  it('ranks your new score against everyone else', () => {
    expect(rankAfterGain(rows, 'd', 145, 250)).toBe(2);
    expect(rankAfterGain(rows, 'd', 145, 10)).toBe(4);
    expect(rankAfterGain(rows, 'd', 145, 400)).toBe(1);
  });
});

describe('ladderNeighbours', () => {
  it('returns the players just above and below', () => {
    const n = ladderNeighbours(rows, 'd');
    expect(n.above.map((r) => r._id)).toEqual(['c']);
    expect(n.me?._id).toBe('d');
    expect(n.below.map((r) => r._id)).toEqual(['e']);
    expect(n.list.map((r) => r._id)).toEqual(['c', 'd', 'e']);
  });

  it('handles the top and bottom of the ladder and wider spans', () => {
    expect(ladderNeighbours(rows, 'a').above).toEqual([]);
    expect(ladderNeighbours(rows, 'e').below).toEqual([]);
    expect(ladderNeighbours(rows, 'd', 2).above.map((r) => r._id)).toEqual(['b', 'c']);
  });

  it('is empty for an unknown or missing user', () => {
    expect(ladderNeighbours(rows, 'zzz').me).toBeNull();
    expect(ladderNeighbours(rows, null).list).toEqual([]);
  });
});

describe('scoreHistogram', () => {
  it('puts 0 in its own bin and bins the rest by 25 from 1', () => {
    const { bins, binOf } = scoreHistogram([0, 0, 1, 24, 25, 74, 75, 460], 25);
    expect(bins[0]).toMatchObject({ label: '0', count: 2 });
    expect(bins[1]).toMatchObject({ label: '1–24', from: 1, to: 24, count: 2 });
    expect(bins[2]).toMatchObject({ label: '25–49', count: 1 });
    expect(bins[3]).toMatchObject({ label: '50–74', count: 1 });
    expect(bins[4]).toMatchObject({ label: '75–99', count: 1 });
    expect(binOf(460)).toBe(19);
    expect(bins).toHaveLength(20);
    expect(bins[19]).toMatchObject({ label: '450–474', count: 1 });
    expect(bins.reduce((a, b) => a + b.count, 0)).toBe(8);
  });

  it('always has at least the 0 and first bin', () => {
    expect(scoreHistogram([]).bins.map((b) => b.label)).toEqual(['0', '1–24']);
  });
});

describe('tierBands', () => {
  const tiers = [
    { name: 'Apex', level: 4, min: 300, max: null },
    { name: 'Elite', level: 3, min: 150, max: 299 },
    { name: 'Challenger', level: 2, min: 75, max: 149 },
    { name: 'Rookie', level: 1, min: 1, max: 74 },
    { name: 'Unranked', level: 0, min: 0, max: 0 },
  ];

  it('maps score bands to bin ranges, lowest first, without Unranked', () => {
    const { bins, binOf } = scoreHistogram([460]);
    expect(tierBands(tiers, binOf, bins.length)).toEqual([
      { name: 'Rookie', level: 1, start: 1, end: 3 },
      { name: 'Challenger', level: 2, start: 4, end: 6 },
      { name: 'Elite', level: 3, start: 7, end: 12 },
      { name: 'Apex', level: 4, start: 13, end: 19 },
    ]);
  });

  it('drops bands above the top bin', () => {
    const { bins, binOf } = scoreHistogram([100]);
    expect(tierBands(tiers, binOf, bins.length).map((b) => b.name)).toEqual(['Rookie', 'Challenger']);
  });
});

describe('extendSeries / compareSeries', () => {
  it('starts at 0 and ends at the real score on the end day', () => {
    expect(extendSeries([['2026-08-04', 10], ['2026-08-07', 20]], { end: '2026-11-09', final: 15 })).toEqual([
      ['2026-08-04', 0],
      ['2026-08-04', 10],
      ['2026-08-07', 20],
      ['2026-11-09', 15],
    ]);
  });

  it('does not repeat the end point when the history already ends there at the score', () => {
    expect(extendSeries([['2026-11-09', 10]], { start: '2026-11-01', end: '2026-11-09', final: 10 })).toEqual([
      ['2026-11-01', 0],
      ['2026-11-09', 10],
    ]);
  });

  it('gives an empty history a flat line at its score', () => {
    expect(extendSeries([], { start: '2026-10-01', end: '2026-11-09', final: 0 })).toEqual([
      ['2026-10-01', 0],
      ['2026-11-09', 0],
    ]);
  });

  it('puts two players on one range from the earlier first day', () => {
    const { mine, theirs } = compareSeries([['2026-09-01', 10]], [['2026-07-21', 10], ['2026-08-01', 30]], {
      end: '2026-11-09',
      myScore: 10,
      theirScore: 30,
    });
    expect(mine[0]).toEqual(['2026-07-21', 0]);
    expect(theirs[0]).toEqual(['2026-07-21', 0]);
    expect(mine[mine.length - 1]).toEqual(['2026-11-09', 10]);
    expect(theirs[theirs.length - 1]).toEqual(['2026-11-09', 30]);
  });
});

describe('calendarStats', () => {
  it('counts active days, the best streak and the busiest day', () => {
    const s = calendarStats({ '2026-10-30': 2, '2026-10-31': 1, '2026-11-01': 5, '2026-11-03': 1, '2026-11-04': 0 });
    expect(s.activeDays).toBe(4);
    expect(s.bestStreak).toBe(3);
    expect(s.busiest).toEqual({ date: '2026-11-01', count: 5 });
    expect(s.total).toBe(9);
  });

  it('is empty for no activity', () => {
    expect(calendarStats({})).toEqual({ activeDays: 0, bestStreak: 0, busiest: null, total: 0 });
  });
});

describe('battleSummary / sumDaily', () => {
  it('counts battles played and rounds won', () => {
    const rooms = [
      { players: ['me', 'x'], rounds: [{ winner: 'me' }, { winner: 'x' }] },
      { players: ['x', 'y'], rounds: [{ winner: 'y' }] },
      { players: ['me'], rounds: [{ winner: null }, { winner: 'me' }] },
    ];
    expect(battleSummary(rooms, 'me')).toEqual({ played: 2, roundsWon: 2 });
    expect(battleSummary(rooms, null)).toEqual({ played: 0, roundsWon: 0 });
  });

  it('sums a daily series', () => {
    expect(sumDaily([{ submissions: 3, accepted: 1 }, { submissions: 2, accepted: 2 }])).toEqual({ submissions: 5, accepted: 3 });
  });
});
