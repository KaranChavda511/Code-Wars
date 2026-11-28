// Pure logic behind the challenge workspace (components/Workspace): URL tabs, code validation,
// the Submit lock, verdict copy, the Accepted moment's before → after delta, hint and skip
// confirm copy, the per-user hint store and the attempt history. No React (workspace.test.js).
import { HINT_COST } from './challengeBrowser.js';

export const PROBLEM_TABS = /** @type {const} */ (['description', 'hints', 'submissions']);
export const PANEL_TABS = /** @type {const} */ (['tests', 'console', 'history']);

/** Server limit for a solution (validate.js / codeExecutor MAX_CODE_LENGTH). */
export const MAX_CODE_LENGTH = 50_000;

const fmt = (n) => Number(n ?? 0).toLocaleString('en-US');
const pts = (n) => `${fmt(n)} ${Math.abs(n) === 1 ? 'pt' : 'pts'}`;

/**
 * Inline validation for the editor: '' when the code can be run / submitted, otherwise why not.
 * @param {string} code
 */
export const validateCode = (code) => {
  const text = String(code ?? '');
  if (!text.trim()) return 'Write some code first';
  if (text.length > MAX_CODE_LENGTH) return `${fmt(text.length)} characters, the limit is ${fmt(MAX_CODE_LENGTH)}`;
  return '';
};

/**
 * Why Submit is locked ('' = unlocked). Order: a caller's own reason (battle: already submitted,
 * time up), invalid code, then the examples gate: with public examples, the exact code being
 * submitted must have passed them with Run.
 * @param {{ signedIn: boolean, external?: string, codeError?: string, hasExamples: boolean, passedCode: string | null, code: string }} args
 */
export const submitLockReason = ({ signedIn, external = '', codeError = '', hasExamples, passedCode, code }) => {
  if (!signedIn) return '';
  if (external) return external;
  if (codeError) return codeError;
  if (!hasExamples) return '';
  if (passedCode === null) return 'Pass the examples with Run to unlock Submit';
  if (passedCode !== code) return 'Code changed since the last run. Run it again';
  return '';
};

/**
 * The examples chip in the editor header for the last Run.
 * @param {{ lastRun: { success: boolean, passedCount?: number, totalTests?: number, code: string } | null, code: string }} args
 * @returns {{ tone: 'ok' | 'bad' | 'neutral', label: string, icon: string }}
 */
export const examplesState = ({ lastRun, code }) => {
  if (!lastRun) return { tone: 'neutral', label: 'Not run yet', icon: 'play' };
  if (lastRun.code !== code) return { tone: 'neutral', label: 'Edited since run', icon: 'edit' };
  if (lastRun.success) return { tone: 'ok', label: 'All examples pass', icon: 'check' };
  if (!lastRun.totalTests) return { tone: 'bad', label: 'Could not run', icon: 'x' };
  return { tone: 'bad', label: `${lastRun.passedCount ?? 0} of ${lastRun.totalTests} examples pass`, icon: 'x' };
};

/**
 * The verdict for a run or submit result: a short title and one line.
 * @param {any} result `{ source: 'run' | 'submit', success, passedCount, totalTests, awarded, alreadySolved, ownChallenge, error }`
 * @returns {{ tone: 'success' | 'danger', title: string, text: string } | null}
 */
export const describeVerdict = (result) => {
  if (!result) return null;
  const { source, passedCount = 0, totalTests = 0, success } = result;
  if (source === 'submit') {
    if (success && result.awarded > 0) return { tone: 'success', title: 'Accepted', text: `+${pts(result.awarded)}, first solve` };
    if (success && result.ownChallenge) return { tone: 'success', title: 'Accepted', text: 'Your own challenge: no points' };
    if (success && result.alreadySolved) return { tone: 'success', title: 'Accepted', text: 'Solved before: no new points' };
    if (success) return { tone: 'success', title: 'Accepted', text: `All ${totalTests} tests pass` };
    if (!totalTests && result.error) return { tone: 'danger', title: 'Could not run', text: String(result.error) };
    return { tone: 'danger', title: 'Not accepted', text: `${passedCount} of ${totalTests} tests pass, hidden ones included` };
  }
  if (success) return { tone: 'success', title: 'All examples pass', text: 'Submit when ready' };
  if (!totalTests && result.error) return { tone: 'danger', title: 'Could not run', text: String(result.error) };
  return { tone: 'danger', title: `${passedCount} of ${totalTests} examples pass`, text: 'Check the failing cases' };
};

/**
 * The Accepted moment: what the submit changed. `before` is the user captured before submitting,
 * `after` the re-read /users/me (null if that failed: the score is then estimated from `awarded`).
 * @param {{ score?: number, rank?: number | null, tier?: { name?: string, level?: number } | null } | null} before
 * @param {{ score?: number, rank?: number | null, tier?: { name?: string, level?: number } | null } | null} after
 * @param {number} awarded
 */
