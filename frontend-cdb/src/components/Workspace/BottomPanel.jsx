import { useMemo } from 'react';
import { motion } from 'motion/react';
import useECharts from '../../hooks/useECharts.js';
import { formatArgs, formatValue } from '../../utils/challenge.js';
import { describeVerdict, summarizeAttempts } from '../../utils/workspace.js';
import { timeAgo } from '../../utils/time.js';
import Icon from '../Shared/Icon.jsx';
import NumberTicker from '../Shared/NumberTicker.jsx';
import Button from '../ui/button.jsx';
import { Chip, VerdictChip } from '../ui/badge.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState } from '../ui/states.jsx';
import { Segmented } from '../ui/tabs.jsx';
import Tooltip from '../ui/tooltip.jsx';
import './Workspace.css';

const show = (value) => {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return formatValue(value);
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};
const callOf = (fn, input) => `${fn || 'solve'}(${Array.isArray(input) ? input.map((a) => JSON.stringify(a)).join(', ') : formatArgs(input)})`;
const ms = (n) => (typeof n === 'number' ? `${n < 10 ? n.toFixed(1) : Math.round(n)} ms` : '');

/** The Accepted moment (or the failed verdict) at the top of the Tests tab after a submit. */
export const VerdictBanner = ({ result }) => {
  const verdict = describeVerdict(result);
  if (!verdict || result.source !== 'submit') return null;
  const ok = verdict.tone === 'success';
  const d = result.delta;
  return (
    <div className="ws-verdict" data-tone={ok ? 'ok' : 'bad'} role="status">
      <motion.span
        key={result.id}
        className="ws-v-badge"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
      >
        <span className="ws-v-ck">
          <Icon name={ok ? 'check' : 'x'} />
        </span>
        {ok ? 'Accepted' : 'Not accepted'}
      </motion.span>
      {ok && result.awarded > 0 ? (
        <>
          <span className="ws-v-pts tabular">
            +{result.awarded}
            <small>pts</small>
          </span>
          <div className="ws-v-dl">
            <span>
              Score {d ? d.score.from : '…'} → <b>{d ? <NumberTicker value={d.score.to} /> : '…'}</b>
            </span>
            {d?.rank && (
              <span>
                Rank #{d.rank.from} → <b>#{d.rank.to}</b>
                {d.rank.up > 0 && <Icon name="chevronUp" />}
              </span>
            )}
            {d?.tier && (
              <span data-changed={d.tier.changed || undefined}>
                {d.tier.changed ? (
                  <>
                    Tier {d.tier.from} → <b>{d.tier.to}</b>
                  </>
                ) : (
                  <>
                    Tier <b>{d.tier.to}</b>
                  </>
                )}
              </span>
            )}
          </div>
        </>
      ) : (
        <span className="ws-v-text">{verdict.text}</span>
      )}
    </div>
  );
};

const TestRow = ({ index, test, functionName, state }) => {
  const hidden = Boolean(test?.hidden);
  return (
    <li className="ws-test" data-state={state}>
      <span className="ws-t-ic">
        <Icon name={state === 'pass' ? 'check' : state === 'fail' ? 'x' : hidden ? 'lock' : 'play'} />
      </span>
      <div className="ws-t-io">
        <span className="ws-t-lbl">
          {hidden ? `Hidden test ${index + 1}` : `Test ${index + 1}`}
          {typeof test?.runtime === 'number' && state !== 'idle' && <span className="ws-m">{ms(test.runtime)}</span>}
        </span>
        {hidden ? (
          <span className="ws-t-hid">{state === 'idle' ? 'Runs on Submit' : 'Input hidden: pass or fail only'}</span>
        ) : (
          <>
            <code>{callOf(functionName, test.input)}</code>
            <span className="ws-t-exp">
              <span>Expected</span> <code>{show(test.expected ?? test.output)}</code>
            </span>
            {state === 'fail' && (
              <span className="ws-t-exp is-bad">
                <span>Got</span> <code>{test.error ? 'no value' : show(test.output)}</code>
              </span>
            )}
            {state === 'fail' && test.error && <pre className="ws-t-err">{test.error}</pre>}
          </>
        )}
      </div>
      <Chip size="sm" tone={state === 'pass' ? 'ok' : state === 'fail' ? 'bad' : 'neutral'}>
        {state === 'pass' ? 'Passed' : state === 'fail' ? 'Failed' : 'Not run'}
      </Chip>
    </li>
  );
};

