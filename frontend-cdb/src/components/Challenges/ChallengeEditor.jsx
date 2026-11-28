import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import API from '../../services/api.js';
import { notifyError } from '../../services/errors.js';
import { getStarterCode } from '../../utils/challenge.js';
import Icon from '../Shared/Icon.jsx';
import ConfirmDialog from '../ui/confirm-dialog.jsx';
import Tooltip from '../ui/tooltip.jsx';
import TestCaseViewer from './TestCaseViewer.jsx';
import './ChallengeEditor.css';

const CodeEditor = lazy(() => import('./CodeEditor.jsx'));

const EDITOR_OPTIONS = {
  minimap: { enabled: false },
  fontSize: 14,
  fontLigatures: false,
  lineHeight: 22,
  tabSize: 2,
  wordWrap: 'on',
  automaticLayout: true,
  scrollBeyondLastLine: false,
  padding: { top: 14, bottom: 14 },
  renderLineHighlight: 'line',
  smoothScrolling: true,
};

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

/** The verdict line for a run or submit result. */
const describeResult = (result) => {
  if (!result) return null;
  const { source, passedCount = 0, totalTests = 0, success } = result;
  if (source === 'submit') {
    if (success && result.awarded > 0) return { tone: 'success', title: 'Accepted', text: `+${result.awarded} points added to your score.` };
    if (success && result.alreadySolved)
      return { tone: 'success', title: 'Accepted', text: 'You already solved this one, so no new points this time.' };
    if (success) return { tone: 'success', title: 'Accepted', text: `All ${totalTests} tests passed.` };
    return {
      tone: 'danger',
      title: 'Not accepted',
      text: `${passedCount} of ${totalTests} tests passed${totalTests > 0 ? ', including hidden tests' : ''}. Fix the failing cases and try again.`,
    };
  }
  if (success) return { tone: 'success', title: 'All examples pass', text: 'Submit when you are ready.' };
  if (totalTests === 0 && result.error) return { tone: 'danger', title: 'Could not run', text: result.error };
  return { tone: 'danger', title: `${passedCount} of ${totalTests} examples pass`, text: 'Check the failing cases below.' };
};

/**
 * The editor half of a workspace: toolbar (Run / Submit), Monaco, and a console docked under it
 * with per-test results. Fills its parent's height.
 *
 * Solo play submits to /submissions/submit. A caller that grades elsewhere (multiplayer) passes
 * `onSubmit(code)`, which resolves to `{ success, passedCount, totalTests }` (or nothing), plus
 * `submitDisabled` / `submitDisabledReason` to lock submitting (already submitted, time up).
 */
