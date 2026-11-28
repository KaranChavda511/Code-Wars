import './primitives.css';

/**
 * Placeholder block while data loads (pulses; still under reduced motion).
 * @param {{ width?: number | string, height?: number | string, radius?: number | string, className?: string, style?: any }} props
 */
const Skeleton = ({ width = '100%', height = 12, radius = undefined, className = '', style = undefined }) => (
  <span
    aria-hidden="true"
    className={`ui-skeleton ${className}`.trim()}
    style={{ width, height, ...(radius !== undefined && { borderRadius: radius }), ...style }}
  />
);

export default Skeleton;
