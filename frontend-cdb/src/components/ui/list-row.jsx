import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/**
 * A 52 px list row: leading slot (status glyph, avatar), title + subtitle, trailing slot
 * (chips, numbers). Selected rows are violet with a 3 px bar. Renders a <button> by default;
 * pass `role="option"` inside a listbox (selection then goes on aria-selected), or `as` for a link.
 * Override the grid with `style={{ gridTemplateColumns: … }}` for column layouts.
 * @param {{ selected?: boolean, leading?: any, title: any, subtitle?: any, trailing?: any, as?: any, role?: string, className?: string, [key: string]: any }} props
 */
const ListRow = ({
  selected = false,
  leading = null,
  title,
  subtitle = null,
  trailing = null,
  as: Comp = 'button',
  role = undefined,
  className = '',
  ...props
}) => {
  const selection = role === 'option' || role === 'tab' ? { 'aria-selected': selected } : { 'data-selected': selected || undefined };
  return (
    <Comp
      {...(Comp === 'button' ? { type: 'button' } : {})}
      role={role}
      {...selection}
      {...props}
      className={cx('ui-row', className)}
    >
      <span className="ui-row-leading">{leading}</span>
      <span className="ui-row-text">
        <span className="ui-row-title">{title}</span>
        {subtitle && <span className="ui-row-sub">{subtitle}</span>}
      </span>
      {trailing && <span className="ui-row-trailing">{trailing}</span>}
    </Comp>
  );
};

export default ListRow;