const ChallengeEditor = ({ challenge, onSubmit = undefined, submitDisabled = false, submitDisabledReason = '' }) => {
  const isSolo = !onSubmit;
  const starter = getStarterCode(challenge);
  const [code, setCode] = useState(() => (isSolo && readDraft(challenge._id)) || starter);
  const [result, setResult] = useState(null);
  const [lastRunPassed, setLastRunPassed] = useState(false);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user, isLoading: isCheckingSession, updateUser } = useAuth();
  const { pathname } = useLocation();
  const runRef = useRef(() => {});

  // Keep a solo draft per challenge, so a refresh never loses work.
  useEffect(() => {
    if (!isSolo) return;
    const timer = setTimeout(() => writeDraft(challenge._id, code), 400);
    return () => clearTimeout(timer);
  }, [code, challenge._id, isSolo]);

  const handleRunCode = async () => {
    if (isExecuting) return;
    if (!user) {
      toast.error('Log in to run your code');
      return;
    }
    if (!code.trim()) {
      toast.error('Write some code first');
      return;
    }

    setIsExecuting(true);
    setConsoleOpen(true);
    try {
      const { data } = await API.post('/code/run', {
        challengeId: challenge._id,
        code,
      });
      setResult({ ...data, source: 'run', at: Date.now() });
      setLastRunPassed(Boolean(data.success));
    } catch (error) {
      notifyError(error, 'Could not run your code');
    } finally {
      setIsExecuting(false);
    }
  };
  // Monaco's Ctrl/Cmd+Enter command is registered once; it always calls the latest handler.
  useEffect(() => {
    runRef.current = handleRunCode;
  });

  const handleSubmitSolution = async () => {
    setIsSubmitting(true);
    setConsoleOpen(true);
    if (onSubmit) {
      try {
        const outcome = await onSubmit(code);
        if (outcome) setResult({ ...outcome, source: 'submit', testResults: [], at: Date.now() });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    try {
      const { data } = await API.post('/submissions/submit', {
        challengeId: challenge._id,
        code,
      });
      setResult({ ...data, source: 'submit', at: Date.now() });
      if (data.success && data.awarded > 0) {
        toast.success('Accepted', { description: `+${data.awarded} points added to your score.` });
        if (user) {
          updateUser({
            score: (user.score ?? 0) + data.awarded,
            solvedChallenges: [...(user.solvedChallenges ?? []), { challengeId: challenge._id }],
          });
        }
      }
    } catch (error) {
      notifyError(error, 'Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetEditor = () => {
    setCode(starter);
    setResult(null);
    setLastRunPassed(false);
  };

  const handleMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
  };

  // Why Submit is locked, shown beside it (and as its tooltip).
  const lockReason = !user
    ? '' // signed out: the toolbar shows a log-in button instead
    : submitDisabled
      ? submitDisabledReason || 'Submitting is closed'
      : !lastRunPassed
        ? 'Pass all examples with Run to unlock Submit'
        : '';
  const verdict = describeResult(result);
  const tests = result?.testResults ?? [];

  return (
    <section className="editor-pane" aria-label="Code editor">
      <div className="editor-toolbar">
        <div className="editor-toolbar-left">
          <span className="editor-lang">
            <Icon name="code" />
            JavaScript
          </span>
          <ConfirmDialog
            skip={code === starter}
            title="Reset the editor?"
            description="Your code goes back to the starting stub. Changes you made will be lost."
            confirmLabel="Reset code"
            onConfirm={resetEditor}
            trigger={
              <button type="button" className="editor-tool">
                <Icon name="reset" />
                Reset
              </button>
            }
          />
        </div>
        <div className="editor-toolbar-right">
          {lockReason && (
            <span className="editor-lock" id="submit-lock-reason">
              <Icon name="lock" />
              {lockReason}
            </span>
          )}
          {isCheckingSession ? null : user ? (
            <>
              <Tooltip content="Check your code against the examples (Ctrl+Enter)">
                <button type="button" onClick={handleRunCode} disabled={isExecuting} className="btn btn-sm editor-run">
                  {isExecuting ? <span className="spinner spinner-sm" aria-hidden="true" /> : <Icon name="play" />}
                  {isExecuting ? 'Running…' : 'Run'}
                  <kbd className="editor-kbd">Ctrl ↵</kbd>
                </button>
              </Tooltip>
              <Tooltip content={lockReason || 'Grade against every test, including hidden ones'} wrap={Boolean(lockReason)}>
                <button
                  type="button"
                  onClick={handleSubmitSolution}
                  disabled={isSubmitting || Boolean(lockReason)}
                  className="btn btn-sm btn-primary editor-submit"
                  aria-describedby={lockReason ? 'submit-lock-reason' : undefined}
                >
                  {isSubmitting ? <span className="spinner spinner-sm" aria-hidden="true" /> : <Icon name="send" />}
                  {isSubmitting ? 'Submitting…' : 'Submit'}
                </button>
              </Tooltip>
            </>
          ) : (
            <Link to="/login" state={{ from: pathname }} className="btn btn-sm btn-primary">
              Log in to run code
            </Link>
          )}
        </div>
      </div>

      <div className="editor-surface">
        <Suspense
          fallback={
            <div className="editor-loading">
              <span className="spinner" aria-hidden="true" />
              Loading editor…
            </div>
          }
        >
          <CodeEditor
            height="100%"
            defaultLanguage="javascript"
            value={code}
            onChange={(value) => setCode(value ?? '')}
            onMount={handleMount}
            options={EDITOR_OPTIONS}
            loading={
              <div className="editor-loading">
                <span className="spinner" aria-hidden="true" />
                Loading editor…
              </div>
            }
          />
        </Suspense>
      </div>

      <div className={`editor-console${consoleOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="console-bar"
          onClick={() => setConsoleOpen((open) => !open)}
          aria-expanded={consoleOpen}
          aria-controls="editor-console-body"
        >
          <span className="console-title">Test results</span>
          {isExecuting || isSubmitting ? (
            <span className="console-summary">
              <span className="spinner spinner-sm" aria-hidden="true" />
              {isSubmitting ? 'Grading against all tests…' : 'Running examples…'}
            </span>
          ) : verdict ? (
            <span className={`console-summary is-${verdict.tone}`}>
              <motion.span
                key={result?.at}
                className="console-mark"
                initial={verdict.tone === 'success' ? { scale: 0.5, opacity: 0 } : { opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 22 }}
              >
                <Icon name={verdict.tone === 'success' ? 'checkCircle' : 'xCircle'} />
              </motion.span>
              {verdict.title}
              {result?.totalTests > 0 && (
                <span className="console-count">
                  {result.passedCount}/{result.totalTests}
                </span>
              )}
            </span>
          ) : (
            <span className="console-summary">Run your code to see results</span>
          )}
          <span className="console-chevron" aria-hidden="true">
            <Icon name={consoleOpen ? 'chevronDown' : 'chevronUp'} />
          </span>
        </button>

        {consoleOpen && (
          <div className="console-body" id="editor-console-body" aria-live="polite">
            {/* The bar already names a run's verdict; the body adds the submit outcome or an error. */}
            {verdict && (result?.source === 'submit' || tests.length === 0) && (
              <div className={`console-verdict is-${verdict.tone}`}>
                <strong>{verdict.title}.</strong> {verdict.text}
              </div>
            )}
            {tests.length > 0 ? (
              <TestCaseViewer results={tests} functionName={challenge.functionName} />
            ) : (
              !verdict && (
                <p className="console-empty">
                  {user
                    ? 'Run checks your code against the examples on the left. Submit grades it against every test, including hidden ones.'
                    : 'Log in to run your code against the tests.'}
                </p>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default ChallengeEditor;
