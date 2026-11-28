import { modKeyLabel } from '../../utils/platform.js';
import './primitives.css';

/** One key cap. */
export const Kbd = ({ children }) => <kbd className="ui-kbd">{children}</kbd>;

/**
 * A key combination. 'mod' becomes Ctrl or ⌘ for the platform: <KeyCombo keys={['mod', 'K']} />.
 * @param {{ keys: string[], className?: string }} props
 */
export const KeyCombo = ({ keys, className = '' }) => (
  <span className={`ui-kbds ${className}`.trim()}>
    {keys.map((k, i) => (
      <Kbd key={`${k}-${i}`}>{k === 'mod' ? modKeyLabel() : k}</Kbd>
    ))}
  </span>
);
