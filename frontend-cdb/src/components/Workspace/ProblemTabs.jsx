import useScrollMemory from '../../hooks/useScrollMemory.js';
import { getCategory, getDifficulty, parseDescription } from '../../utils/challenge.js';
import { HINT_COST } from '../../utils/challengeBrowser.js';
import { timeAgo } from '../../utils/time.js';
import Icon from '../Shared/Icon.jsx';
import { SampleTests, StatusChip } from '../Challenges/ChallengeBits.jsx';
import Button from '../ui/button.jsx';
import { Chip, DifficultyChip } from '../ui/badge.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState } from '../ui/states.jsx';
import { Segmented } from '../ui/tabs.jsx';
import Tooltip from '../ui/tooltip.jsx';
import './Workspace.css';

/** The description with its paragraphs, examples and constraints kept apart. */
const Description = ({ text }) => {
  const blocks = parseDescription(text);
  if (blocks.length === 0) return <p className="ws-muted">No description.</p>;
  return blocks.map((block, index) => {
    if (block.type === 'example') {
      return (
        <div key={index} className="ws-example">
          {block.title && <span className="ws-label">{block.title}</span>}
          <dl className="cb-samp">
            {block.lines.map((line, i) => (
              <div key={i}>
                <dt>{line.label}</dt>
                <dd>{line.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      );
    }
    if (block.type === 'list') {
      return (
        <div key={index} className="ws-example">
          {block.title && <span className="ws-label">{block.title}</span>}
          <ul className="cb-samp ws-list">
            {block.items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      );
    }
    return (
      <p key={index} className="ws-text">
        {block.text}
      </p>
    );
  });
};

/**
 * @typedef {{ count: number | null, revealed: Record<string, string>, pending: number | null, signedIn: boolean, onReveal: (index: number) => void }} HintsModel
 * @typedef {{ n: number, at: string, accepted: boolean, runtime: number | null, passed: number | null, total: number | null }} Attempt
 */

const HintsView = ({ hints }) => {
  if (hints.count === null) return <Skeleton height={56} radius={12} />;
  if (!hints.count) return <EmptyState compact icon="bulb" title="No hints for this one" />;
  return (
    <>
      <p className="ws-muted">Each hint costs {HINT_COST} pts, charged once.</p>
      {Array.from({ length: hints.count }, (_, i) => {
        const text = hints.revealed[i];
        const open = typeof text === 'string';
        return (
          <div key={i} className="ws-hint" data-open={open || undefined}>
            <div className="ws-hint-h">
              <Icon name="bulb" />
              <b>Hint {i + 1}</b>
              {open ? (
                <Chip tone="warn" size="sm" className="ws-end">
                  Paid
                </Chip>
              ) : (
                <Tooltip content={hints.signedIn ? '' : 'Log in to use hints'} wrap={!hints.signedIn}>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="eye"
                    className="ws-end"
                    loading={hints.pending === i}
                    disabled={!hints.signedIn || (hints.pending !== null && hints.pending !== i)}
                    onClick={() => hints.onReveal(i)}
                  >
                    Reveal · −{HINT_COST} pts
                  </Button>
                </Tooltip>
              )}
            </div>
            {open && <p className="ws-hint-text">{text}</p>}
          </div>
        );
      })}
    </>
  );
};

const SubmissionsView = ({ submissions, loading, signedIn }) => {
  if (!signedIn) return <EmptyState compact icon="lock" title="Log in to see your submissions" />;
  if (loading) return <Skeleton height={44} radius={12} />;
  if (!submissions.length) return <EmptyState compact icon="history" title="No submissions yet" />;
  return (
    <ul className="ws-subs">
      {submissions
        .slice()
        .reverse()
        .map((a) => (
          <li key={a.n} className="ws-sub">
            <span className={a.accepted ? 'is-ok' : 'is-bad'}>
              <Icon name={a.accepted ? 'check' : 'x'} />
            </span>
            <span>{a.accepted ? 'Accepted' : 'Wrong answer'}</span>
            <span className="ws-m">{a.total ? `${a.passed}/${a.total}` : ''}</span>
            <span className="ws-m">{timeAgo(a.at)}</span>
            <span className="ws-m">{a.runtime !== null ? `${a.runtime} ms` : ''}</span>
          </li>
        ))}
    </ul>
  );
};

/**
 * The problem pane: Description / Hints / Submissions tabs over one scrolling body (its scroll is
 * remembered per tab and history entry). Pass `hints={null}` or `submissions={null}` to leave a
 * tab out (a battle hides both).
 * @param {{
 *   challenge: any, item?: any, status?: 'solved' | 'tried' | 'new' | null, tab: string, onTabChange: (tab: string) => void,
 *   hints?: HintsModel | null, submissions?: Attempt[] | null, submissionsLoading?: boolean, signedIn?: boolean, top?: any,
 * }} props
 */
const ProblemTabs = ({ challenge, item = null, status = null, tab, onTabChange, hints = null, submissions = null, submissionsLoading = false, signedIn = false, top = null }) => {
  const meta = { ...challenge, ...(item ?? {}) };
  const items = [
    { value: 'description', label: 'Description', icon: 'book' },
    ...(hints ? [{ value: 'hints', label: 'Hints', icon: 'bulb', count: hints.count ?? undefined }] : []),
    ...(submissions ? [{ value: 'submissions', label: 'Submissions', icon: 'history', count: signedIn ? submissions.length : undefined }] : []),
  ];
  const current = items.some((i) => i.value === tab) ? tab : 'description';
  const scrollRef = useScrollMemory(`ws-problem-${current}`);
  const samples = challenge.testCases ?? [];

  return (
    <section className="ws-pane ws-prob" aria-label="Problem">
      <div className="ws-pane-h">
        <Segmented mode="tabs" ariaLabel="Problem" idBase="ws-prob" value={current} onValueChange={onTabChange} items={items} className="ws-seg" />
      </div>
      <div
        key={current}
        ref={scrollRef}
        className="ws-scroll"
        role="tabpanel"
        id={`ws-prob-panel-${current}`}
        aria-labelledby={`ws-prob-tab-${current}`}
        tabIndex={0}
      >
        {current === 'description' && (
          <>
            {top}
            <div className="ws-chips">
              <DifficultyChip difficulty={getDifficulty(meta)} />
              {getCategory(meta) && <Chip>{getCategory(meta)}</Chip>}
              <StatusChip status={status} />
              {typeof meta.timeLimit === 'number' && (
                <Chip icon="clock">{meta.timeLimit} s per test</Chip>
              )}
            </div>
            <h1 className="ws-title">{challenge.title}</h1>
            <Description text={challenge.description} />
            <span className="ws-label">
              <Icon name="eye" />
              Sample tests · {samples.length}
              {meta.hidden > 0 && ` + ${meta.hidden} hidden`}
            </span>
            {samples.length ? <SampleTests functionName={challenge.functionName} tests={samples} /> : <p className="ws-muted">No public examples.</p>}
            {item && (
              <div className="ws-foot tabular">
                <span>Solved by {item.solvedBy ?? 0}</span>
                <span>{item.attempts ?? 0} attempts</span>
                <span>{item.acceptance ?? 0}% acceptance</span>
              </div>
            )}
          </>
        )}
        {current === 'hints' && hints && <HintsView hints={hints} />}
        {current === 'submissions' && submissions && <SubmissionsView submissions={submissions} loading={submissionsLoading} signedIn={signedIn} />}
      </div>
    </section>
  );
};

export default ProblemTabs;
