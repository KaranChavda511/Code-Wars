import Icon from '../Shared/Icon.jsx';
import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  live: 'btn-live',
  tonal: 'btn-tonal',
};
const SIZES = { sm: 'btn-sm', md: 'btn-md', default: '', lg: 'btn-lg' };

/**
 * Arena button. Primary is lime with a lip that collapses on press; live is violet (battles,
 * "you"); tonal is the quiet violet; danger is the solid red for destructive confirms.
 * Sizes: sm 36 px, md 40 px, default 44 px, lg 52 px. `as` renders another element (e.g. a
 * router <Link>) with the same look. While `loading`, a spinner replaces the icon and the
 * button reports aria-busy and ignores clicks.
 *
 * @param {{
 *   variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'live' | 'tonal',
 *   size?: 'sm' | 'md' | 'default' | 'lg',
 *   icon?: string,
 *   iconRight?: string,
 *   loading?: boolean,
 *   block?: boolean,
 *   iconOnly?: boolean,
 *   as?: any,
 *   className?: string,
 *   children?: any,
 *   [key: string]: any,
 * }} props
 */
const Button = ({
  variant = 'secondary',
  size = 'default',
  icon = undefined,
  iconRight = undefined,
  loading = false,
  block = false,
  iconOnly = false,
  as: Comp = 'button',
  className = '',
  children = null,
  onClick = undefined,
  ...props
}) => {
  const isButton = Comp === 'button';
  return (
    <Comp
      {...(isButton ? { type: props.type ?? 'button' } : {})}
      {...props}
      className={cx('btn', VARIANTS[variant], SIZES[size], iconOnly && 'btn-icon', block && 'btn-block', className)}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
    >
      {loading ? <span className="btn-spinner" aria-hidden="true" /> : icon && <Icon name={icon} />}
      {children}
      {iconRight && !loading && <Icon name={iconRight} />}
    </Comp>
  );
};

export default Button;
