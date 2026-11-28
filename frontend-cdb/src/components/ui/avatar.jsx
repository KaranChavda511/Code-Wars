import { initialsOf } from '../../utils/initials.js';
import './primitives.css';

/**
 * Rounded-square initials avatar. `me` paints it violet (you).
 * @param {{ name: string, size?: number, me?: boolean, className?: string, title?: string }} props
 */
const Avatar = ({ name, size = 36, me = false, className = '', title = undefined }) => (
  <span
    className={`ui-avatar ${className}`.trim()}
    data-me={me || undefined}
    style={/** @type {any} */ ({ '--size': `${size}px` })}
    title={title}
    aria-hidden={title ? undefined : true}
  >
    {initialsOf(name)}
  </span>
);

export default Avatar;
