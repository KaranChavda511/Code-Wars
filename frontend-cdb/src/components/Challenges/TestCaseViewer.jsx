import { formatArgs } from '../../utils/challenge.js';
import Icon from '../Shared/Icon.jsx';
import './TestCaseViewer.css';

// The server sends parsed values (numbers, strings, arrays), so show them as JS literals.
const show = (value) => (value === undefined ? 'undefined' : JSON.stringify(value) ?? String(value));

/**
 * Per-test results from /code/run or /submissions/submit. Hidden tests (submit only) report
 * pass/fail without their data. Failed tests list input, expected and actual; passed ones stay
 * on one line.
 */
const TestCaseViewer = ({ results, functionName = '' }) => {
  if (!results || results.length === 0) return null;

  return (
    <ol className="test-list">
      {results.map((test, index) => {
        const passed = Boolean(test.passed);
        const args = Array.isArray(test.input) ? test.input.map((a) => JSON.stringify(a)).join(', ') : formatArgs(test.input);
        return (
          <li key={index} className={`test-row ${passed ? 'is-pass' : 'is-fail'}`}>
            <div className="test-head">
              <span className="test-icon">
                <Icon name={passed ? 'checkCircle' : 'xCircle'} />
              </span>
              <span className="test-name">
                {test.hidden ? `Hidden test ${index + 1}` : `Test ${index + 1}`}
              </span>
              {!test.hidden && test.input !== undefined && (
                <code className="test-call">
                  {functionName || 'solve'}({args})
                </code>
              )}
              {test.hidden && <span className="test-hidden-note">Input hidden</span>}
              <span className="test-status">{passed ? 'Passed' : 'Failed'}</span>
              {typeof test.runtime === 'number' && <span className="test-runtime">{test.runtime.toFixed(1)} ms</span>}
            </div>

            {!passed && !test.hidden && (
              <dl className="test-details">
                <div>
                  <dt>Expected</dt>
                  <dd>
                    <code>{show(test.expected)}</code>
                  </dd>
                </div>
                <div>
                  <dt>Your output</dt>
                  <dd>
                    <code className={test.error ? 'is-muted' : 'is-wrong'}>
                      {test.error ? 'No value returned' : show(test.output)}
                    </code>
                  </dd>
                </div>
                {test.error && (
                  <div className="test-error">
                    <dt>Error</dt>
                    <dd>
                      <pre>{test.error}</pre>
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default TestCaseViewer;