const TestsView = ({ result, challenge, hidden }) => {
  const publicTests = challenge.testCases ?? [];
  let rows;
  if (result?.testResults?.length) {
    rows = result.testResults.map((t) => ({ test: t, state: t.passed ? 'pass' : 'fail' }));
    if (result.source === 'run') rows = rows.concat(Array.from({ length: hidden }, () => ({ test: { hidden: true }, state: 'idle' })));
  } else {
    rows = publicTests
      .map((t) => ({ test: { input: t.input, expected: t.output }, state: 'idle' }))
      .concat(Array.from({ length: hidden }, () => ({ test: { hidden: true }, state: 'idle' })));
  }
  const runError = result && !result.testResults?.length && result.error;
  return (
    <>
      <VerdictBanner result={result} />
      {runError && <pre className="ws-t-err ws-t-err-top">{String(result.error)}</pre>}
      {rows.length ? (
        <ol className="ws-tests">
          {rows.map((r, i) => (
            <TestRow key={i} index={i} test={r.test} state={r.state} functionName={challenge.functionName} />
          ))}
        </ol>
      ) : (
        <EmptyState compact icon="info" title="No tests to show" />
      )}
    </>
  );
};

const ConsoleView = ({ log, functionName }) => {
  if (!log.length) return <p className="ws-console ws-dim">Ctrl+Enter runs the examples. Output appears here.</p>;
  return (
    <div className="ws-console" aria-live="polite">
      {log.map((e) => (
        <div key={e.id} className="ws-c-entry">
          <div className="ws-dim">
            $ {e.source} {functionName}.js · {new Date(e.at).toLocaleTimeString()}
          </div>
          {(e.testResults ?? []).map((t, i) =>
            t.hidden ? (
              <div key={i}>
                <span className={t.passed ? 'ws-ok' : 'ws-bad'}>{t.passed ? 'PASS' : 'FAIL'}</span>  Hidden test {i + 1}
              </div>
            ) : (
              <div key={i}>
                <span className={t.passed ? 'ws-ok' : 'ws-bad'}>{t.passed ? 'PASS' : 'FAIL'}</span>  {callOf(functionName, t.input)} → {t.error ? 'error' : show(t.output)}
                {!t.passed && !t.error && <span className="ws-dim">  (expected {show(t.expected)})</span>}
                {t.error && <span className="ws-bad">  {t.error}</span>}
              </div>
            )
          )}
          {!e.testResults?.length && e.error && <div className="ws-bad">{String(e.error)}</div>}
          <div className={e.success ? 'ws-ok' : 'ws-dim'}>{describeVerdict(e)?.title}{e.totalTests ? ` · ${e.passedCount}/${e.totalTests}` : ''}</div>
        </div>
      ))}
    </div>
  );
};

/** Your attempts on this challenge as a runtime line, each point coloured by its verdict. */
export const AttemptHistoryChart = ({ attempts, title, markLatest = false }) => {
  const option = useMemo(
    () => (c) => {
      const last = attempts.length;
      const data = attempts.map((a) => ({
        value: [a.n, a.runtime ?? 0],
        at: a.at,
        accepted: a.accepted,
        passed: a.passed,
        total: a.total,
        itemStyle: { color: a.accepted ? c.accent : c.danger },
        symbolSize: markLatest && a.n === last ? 16 : 12,
      }));
      return {
        grid: { left: 46, right: 20, top: 28, bottom: 28 },
        tooltip: {
          trigger: 'item',
          formatter: (x) =>
            `<b>Attempt ${x.value[0]}</b> · ${timeAgo(x.data.at)}<br>${x.data.accepted ? 'Accepted' : 'Wrong answer'}${x.data.total ? ` · ${x.data.passed}/${x.data.total}` : ''} · ${x.value[1]} ms`,
        },
        xAxis: {
          type: 'value',
          min: 0.5,
          max: last + 0.5,
          interval: 1,
          axisLabel: { formatter: (v) => (Number.isInteger(v) && v >= 1 && v <= last ? `#${v}` : '') },
          splitLine: { show: false },
        },
        yAxis: { type: 'value', name: 'ms', min: 0, splitNumber: 3 },
        series: [
          {
            name: 'Runtime',
            type: 'line',
            data,
            symbolSize: 12,
            lineStyle: { color: c.borderStrong, width: 1.5, type: 'dashed' },
            label: {
              show: last <= 12,
              position: 'top',
              formatter: (x) => (markLatest && x.value[0] === last ? 'This run' : x.data.accepted ? 'Accepted' : 'Wrong'),
              color: c.muted,
              fontSize: 11,
            },

          },
        ],
      };
    },
    [attempts, markLatest]
  );
  const ref = useECharts(option);
  return <div ref={ref} className="ws-hist-chart" role="img" aria-label={`Your attempts on ${title}: runtime per attempt, coloured by verdict`} />;
};

