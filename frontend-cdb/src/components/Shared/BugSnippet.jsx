import './BugSnippet.css';

/**
 * A static sample of what a challenge looks like: a buggy function and the failing test it
 * produces. Shown to signed-out visitors instead of a feature list.
 */
const BugSnippet = () => (
  <figure className="bug-snippet" aria-label="Example challenge: a findMax function that fails a test">
    <div className="bug-snippet-bar">
      <span className="bug-snippet-file">findMax.js</span>
      <span className="bug-snippet-tag">1 of 2 tests failing</span>
    </div>
    <pre className="bug-snippet-code">
      <code>
        <span className="tok-kw">function</span> <span className="tok-fn">findMax</span>(arr) {'{'}
        {'\n'}
        <span className="bug-line">
          {'  '}
          <span className="tok-kw">let</span> max = <span className="tok-num">0</span>;
        </span>
        {'\n  '}
        <span className="tok-kw">for</span> (<span className="tok-kw">const</span> n <span className="tok-kw">of</span> arr){' '}
        <span className="tok-kw">if</span> (n {'>'} max) max = n;
        {'\n  '}
        <span className="tok-kw">return</span> max;
        {'\n}'}
      </code>
    </pre>
    <div className="bug-snippet-tests">
      <div className="bug-test is-pass">
        <span className="bug-test-mark">PASS</span>
        <code>findMax([3, 9, 4])</code>
        <span className="bug-test-value">9</span>
      </div>
      <div className="bug-test is-fail">
        <span className="bug-test-mark">FAIL</span>
        <code>findMax([-3, -7, -1])</code>
        <span className="bug-test-value">
          expected -1, got <strong>0</strong>
        </span>
      </div>
    </div>
  </figure>
);

export default BugSnippet;
