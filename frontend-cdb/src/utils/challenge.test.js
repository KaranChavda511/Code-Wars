import { describe, expect, it } from 'vitest';
import {
  countSolved,
  formatArgs,
  formatCall,
  formatRank,
  formatValue,
  getCategory,
  getDifficulty,
  getStarterCode,
  getSummary,
  parseDescription,
} from './challenge.js';

describe('getDifficulty', () => {
  it('normalises the stored value and defaults to Easy', () => {
    expect(getDifficulty({ difficulty: 'hard' })).toBe('Hard');
    expect(getDifficulty({ difficulty: 'Medium' })).toBe('Medium');
    expect(getDifficulty({})).toBe('Easy');
    expect(getDifficulty(null)).toBe('Easy');
  });
});

describe('test-case formatting', () => {
  it('shows the input as a call with its arguments', () => {
    expect(formatArgs('[[1,2,3,4,6]]')).toBe('[1,2,3,4,6]');
    expect(formatArgs('["abc", 2]')).toBe('"abc", 2');
    expect(formatCall('sum', '[1,2]')).toBe('sum(1, 2)');
  });

  it('keeps text that is not JSON as it is', () => {
    expect(formatArgs('not json')).toBe('"not json"');
    expect(formatValue('5')).toBe('5');
    expect(formatValue('"a"')).toBe('"a"');
  });
});

describe('getStarterCode', () => {
  it('prefers the challenge starter code', () => {
    expect(getStarterCode({ starterCode: 'x' })).toBe('x');
  });

  it('builds a stub whose parameters match the first test case', () => {
    expect(getStarterCode({ functionName: 'findMissing', testCases: [{ input: '[[1,2]]' }] })).toContain(
      'function findMissing(arr) {'
    );
    expect(getStarterCode({ functionName: 'add', testCases: [{ input: '[1, 2]' }] })).toContain('function add(a, b) {');
    expect(getStarterCode({ functionName: 'f' })).toContain('function f() {');
  });
});

describe('countSolved', () => {
  it('counts each challenge once', () => {
    expect(countSolved({ solvedChallenges: [{ challengeId: 'a' }, { challengeId: 'a' }, { challengeId: 'b' }] })).toBe(2);
    expect(countSolved({})).toBe(0);
  });
});

describe('formatRank', () => {
  it('shows a rank or the out-of-list fallback', () => {
    expect(formatRank(3)).toBe('#3');
    expect(formatRank(null)).toBe('100+');
  });
});

describe('parseDescription', () => {
  const text = [
    'Given an array of integers, return the indices of the two numbers that add up to target.',
    'Each input has exactly one solution.',
    '',
    'Example 1:',
    'Input: nums = [2,7,11,15], target = 9',
    'Output: [0,1]',
    'Explanation: nums[0] + nums[1] == 9',
    '',
    'Constraints:',
    '- 2 <= nums.length <= 10^4',
    '- Only one valid answer exists.',
  ].join('\n');

  it('keeps paragraphs, examples and constraints apart', () => {
    expect(parseDescription(text)).toEqual([
      {
        type: 'text',
        text: 'Given an array of integers, return the indices of the two numbers that add up to target.\nEach input has exactly one solution.',
      },
      {
        type: 'example',
        title: 'Example 1',
        lines: [
          { label: 'Input', value: 'nums = [2,7,11,15], target = 9' },
          { label: 'Output', value: '[0,1]' },
          { label: 'Explanation', value: 'nums[0] + nums[1] == 9' },
        ],
      },
      { type: 'list', title: 'Constraints', items: ['2 <= nums.length <= 10^4', 'Only one valid answer exists.'] },
    ]);
  });

  it('handles plain one-line descriptions and empty input', () => {
    expect(parseDescription('Add two numbers')).toEqual([{ type: 'text', text: 'Add two numbers' }]);
    expect(parseDescription('')).toEqual([]);
    expect(parseDescription(undefined)).toEqual([]);
  });

  it('summarises with the first paragraph only', () => {
    expect(getSummary(text)).toBe(
      'Given an array of integers, return the indices of the two numbers that add up to target. Each input has exactly one solution.'
    );
  });
});

describe('getCategory', () => {
  it('returns a trimmed category or null', () => {
    expect(getCategory({ category: ' Arrays ' })).toBe('Arrays');
    expect(getCategory({})).toBeNull();
  });
});
