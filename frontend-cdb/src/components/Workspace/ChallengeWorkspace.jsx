import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { queryKeys, useChallengeStatsQuery } from '../../hooks/queries.js';
import useLeaveGuard from '../../hooks/useLeaveGuard.js';
import useUrlState from '../../hooks/useUrlState.js';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import { getCategory, getDifficulty, getSolvedIds } from '../../utils/challenge.js';
import { HINT_COST, nextChallengeId, pointsFor, statusOf } from '../../utils/challengeBrowser.js';
import { modKeyLabel } from '../../utils/platform.js';
import {
  PANEL_TABS,
  PROBLEM_TABS,
  attemptSeries,
  examplesState,
  hintConfirm,
  readRevealedHints,
  skipConfirm,
  skipDisabledReason,
  writeRevealedHint,
} from '../../utils/workspace.js';
import { usePaletteActions } from '../CommandPalette/PaletteContext.jsx';
import Button from '../ui/button.jsx';
import { Chip, DifficultyChip } from '../ui/badge.jsx';
import { useConfirm } from '../ui/confirm.jsx';
import Tooltip from '../ui/tooltip.jsx';
import BottomPanel from './BottomPanel.jsx';
import EditorPane from './EditorPane.jsx';
import ProblemTabs from './ProblemTabs.jsx';
import WorkspaceLayout from './WorkspaceLayout.jsx';
import useWorkspaceSession from './useWorkspaceSession.js';
import './Workspace.css';

const FOCUS_KEY = 'cdb:ws:focus';
const readFocus = () => {
  try {
    return localStorage.getItem(FOCUS_KEY) === '1';
  } catch {
    return false;
  }
};
const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const Sep = () => <span className="ws-vsep" aria-hidden="true" />;

/**
 * A full challenge workspace: toolbar, problem tabs, Monaco, and the Tests / Console / History
 * panel, with every solo flow (drafts, Run, Submit gate, Accepted moment, hints, Skip, Reset,
 * focus mode, leave guard, palette actions). /challenges/:id renders it as-is.
 *
 * A live battle reuses it with:
 * - `toolbar`: replaces the solo left side (back, title, points, Skip); Focus, Run and Submit stay,
 * - `strip`: a row under the toolbar (player chips),
 * - `onSubmit(code)`: grades instead of /submissions/submit; resolve `{ success, passedCount,
 *   totalTests, testResults? }`, or null if cancelled (ask "Submit your final answer?" inside it),
 * - `submitDisabledReason`: locks Submit with that reason (already submitted, time up),
 * - `showHints={false}`, `showHistory={false}`, `layoutId="battle"`, `editorOverlay` (round over).
 * No leave guard or drafts are added when `onSubmit` is given: the battle owns those.
 *
 * @param {{
 *   challenge: any, toolbar?: any, strip?: any, onSubmit?: (code: string) => Promise<any>, submitDisabledReason?: string,
 *   showHints?: boolean, showHistory?: boolean, showSubmissions?: boolean, layoutId?: string, editorOverlay?: any,
 * }} props
 */