const HistoryView = ({ history, title, markLatest }) => {
  if (!history.signedIn) return <EmptyState compact icon="lock" title="Log in to track your attempts" />;
  if (history.loading) return <Skeleton height="100%" radius={12} />;
  if (!history.attempts.length) return <EmptyState compact icon="history" title="No attempts yet" description="Your first submit shows here." />;
  const s = summarizeAttempts(history.attempts);
  const runtimes = history.attempts.map((a) => a.runtime).filter((r) => r !== null);
  return (
    <div className="ws-hist">
      <AttemptHistoryChart attempts={history.attempts} title={title} markLatest={markLatest} />
      <dl className="ws-hist-note">
        <div>
          <dt>Attempts</dt>
          <dd className="tabular">{s.total}</dd>
        </div>
        <div>
          <dt>Accepted</dt>
          <dd className="tabular">{s.accepted}</dd>
        </div>
        <div>
          <dt>First accept</dt>
          <dd className="tabular">{s.firstAccepted ? `#${s.firstAccepted}` : '–'}</dd>
        </div>
        <div>
          <dt>Best runtime</dt>
          <dd className="tabular">{runtimes.length ? ms(Math.min(...runtimes)) : '–'}</dd>
        </div>
      </dl>
    </div>
  );
};

/**
 * The results panel under the editor: Tests / Console / History, the run state or why Submit is
 * locked in its header, and a collapse toggle. Pass `history={null}` to leave History out.
 * @param {{
 *   tab: string, onTabChange: (tab: string) => void, challenge: any, hidden?: number,
 *   result?: any, log?: any[], running?: boolean, submitting?: boolean, lockReason?: string,
 *   history?: { attempts: any[], loading: boolean, signedIn: boolean } | null,
 *   collapsed?: boolean, onToggleCollapsed?: () => void,
 * }} props
 */
const BottomPanel = ({ tab, onTabChange, challenge, hidden = 0, result = null, log = [], running = false, submitting = false, lockReason = '', history = null, collapsed = false, onToggleCollapsed = undefined }) => {
  const items = [
    { value: 'tests', label: 'Tests', icon: 'check', count: result?.totalTests ? `${result.passedCount}/${result.totalTests}` : undefined },
    { value: 'console', label: 'Console', icon: 'terminal', count: log.length || undefined },
    ...(history ? [{ value: 'history', label: 'History', icon: 'history', count: history.signedIn && !history.loading ? history.attempts.length : undefined }] : []),
  ];
  const current = items.some((i) => i.value === tab) ? tab : 'tests';
  const verdict = describeVerdict(result);
  const markLatest = Boolean(result?.source === 'submit' && result.success);

  return (
    <section className="ws-pane ws-bot" aria-label="Results" data-collapsed={collapsed || undefined}>
      <div className="ws-pane-h ws-bot-h">
        <Segmented
          mode="tabs"
          ariaLabel="Results"
          idBase="ws-bot"
          value={current}
          onValueChange={onTabChange}
          items={items}
          className="ws-seg"
        />
        <div className="ws-bot-status">
          {running || submitting ? (
            <VerdictChip verdict="pending" label={submitting ? 'Grading all tests' : 'Running examples'} />
          ) : lockReason ? (
            <span className="ws-lock" id="ws-lock-reason">
              <Icon name="lock" />
              {lockReason}
            </span>
          ) : verdict ? (
            <span className="ws-last" data-tone={verdict.tone}>
              <Icon name={verdict.tone === 'success' ? 'checkCircle' : 'xCircle'} />
              {verdict.title}
              {result?.source === 'run' && result.success && hidden > 0 && <span className="ws-dim"> · Submit adds {hidden} hidden</span>}
            </span>
          ) : null}
        </div>
        {onToggleCollapsed && (
          <Tooltip content={collapsed ? 'Expand' : 'Collapse'}>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              icon={collapsed ? 'chevronUp' : 'chevronDown'}
              aria-label={collapsed ? 'Expand results' : 'Collapse results'}
              aria-expanded={!collapsed}
              onClick={onToggleCollapsed}
            />
          </Tooltip>
        )}
      </div>
      <div className="ws-bot-b" role="tabpanel" id={`ws-bot-panel-${current}`} aria-labelledby={`ws-bot-tab-${current}`} hidden={collapsed}>
        {current === 'tests' && <TestsView result={result} challenge={challenge} hidden={hidden} />}
        {current === 'console' && <ConsoleView log={log} functionName={challenge.functionName || 'solve'} />}
        {current === 'history' && history && <HistoryView history={history} title={challenge.title} markLatest={markLatest} />}
      </div>
    </section>
  );
};

export default BottomPanel;
