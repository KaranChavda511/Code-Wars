import { formatArgs, formatValue } from '../../utils/challenge.js';
import Icon from '../Shared/Icon.jsx';
import { Chip } from '../ui/badge.jsx';
import './ChallengeBrowser.css';

const STATUS_LABEL = { solved: 'Solved', tried: 'Tried', new: 'Not started' };

/**
 * Your status as a 24 px glyph: lime check (solved), half-filled amber ring (tried), dashed ring (new).
 * @param {{ status: 'solved' | 'tried' | 'new' | null }} props
 */
export const StatusGlyph = ({ status }) => {
  if (!status) return <span className="cb-glyph" data-status="none" aria-hidden="true" />;
  return (
    <span className="cb-glyph" data-status={status} role="img" aria-label={STATUS_LABEL[status]} title={STATUS_LABEL[status]}>
      {status === 'solved' && <Icon name="check" />}
    </span>
  );
};

/** Your status as a chip (detail pane, problem tab). */
export const StatusChip = ({ status, wrong = 0 }) => {
  if (status === 'solved') return <Chip tone="ok" icon="check">Solved</Chip>;
  if (status === 'tried') return <Chip tone="warn">{wrong > 0 ? `Tried · ${wrong} wrong` : 'Tried'}</Chip>;
  if (status === 'new') return <Chip>Not started</Chip>;
  return null;
};

/**
 * Public test cases as calls: `twoSum([2,7], 9) → [0,1]`.
 * @param {{ functionName: string, tests: { input: any, output: any }[], layout?: 'call' | 'io' }} props
 */
export const SampleTests = ({ functionName, tests, layout = 'call' }) => {
  if (layout === 'io') {
    return tests.map((t, i) => (
      <div key={i} className="ws-example">
        <span className="ws-label">Example {i + 1}</span>
        <dl className="cb-samp">
          <div>
            <dt>Input</dt>
            <dd>{formatArgs(t.input)}</dd>
          </div>
          <div>
            <dt>Output</dt>
            <dd>{formatValue(t.output)}</dd>
          </div>
        </dl>
      </div>
    ));
  }
  return (
    <div className="cb-samp" data-layout="call">
      {tests.map((t, i) => (
        <div key={i}>
          <span className="cb-samp-fn">{functionName || 'solve'}</span>({formatArgs(t.input)}) <span className="cb-samp-ar">→</span> {formatValue(t.output)}
        </div>
      ))}
    </div>
  );
};