const ChallengeWorkspace = ({
  challenge,
  toolbar = null,
  strip = null,
  onSubmit = undefined,
  submitDisabledReason = '',
  showHints = undefined,
  showHistory = true,
  showSubmissions = undefined,
  layoutId = undefined,
  editorOverlay = null,
}) => {
  const isSolo = !onSubmit;
  const id = String(challenge._id);
  const navigate = useNavigate();
  const location = useLocation();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { user, updateUser, refreshUser } = useAuth();
  const signedIn = Boolean(user);
  const userId = user ? String(user.id ?? user._id ?? '') : null;
  const { challenges, isLoading: listLoading } = useChallenges();
  const item = useMemo(() => challenges.find((c) => String(c._id) === id) ?? null, [challenges, id]);
  const solvedIds = useMemo(() => (user ? getSolvedIds(user) : null), [user]);
  const status = item ? statusOf(item, solvedIds) : solvedIds?.has(id) ? 'solved' : null;
  const hidden = item?.hidden ?? 0;
  const hintCount = item?.hintCount ?? 0;
  const withHints = showHints ?? isSolo;
  const withSubmissions = showSubmissions ?? isSolo;

  const [tab, setTab] = useUrlState('tab', 'description', { allowed: PROBLEM_TABS });
  const [panel, setPanel] = useUrlState('panel', 'tests', { allowed: PANEL_TABS });
  const [focus, setFocusState] = useState(readFocus);
  const setFocus = useCallback((next) => {
    setFocusState(next);
    try {
      localStorage.setItem(FOCUS_KEY, next ? '1' : '0');
    } catch {
      /* not remembered */
    }
  }, []);

  const session = useWorkspaceSession({ challenge, onSubmit, submitDisabledReason });
  const stats = useChallengeStatsQuery(id, userId, { placeholderData: undefined, enabled: showHistory || withSubmissions });
  const attempts = useMemo(() => attemptSeries(stats.data?.mine), [stats.data]);

  // Async handlers finish after awaits: they must use the latest URL setters and never navigate
  // once this workspace is gone.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const latest = useRef({ setPanel, setTab, panel });
  useEffect(() => {
    latest.current = { setPanel, setTab, panel };
  });
  const layoutControls = useRef(/** @type {{ expand: () => void, toggleCollapsed: () => void } | null} */ (null));

  const showResults = useCallback(() => {
    if (!mounted.current) return;
    // No URL change while a dialog is open (e.g. "Leave while grading?"): it would cancel it.
    if (latest.current.panel !== 'tests' && !document.querySelector('[role="alertdialog"]')) latest.current.setPanel('tests');
    layoutControls.current?.expand();
  }, []);

  const run = useCallback(async () => {
    const r = await session.run();
    if (r) showResults();
  }, [session, showResults]);
  const submit = useCallback(async () => {
    if (session.lockReason) {
      if (session.codeError) toast.error(session.codeError);
      return;
    }
    const r = await session.submit();
    if (r) showResults();
  }, [session, showResults]);

  // Ctrl/⌘+Enter runs from anywhere on the page (Monaco handles it itself while focused).
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (document.querySelector('[role="alertdialog"], [role="dialog"]')) return;
      e.preventDefault();
      if (e.shiftKey) submit();
      else run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, submit]);

  // Leaving while a run or submit is in flight asks first (solo; a battle has its own guard).
  useLeaveGuard(isSolo && session.busy, {
    title: 'Leave while grading?',
    description: 'Your submission is still being graded. Leave anyway?',
    confirmLabel: 'Leave',
    cancelLabel: 'Stay',
    tone: 'danger',
  });

  const reset = useCallback(async () => {
    if (session.isStarter) return;
    const ok = await confirm({
      title: 'Reset your code?',
      description: 'The editor goes back to the starter code. Your changes are lost.',
      confirmLabel: 'Reset code',
      cancelLabel: 'Keep my code',
      tone: 'danger',
    });
    if (ok) session.reset();
  }, [confirm, session]);

  // ── Hints ──
  const [revealed, setRevealed] = useState(() => readRevealedHints(storage(), userId, id));
  const [hintPending, setHintPending] = useState(/** @type {number | null} */ (null));
  const revealHint = useCallback(
    async (index) => {
      if (!user || hintPending !== null || typeof revealed[index] === 'string') return;
      const score = user.score ?? 0;
      // /users/me lists the hints already paid for (on any device): re-opening those is free, no confirm.
      const alreadyPaid = (user.hintsUsed ?? []).some((h) => String(h.challengeId) === String(id) && h.index === index);
      if (!alreadyPaid) {
        const ok = await confirm(hintConfirm({ index, cost: HINT_COST, score }));
        if (!ok) return;
      }
      setHintPending(index);
      try {
        const { data } = await API.get(`/hints/${id}/${index}`);
        setRevealed(writeRevealedHint(storage(), userId, id, index, data.hint));
        if (data.cost > 0) {
          updateUser({ score: score - data.cost });
          refreshUser();
          queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard });
          if (userId) queryClient.invalidateQueries({ queryKey: ['user', userId] });
        } else if (!alreadyPaid) {
          toast('Already paid for', { description: 'No points taken this time.' });
        }
      } catch (error) {
        if (!error?.handled) toast.error('Could not reveal the hint', { description: getErrorMessage(error, 'Try again in a moment.') });
      } finally {
        if (mounted.current) setHintPending(null);
      }
    },
    [user, userId, id, hintPending, revealed, confirm, updateUser, refreshUser, queryClient]
  );
  const nextHint = Array.from({ length: hintCount }, (_, i) => i).find((i) => typeof revealed[i] !== 'string');

  // ── Skip power-up ──
  const powerUps = user?.powerUps ?? 0;
  const skipReason = skipDisabledReason({ signedIn, powerUps });
  const [skipping, setSkipping] = useState(false);
  const skip = useCallback(async () => {
    if (skipReason || skipping) return;
    if (!(await confirm(skipConfirm(powerUps)))) return;
    setSkipping(true);
    try {
      const { data } = await API.post('/powerups', { type: 'skipChallenge', challengeId: id });
      updateUser({ powerUps: data.powerUps });
      const next = data.nextChallenge;
      if (next?._id) {
        queryClient.setQueryData(queryKeys.challenge(String(next._id)), next);
        toast(`Skipped to ${next.title}`, { description: `${data.powerUps} ${data.powerUps === 1 ? 'power-up' : 'power-ups'} left` });
        if (mounted.current) navigate(`/challenges/${next._id}`);
      }
    } catch (error) {
      if (!error?.handled) toast.error('Could not skip', { description: getErrorMessage(error, 'Try again in a moment.') });
    } finally {
      if (mounted.current) setSkipping(false);
    }
  }, [skipReason, skipping, confirm, powerUps, id, updateUser, queryClient, navigate]);

  const goBack = useCallback(() => {
    if (location.state?.from === 'browser') navigate(-1);
    else navigate(`/challenges?selected=${encodeURIComponent(id)}`);
  }, [location.state, navigate, id]);

  const nextId = useMemo(() => nextChallengeId(challenges, id, solvedIds), [challenges, id, solvedIds]);

  usePaletteActions(
    [
      { id: 'ws-run', label: 'Run code', sub: `${modKeyLabel()} Enter`, icon: 'play', keywords: 'execute test examples', run, disabled: !signedIn || Boolean(session.codeError), disabledReason: signedIn ? session.codeError : 'Log in to run code' },
      { id: 'ws-submit', label: 'Submit solution', sub: `${modKeyLabel()} Shift Enter`, icon: 'send', keywords: 'grade hidden tests', run: submit, disabled: !signedIn || Boolean(session.lockReason), disabledReason: signedIn ? session.lockReason : 'Log in to submit' },
      { id: 'ws-reset', label: 'Reset code', sub: 'Back to the starter code', icon: 'reset', keywords: 'clear starter', run: reset, disabled: session.isStarter, disabledReason: 'Already the starter code' },
      { id: 'ws-focus', label: focus ? 'Show the problem pane' : 'Focus mode', sub: focus ? 'Leave focus mode' : 'Hide the problem pane', icon: 'minimize', keywords: 'zen hide problem', run: () => setFocus(!focus) },
      ...(withHints && hintCount
        ? [{ id: 'ws-hint', label: 'Reveal next hint', sub: `−${HINT_COST} pts`, icon: 'bulb', keywords: 'help hint', run: () => { setFocus(false); latest.current.setTab('hints'); if (nextHint !== undefined) revealHint(nextHint); }, disabled: !signedIn || nextHint === undefined, disabledReason: signedIn ? 'All hints revealed' : 'Log in to use hints' }]
        : []),
      ...(isSolo && nextId ? [{ id: 'ws-next', label: 'Next challenge', sub: 'Next unsolved in the list', icon: 'arrowRight', keywords: 'skip forward another', run: () => navigate(`/challenges/${nextId}`) }] : []),
    ],
    { context: challenge.title }
  );

  const examples = examplesState({ lastRun: session.lastRun, code: session.code });
  const pts = pointsFor(item ?? challenge);

  const soloLeft = (
    <>
      <Tooltip content="Back to Challenges">
        <Button variant="ghost" size="md" iconOnly icon="chevronLeft" aria-label="Back to Challenges" onClick={goBack} />
      </Tooltip>
      <Sep />
      <div className="ws-cap">
        <b>{challenge.title}</b>
        <span>
          {[getCategory(item ?? challenge), `${challenge.functionName || 'solve'}()`].filter(Boolean).join(' · ')}
        </span>
      </div>
      <DifficultyChip difficulty={getDifficulty(item ?? challenge)} />
      <span className="ws-sp" />
      {status === 'solved' ? (
        <Chip tone="ok" icon="check">
          Solved
        </Chip>
      ) : (
        <div className="ws-stat">
          <span>First solve</span>
          <b className="tabular">+{pts}</b>
        </div>
      )}
      {signedIn && (
        <>
          <Sep />
          <Tooltip content={skipReason || `Swap to a random other challenge. Uses 1 of ${powerUps} power-ups.`} wrap={Boolean(skipReason)}>
            <Button variant="secondary" size="md" icon="skip" onClick={skip} loading={skipping} disabled={Boolean(skipReason)}>
              Skip <span className="tabular ws-count">{powerUps}</span>
            </Button>
          </Tooltip>
        </>
      )}
    </>
  );

  const runControls = signedIn ? (
    <>
      <Tooltip content={session.codeError || `Run the examples (${modKeyLabel()}+Enter)`} wrap={Boolean(session.codeError)}>
        <Button variant="secondary" size="md" icon="play" onClick={run} loading={session.running} disabled={Boolean(session.codeError) || session.submitting}>
          Run
        </Button>
      </Tooltip>
      <Tooltip content={session.lockReason || 'Grade against every test, hidden ones included'} wrap={Boolean(session.lockReason)}>
        <Button
          variant="primary"
          size="md"
          icon="send"
          onClick={submit}
          loading={session.submitting}
          disabled={Boolean(session.lockReason) || session.running}
          aria-describedby={session.lockReason ? 'ws-lock-reason' : undefined}
        >
          Submit
        </Button>
      </Tooltip>
    </>
  ) : (
    <Button as={Link} to="/login" state={{ from: `${location.pathname}${location.search}` }} variant="primary" size="md" icon="user">
      Log in to run code
    </Button>
  );

  return (
    <WorkspaceLayout
      layoutId={layoutId ?? (isSolo ? 'solo' : 'battle')}
      controlsRef={layoutControls}
      focus={focus}
      onFocusChange={setFocus}
      strip={strip}
      toolbar={
        <>
          {toolbar ?? soloLeft}
          <Sep />
          <Tooltip content={focus ? 'Show the problem pane' : 'Hide the problem pane'}>
            <Button variant="ghost" size="md" icon="minimize" aria-pressed={focus} onClick={() => setFocus(!focus)}>
              Focus
            </Button>
          </Tooltip>
          <Sep />
          {runControls}
        </>
      }
      problem={
        <ProblemTabs
          challenge={challenge}
          item={item}
          status={status}
          tab={tab}
          onTabChange={setTab}
          signedIn={signedIn}
          hints={withHints ? { count: listLoading && !item ? null : hintCount, revealed, pending: hintPending, signedIn, onReveal: revealHint } : null}
          submissions={withSubmissions ? attempts : null}
          submissionsLoading={Boolean(userId) && stats.isPending}
        />
      }
      editor={
        <div className="ws-ed-wrap">
          <EditorPane
            functionName={challenge.functionName}
            code={session.code}
            onChange={session.setCode}
            onRun={run}
            onSubmit={submit}
            onReset={reset}
            resetDisabled={session.isStarter}
            error={session.codeError}
            examples={signedIn ? examples : null}
          />
          {editorOverlay}
        </div>
      }
      bottom={({ collapsed }) => {
        return (
          <BottomPanel
            tab={panel}
            onTabChange={(v) => {
              setPanel(/** @type {any} */ (v));
              layoutControls.current?.expand();
            }}
            challenge={challenge}
            hidden={hidden}
            result={session.result}
            log={session.log}
            running={session.running}
            submitting={session.submitting}
            lockReason={signedIn ? session.lockReason : ''}
            history={showHistory ? { attempts, loading: Boolean(userId) && stats.isPending, signedIn } : null}
            collapsed={collapsed}
            onToggleCollapsed={() => layoutControls.current?.toggleCollapsed()}
          />
        );
      }}
    />
  );
};

export default ChallengeWorkspace;
