import { lazy, Suspense, useEffect, useRef } from 'react';
import Icon from '../Shared/Icon.jsx';
import Button from '../ui/button.jsx';
import { Chip } from '../ui/badge.jsx';
import './Workspace.css';

const CodeEditor = lazy(() => import('../Challenges/CodeEditor.jsx'));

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

const Loading = () => (
  <div className="ws-ed-loading">
    <span className="btn-spinner" aria-hidden="true" />
    Loading editor
  </div>
);

/**
 * The editor pane: a header (file, language, the examples chip or an inline validation error,
 * Reset) over Monaco. Ctrl/⌘+Enter calls `onRun`, Ctrl/⌘+Shift+Enter `onSubmit` (latest callbacks).
 * @param {{
 *   functionName?: string, code: string, onChange: (code: string) => void, onRun?: () => void, onSubmit?: () => void,
 *   onReset?: () => void, resetDisabled?: boolean, error?: string,
 *   examples?: { tone: 'ok' | 'bad' | 'neutral', label: string, icon: string } | null, readOnly?: boolean, extra?: any,
 * }} props
 */
const EditorPane = ({ functionName = 'solve', code, onChange, onRun = undefined, onSubmit = undefined, onReset = undefined, resetDisabled = false, error = '', examples = null, readOnly = false, extra = null }) => {
  const runRef = useRef(onRun);
  const submitRef = useRef(onSubmit);
  useEffect(() => {
    runRef.current = onRun;
    submitRef.current = onSubmit;
  });

  const handleMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current?.());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => submitRef.current?.());
  };

  return (
    <section className="ws-pane ws-ed" aria-label="Code editor">
      <div className="ws-pane-h">
        <span className="ws-file">
          <Icon name="file" />
          {functionName || 'solve'}.js
        </span>
        <span className="ws-lang">JavaScript</span>
        <span className="ws-sp" />
        {error ? (
          <span className="ws-invalid" role="status" id="ws-code-error">
            <Icon name="alert" />
            {error}
          </span>
        ) : (
          examples && (
            <Chip tone={examples.tone === 'ok' ? 'ok' : examples.tone === 'bad' ? 'bad' : 'neutral'} icon={examples.icon} className="ws-ex">
              {examples.label}
            </Chip>
          )
        )}
        {extra}
        {onReset && (
          <Button variant="ghost" size="sm" icon="reset" onClick={onReset} disabled={resetDisabled || readOnly}>
            Reset
          </Button>
        )}
      </div>
      <div className="ws-ed-body">
        <Suspense fallback={<Loading />}>
          <CodeEditor
            height="100%"
            defaultLanguage="javascript"
            value={code}
            onChange={(value) => onChange(value ?? '')}
            onMount={handleMount}
            options={{ ...EDITOR_OPTIONS, readOnly, ariaLabel: `Code editor, ${functionName || 'solve'}.js` }}
            loading={<Loading />}
          />
        </Suspense>
      </div>
    </section>
  );
};

export default EditorPane;
