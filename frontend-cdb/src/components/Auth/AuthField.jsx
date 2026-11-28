import { useState } from 'react';
import { EyeOff } from 'lucide-react';
import Icon, { STROKE_WIDTH } from '../Shared/Icon.jsx';
import './AuthField.css';

/**
 * A labelled input with its inline error (announced, linked by aria-describedby). `revealable`
 * adds a show/hide toggle for passwords.
 * @param {{ id: string, label: string, error?: string, hint?: string, revealable?: boolean, ref?: any, type?: string, [key: string]: any }} props
 */
const AuthField = ({ id, label, error = undefined, hint = undefined, revealable = false, ref = undefined, type = 'text', ...input }) => {
  const [shown, setShown] = useState(false);
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="field auth-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-input" data-revealable={revealable || undefined}>
        <input
          ref={ref}
          id={id}
          className="input"
          type={revealable && shown ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        {revealable && (
          <button
            type="button"
            className="auth-reveal"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={shown}
            aria-controls={id}
          >
            {shown ? <EyeOff strokeWidth={STROKE_WIDTH} aria-hidden="true" focusable="false" /> : <Icon name="eye" />}
          </button>
        )}
      </div>
      {error ? (
        <span id={`${id}-error`} className="field-error" role="alert">
          <Icon name="alert" />
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${id}-hint`} className="field-help">
            {hint}
          </span>
        )
      )}
    </div>
  );
};

export default AuthField;
