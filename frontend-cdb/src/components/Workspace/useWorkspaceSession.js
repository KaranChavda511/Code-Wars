import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { queryKeys } from '../../hooks/queries.js';
import API from '../../services/api.js';
import { getErrorMessage, notifyError } from '../../services/errors.js';
import { getStarterCode } from '../../utils/challenge.js';
import { computeResultDelta, submitLockReason, validateCode } from '../../utils/workspace.js';
import { ToastIcon } from '../ui/sonner.jsx';

const draftKey = (challengeId) => `cdb:draft:${challengeId}`;
const readDraft = (challengeId) => {
  try {
    return localStorage.getItem(draftKey(challengeId));
  } catch {
    return null;
  }
};
const writeDraft = (challengeId, code) => {
  try {
    localStorage.setItem(draftKey(challengeId), code);
  } catch {
    /* storage full or blocked: drafts are a convenience only */
  }
};

let entryId = 0;

/**
 * @typedef {{ source: 'run' | 'submit', success: boolean, passedCount: number, totalTests: number,
 *   testResults: any[], error?: string, awarded?: number, alreadySolved?: boolean, ownChallenge?: boolean,
 *   code: string, at: number, id: number, delta?: ReturnType<typeof computeResultDelta> | null }} WorkspaceResult
 */

/**
 * The state of one challenge in a workspace: the code (a per-challenge draft in solo play), Run
 * against the examples, Submit, the last result, a console log of every run and submit, and why
 * Submit is locked.
 *
 * Solo play (no `onSubmit`) grades with POST /submissions/submit, then shows the Accepted moment:
 * the user is re-read (score, rank, tier) and the delta computed, and the challenge list, this
 * challenge's stats, your history and the ladder are refreshed. A battle passes `onSubmit(code)`
 * that resolves to `{ success, passedCount, totalTests, testResults? }`, or null when it was
 * cancelled (e.g. the final-answer confirm), plus `submitDisabledReason` to lock submitting.
 *
 * @param {{ challenge: any, onSubmit?: (code: string) => Promise<any>, submitDisabledReason?: string, persistDraft?: boolean, hasExamples?: boolean }} args
 */