export const computeResultDelta = (before, after, awarded = 0) => {
  const fromScore = Number(before?.score ?? 0);
  const toScore = Number.isFinite(after?.score) ? Number(after.score) : fromScore + Number(awarded || 0);
  const fromRank = Number.isFinite(before?.rank) ? Number(before.rank) : null;
  const toRank = Number.isFinite(after?.rank) ? Number(after.rank) : null;
  const fromTier = before?.tier?.name ?? null;
  const toTier = after?.tier?.name ?? fromTier;
  return {
    awarded: Number(awarded || 0),
    score: { from: fromScore, to: toScore, change: toScore - fromScore },
    rank: fromRank !== null && toRank !== null ? { from: fromRank, to: toRank, up: fromRank - toRank } : null,
    tier: fromTier || toTier ? { from: fromTier, to: toTier, changed: Boolean(fromTier && toTier && fromTier !== toTier) } : null,
  };
};

/**
 * Confirm copy for revealing a paid hint (spec: "Reveal hint 2? Costs 5 pts (score 145 → 140).").
 * @param {{ index: number, cost?: number, score?: number }} args
 */
export const hintConfirm = ({ index, cost = HINT_COST, score = 0 }) => ({
  title: `Reveal hint ${index + 1}?`,
  description: `Costs ${pts(cost)} (score ${fmt(score)} → ${fmt(score - cost)}).`,
  confirmLabel: `Reveal for ${pts(cost)}`,
  cancelLabel: 'Keep trying',
  tone: /** @type {const} */ ('default'),
  icon: 'bulb',
});

/** Why Skip is unavailable ('' = available). */
export const skipDisabledReason = ({ signedIn, powerUps }) => {
  if (!signedIn) return 'Log in to use power-ups';
  if (!(powerUps > 0)) return 'No power-ups left';
  return '';
};

/** Confirm copy for the Skip power-up ("Use a skip? You have N left."). */
export const skipConfirm = (powerUps) => ({
  title: 'Use a skip?',
  description: `You have ${powerUps} ${powerUps === 1 ? 'power-up' : 'power-ups'} left. Skip opens a random other challenge.`,
  confirmLabel: 'Use a skip',
  cancelLabel: 'Keep solving',
  tone: /** @type {const} */ ('default'),
  icon: 'skip',
});

// ── Revealed hints, remembered per user and challenge ───────────────────────
// The server charges a hint once and returns cost 0 after that, but does not list which hints
// you paid for, so the client remembers the ones it revealed (text included) in localStorage.

export const hintStoreKey = (userId, challengeId) => `cdb:hints:${userId}:${challengeId}`;

/**
 * Revealed hints as { [index]: text }. Never throws.
 * @param {Pick<Storage, 'getItem'> | null} storage
 */
export const readRevealedHints = (storage, userId, challengeId) => {
  if (!userId || !challengeId) return {};
  try {
    const parsed = JSON.parse(storage?.getItem(hintStoreKey(userId, challengeId)) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([k, v]) => /^\d+$/.test(k) && typeof v === 'string'));
  } catch {
    return {};
  }
};

/**
 * Saves one revealed hint; returns the new map. Never throws.
 * @param {Pick<Storage, 'getItem' | 'setItem'> | null} storage
 */
export const writeRevealedHint = (storage, userId, challengeId, index, text) => {
  const next = { ...readRevealedHints(storage, userId, challengeId), [index]: String(text ?? '') };
  try {
    storage?.setItem(hintStoreKey(userId, challengeId), JSON.stringify(next));
  } catch {
    /* storage blocked: the hint still shows for this visit */
  }
  return next;
};

// ── Attempt history (GET /challenges/:id/stats `mine`) ──────────────────────

/**
 * Your attempts, oldest first, numbered from 1 (also accepts its own output, so it is safe to re-apply).
 * @param {{ at: string, isCorrect?: boolean, accepted?: boolean, runtime: number | null, passed?: number, total?: number }[]} mine
 */
export const attemptSeries = (mine) =>
  (Array.isArray(mine) ? mine : [])
    .slice()
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    .map((a, i) => ({
      n: i + 1,
      at: a.at,
      accepted: Boolean(a.isCorrect ?? a.accepted),
      runtime: Number.isFinite(a.runtime) ? Math.round(a.runtime * 10) / 10 : null,
      passed: a.passed ?? null,
      total: a.total ?? null,
    }));

/** Totals for the history note: attempts, accepted, and the attempt number of the first accept. */
export const summarizeAttempts = (mine) => {
  const series = attemptSeries(mine);
  const first = series.find((a) => a.accepted);
  return { total: series.length, accepted: series.filter((a) => a.accepted).length, firstAccepted: first ? first.n : null };
};
