import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/**
 * A number with its label: Unbounded numerals, small caps label underneath.
 * `unit` renders small after the value ("145 pts").
 * @param {{ value: any, label: any, unit?: any, size?: 'sm' | 'default' | 'lg', align?: 'start' | 'end', className?: string, [key: string]: any }} props
 */
const Stat = ({ value, label, unit = null, size = 'default', align = 'start', className = '', ...props }) => (
  <div {...props} className={cx('ui-stat', className)} data-size={size} data-align={align}>
    <b className="ui-stat-value">
      {value}
      {unit && <small>{unit}</small>}
    </b>
    <span className="ui-stat-label">{label}</span>
  </div>
);

export default Stat;