const useWorkspaceSession = ({ challenge, onSubmit = undefined, submitDisabledReason = '', persistDraft = undefined, hasExamples = undefined }) => {
  const isSolo = !onSubmit;
  const keepDraft = persistDraft ?? isSolo;
  const challengeId = String(challenge._id);
  const starter = useMemo(() => getStarterCode(challenge), [challenge]);
  const [initialCode] = useState(() => (keepDraft && readDraft(challengeId)) || starter);
  const [code, setCode] = useState(initialCode);
  const [lastRun, setLastRun] = useState(/** @type {WorkspaceResult | null} */ (null));
  const [result, setResult] = useState(/** @type {WorkspaceResult | null} */ (null));
  const [log, setLog] = useState(/** @type {WorkspaceResult[]} */ ([]));
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { user, updateUser, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  });

  // Draft per challenge: saved as you type; on leaving, saved at once with a "Draft saved" note
  // when the code changed since it was loaded.
  const codeRef = useRef(code);
  useEffect(() => {
    codeRef.current = code;
    if (!keepDraft) return undefined;
    const timer = setTimeout(() => writeDraft(challengeId, code), 400);
    return () => clearTimeout(timer);
  }, [code, challengeId, keepDraft]);
  useEffect(() => {
    if (!keepDraft) return undefined;
    return () => {
      if (codeRef.current === initialCode) return;
      writeDraft(challengeId, codeRef.current);
      toast('Draft saved', { id: `draft-${challengeId}`, icon: createElement(ToastIcon, { icon: Save }) });
    };
  }, [keepDraft, challengeId, initialCode]);

  const codeError = validateCode(code);
  const examples = hasExamples ?? (challenge.testCases?.length ?? 0) > 0;
  const lockReason = submitLockReason({
    signedIn: Boolean(user),
    external: submitDisabledReason,
    codeError,
    hasExamples: examples,
    passedCode: lastRun?.success ? lastRun.code : null,
    code,
  });

  const record = useCallback((entry) => {
    setResult(entry);
    setLog((prev) => [...prev.slice(-19), entry]);
  }, []);

  const run = useCallback(async () => {
    if (running || submitting) return null;
    if (!userRef.current) {
      toast.error('Log in to run your code');
      return null;
    }
    const current = codeRef.current;
    const invalid = validateCode(current);
    if (invalid) {
      toast.error(invalid);
      return null;
    }
    setRunning(true);
    try {
      const { data } = await API.post('/code/run', { challengeId, code: current });
      entryId += 1;
      const entry = { ...data, testResults: data.testResults ?? [], source: /** @type {const} */ ('run'), code: current, at: Date.now(), id: entryId };
      setLastRun(entry);
      record(entry);
      return entry;
    } catch (error) {
      notifyError(error, 'Could not run your code');
      return null;
    } finally {
      setRunning(false);
    }
  }, [running, submitting, challengeId, record]);

  const invalidateAfterSubmit = useCallback(() => {
    const uid = userRef.current?.id ?? userRef.current?._id;
    queryClient.invalidateQueries({ queryKey: ['challenges'] });
    queryClient.invalidateQueries({ queryKey: ['challenge', challengeId] });
    queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard });
    queryClient.invalidateQueries({ queryKey: queryKeys.platformStats });
    if (uid) {
      queryClient.invalidateQueries({ queryKey: ['user', uid] });
      queryClient.invalidateQueries({ queryKey: queryKeys.recommended(uid) });
    }
  }, [queryClient, challengeId]);

  const submit = useCallback(async () => {
    if (running || submitting || lockReason) return null;
    const current = codeRef.current;
    setSubmitting(true);
    try {
      if (onSubmit) {
        const outcome = await onSubmit(current);
        if (!outcome) return null;
        entryId += 1;
        const entry = { testResults: [], ...outcome, source: /** @type {const} */ ('submit'), code: current, at: Date.now(), id: entryId };
        record(entry);
        return entry;
      }
      const before = userRef.current;
      const snapshot = before ? { score: before.score ?? 0, rank: before.rank ?? null, tier: before.tier ?? null } : null;
      const { data } = await API.post('/submissions/submit', { challengeId, code: current });
      entryId += 1;
      /** @type {WorkspaceResult} */
      const entry = { ...data, testResults: data.testResults ?? [], source: 'submit', code: current, at: Date.now(), id: entryId, delta: null };
      if (data.success && data.awarded > 0 && before) {
        // The HUD moves at once (score, solved state); rank and tier follow the re-read.
        updateUser({
          score: (before.score ?? 0) + data.awarded,
          solvedChallenges: [...(before.solvedChallenges ?? []), { challengeId }],
        });
        record(entry);
        const after = await refreshUser();
        const delta = computeResultDelta(snapshot, after, data.awarded);
        const withDelta = { ...entry, delta };
        setResult((prev) => (prev?.id === entry.id ? withDelta : prev));
        setLog((prev) => prev.map((e) => (e.id === entry.id ? withDelta : e)));
        toast.success(`Accepted · +${data.awarded} pts`, { description: `First solve of ${challenge.title}` });
        invalidateAfterSubmit();
        return withDelta;
      }
      record(entry);
      if (data.success) toast.success('Accepted', { description: data.ownChallenge ? 'Your own challenge: no points' : 'Solved before: no new points' });
      invalidateAfterSubmit();
      return entry;
    } catch (error) {
      if (!error?.handled) toast.error('Submission failed', { description: getErrorMessage(error, 'Try again in a moment.') });
      return null;
    } finally {
      setSubmitting(false);
    }
  }, [running, submitting, lockReason, onSubmit, challengeId, challenge.title, record, updateUser, refreshUser, invalidateAfterSubmit]);

  const reset = useCallback(() => {
    setCode(starter);
    setLastRun(null);
    setResult(null);
  }, [starter]);

  return {
    code,
    setCode,
    starter,
    isStarter: code === starter,
    codeError,
    hasExamples: examples,
    lastRun,
    result,
    log,
    running,
    submitting,
    busy: running || submitting,
    lockReason,
    run,
    submit,
    reset,
  };
};

export default useWorkspaceSession;
