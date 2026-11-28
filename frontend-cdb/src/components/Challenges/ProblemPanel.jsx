import { formatCall, formatValue, getCategory, parseDescription } from '../../utils/challenge.js';
import DifficultyBadge from '../Shared/DifficultyBadge.jsx';
import Icon from '../Shared/Icon.jsx';

/** The description with its paragraphs, examples and constraints kept apart. */
const Description = ({ text }) => {
  const blocks = parseDescription(text);
  if (blocks.length === 0) return <p className="problem-text problem-muted">No description provided.</p>;
  return (
    <div className="problem-description">
      {blocks.map((block, index) => {
        if (block.type === 'example') {
          return (
            <div key={index} className="desc-example">
              {block.title && <p className="desc-example-title">{block.title}</p>}
              {block.lines.length > 0 && (
                <dl className="desc-io">
                  {block.lines.map((line, i) => (
                    <div key={i}>
                      <dt>{line.label}</dt>
                      <dd>{line.label === 'Explanation' ? line.value : <code>{line.value}</code>}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          );
        }
        if (block.type === 'list') {
          return (
            <div key={index} className="desc-list">
              {block.title && <p className="desc-example-title">{block.title}</p>}
              <ul>
                {block.items.map((item, i) => (
                  <li key={i}>
                    <code>{item}</code>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        return (
          <p key={index} className="problem-text">
            {block.text}
          </p>
        );
      })}
    </div>
  );
};

/**
 * The problem statement half of a workspace: title, badges, description, signature and the
 * public test cases. `top` renders above the title (back link, round info), `extraBadges` beside
 * the difficulty.
 */
const ProblemPanel = ({ challenge, top = null, extraBadges = null }) => {
  const testCases = challenge.testCases ?? [];

  return (
    <section className="problem-panel" aria-labelledby="problem-title">
      {top && <div className="problem-top">{top}</div>}
      <h1 id="problem-title" className="problem-title">
        {challenge.title}
      </h1>
      <div className="problem-badges">
        <DifficultyBadge challenge={challenge} />
        {getCategory(challenge) && <span className="badge badge-outline">{getCategory(challenge)}</span>}
        {typeof challenge.timeLimit === 'number' && (
          <span className="badge">
            <Icon name="clock" />
            {challenge.timeLimit}s per test
          </span>
        )}
        {extraBadges}
      </div>

      <div className="problem-section">
        <h2 className="problem-heading">Description</h2>
        <Description text={challenge.description} />
      </div>

      {challenge.functionName && (
        <div className="problem-section">
          <h2 className="problem-heading">Your function</h2>
          <p className="problem-text">
            Write <code className="code-inline">{challenge.functionName}</code> in JavaScript and{' '}
            <strong>return</strong> the answer. Each test calls it with the arguments listed under Sample tests.
          </p>
        </div>
      )}

      <div className="problem-section">
        <h2 className="problem-heading">
          Sample tests <span className="problem-count">{testCases.length}</span>
        </h2>
        {testCases.length === 0 ? (
          <p className="problem-text problem-muted">No sample tests for this challenge. Submit grades it against the hidden ones.</p>
        ) : (
          <ol className="example-list">
            {testCases.map((test, index) => (
              <li key={test._id ?? index} className="example">
                <span className="example-label">Test {index + 1}</span>
                <dl className="example-io">
                  <div>
                    <dt>Call</dt>
                    <dd>
                      <code>{formatCall(challenge.functionName, test.input)}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Returns</dt>
                    <dd>
                      <code>{formatValue(test.output)}</code>
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
};

export default ProblemPanel;
