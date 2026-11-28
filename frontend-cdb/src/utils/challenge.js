// Pure display helpers for challenges (no React, no network): unit-tested in challenge.test.js.

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

/** The challenge's difficulty. Older challenges have none stored; the server scores those as Easy. */
export const getDifficulty = (challenge) =>
  DIFFICULTIES.find((d) => d.toLowerCase() === String(challenge?.difficulty ?? '').toLowerCase()) ?? 'Easy';

/** JSON text from the server parsed when possible, else the raw text. */
const parseJson = (text) => {
  if (typeof text !== 'string') return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/** A value as compact source text: `[1,2]`, `"abc"`, `5`. */
export const formatValue = (value) => {
  const parsed = parseJson(value);
  if (parsed === undefined) return 'undefined';
  try {
    return JSON.stringify(parsed);
  } catch {
    return String(parsed);
  }
};

/** Test-case input (a JSON array of arguments) as the arguments list: `[1,2], 3`. */
export const formatArgs = (input) => {
  const parsed = parseJson(input);
  if (!Array.isArray(parsed)) return formatValue(input);
  return parsed.map((arg) => JSON.stringify(arg)).join(', ');
};

/** `name([1,2], 3)` for a test case, the way the solution is called. */
export const formatCall = (functionName, input) => `${functionName || 'solve'}(${formatArgs(input)})`;

const paramName = (value, index, count) => {
  const suffix = count > 1 ? String(index + 1) : '';
  if (Array.isArray(value)) return `arr${suffix}`;
  if (typeof value === 'string') return `str${suffix}`;
  if (typeof value === 'number') return count > 1 ? ['a', 'b', 'c', 'd', 'e'][index] ?? `n${suffix}` : 'n';
  return `arg${index + 1}`;
};

/**
 * Editor starting code: the challenge's own starter code, or a function stub named after
 * `functionName` whose parameters match the first test case's arguments.
 */
export const getStarterCode = (challenge) => {
  if (challenge?.starterCode) return challenge.starterCode;
  const name = challenge?.functionName || 'solve';
  const args = parseJson(challenge?.testCases?.[0]?.input);
  const params = Array.isArray(args) ? args.map((arg, i) => paramName(arg, i, args.length)).join(', ') : '';
  return `function ${name}(${params}) {\n  // Write your solution here\n  \n}\n`;
};

/** Ids of the challenges a user has solved (the server can list one challenge more than once). */
export const getSolvedIds = (user) =>
  new Set((user?.solvedChallenges ?? []).map((s) => String(s?.challengeId ?? s)).filter(Boolean));

/** How many distinct challenges a leaderboard row / user has solved. */
export const countSolved = (user) => getSolvedIds(user).size;

/** A global rank as "#3", or "100+" when the player is outside the listed top 100. */
export const formatRank = (rank) => (rank ? `#${rank}` : '100+');

/** The challenge's category, or null when it has none. */
export const getCategory = (challenge) => {
  const category = typeof challenge?.category === 'string' ? challenge.category.trim() : '';
  return category || null;
};

const IO_LINE = /^(Input|Output|Explanation)\s*:\s*(.*)$/i;
const EXAMPLE_LINE = /^Example\s*\d*\s*:?\s*$/i;
const CONSTRAINTS_LINE = /^Constraints\s*:?\s*(.*)$/i;
const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

/**
 * Splits a plain-text description into display blocks, keeping its structure:
 * - `{ type: 'text', text }` for prose paragraphs (separated by blank lines),
 * - `{ type: 'example', title, lines: [{ label, value }] }` for "Example 1:" + Input/Output lines,
 * - `{ type: 'list', title, items }` for "Constraints:" (or any bulleted run).
 */
export const parseDescription = (text) => {
  if (typeof text !== 'string' || !text.trim()) return [];
  const blocks = [];
  for (const chunk of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
    if (lines.length === 0) continue;

    let i = 0;
    while (i < lines.length) {
      const line = lines[i].trim();

      if (EXAMPLE_LINE.test(line) || IO_LINE.test(line)) {
        const title = EXAMPLE_LINE.test(line) ? line.replace(/:\s*$/, '') : '';
        if (title) i += 1;
        const rows = [];
        while (i < lines.length && IO_LINE.test(lines[i].trim())) {
          const [, label, value] = lines[i].trim().match(IO_LINE);
          rows.push({ label: label[0].toUpperCase() + label.slice(1).toLowerCase(), value });
          i += 1;
        }
        blocks.push({ type: 'example', title, lines: rows });
        continue;
      }

      const constraints = line.match(CONSTRAINTS_LINE);
      if (constraints || BULLET.test(line)) {
        const items = [];
        if (constraints?.[1]) items.push(constraints[1]);
        if (constraints) i += 1;
        while (i < lines.length && (BULLET.test(lines[i]) || (constraints && !IO_LINE.test(lines[i].trim())))) {
          items.push(lines[i].replace(BULLET, '').trim());
          i += 1;
        }
        blocks.push({ type: 'list', title: constraints ? 'Constraints' : '', items });
        continue;
      }

      // Prose: gather lines up to the next structured line.
      const prose = [];
      while (
        i < lines.length &&
        !EXAMPLE_LINE.test(lines[i].trim()) &&
        !IO_LINE.test(lines[i].trim()) &&
        !CONSTRAINTS_LINE.test(lines[i].trim()) &&
        !BULLET.test(lines[i])
      ) {
        prose.push(lines[i].trim());
        i += 1;
      }
      blocks.push({ type: 'text', text: prose.join('\n') });
    }
  }
  return blocks;
};

/** The first prose paragraph, for one-line/two-line summaries in lists. */
export const getSummary = (description) => {
  const first = parseDescription(description).find((b) => b.type === 'text');
  return first ? first.text.replace(/\s*\n\s*/g, ' ') : '';
};
