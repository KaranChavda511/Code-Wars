import Icon from '../Shared/Icon.jsx';
import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/**
 * Small label. Tones: neutral (category), ok (success tint), ok-solid, bad, live, warn, easy.
 * @param {{ tone?: 'neutral' | 'ok' | 'ok-solid' | 'bad' | 'live' | 'warn' | 'easy', icon?: string, size?: 'sm' | 'default', className?: string, children?: any, [key: string]: any }} props
 */
export const Chip = ({ tone = 'neutral', icon = undefined, size = 'default', className = '', children = null, ...props }) => (
  <span {...props} className={cx('ui-chip', size === 'sm' && 'ui-chip-sm', className)} data-tone={tone}>
    {icon && <Icon name={icon} />}
    {children}
  </span>
);

/** Three pips: one for Easy, two for Medium, three for Hard. */
export const DifficultyPips = ({ difficulty }) => (
  <span className="ui-pips" data-difficulty={difficulty} aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
);

/**
 * Difficulty chip: colour plus pips, so it survives greyscale.
 * @param {{ difficulty: 'Easy' | 'Medium' | 'Hard' | string, size?: 'sm' | 'default', className?: string }} props
 */
export const DifficultyChip = ({ difficulty, size = 'default', className = '' }) => (
  <span className={cx('ui-chip ui-chip-difficulty', size === 'sm' && 'ui-chip-sm', className)} data-difficulty={difficulty}>
    <DifficultyPips difficulty={difficulty} />
    {difficulty}
  </span>
);

const VERDICTS = {
  accepted: { icon: 'check', label: 'Accepted' },
  failed: { icon: 'x', label: 'Wrong answer' },
  pending: { icon: null, label: 'Running' },
};

/** Maps API verdict strings ('Accepted', 'Wrong answer', 'solved', …) to accepted / failed / pending. */
export const verdictKind = (verdict) => {
  const v = String(verdict ?? '').toLowerCase();
  if (v === 'accepted' || v === 'solved' || v === 'passed') return 'accepted';
  if (v === 'pending' || v === 'running' || v === 'grading') return 'pending';
  return 'failed';
};

/**
 * Verdict pill: Accepted (solid lime), Wrong answer (red tint), pending (animated dots).
 * @param {{ verdict: string, label?: string, className?: string }} props
 */
export const VerdictChip = ({ verdict, label = undefined, className = '' }) => {
  const kind = verdictKind(verdict);
  const meta = VERDICTS[kind];
  return (
    <span className={cx('ui-verdict', className)} data-verdict={kind}>
      {kind === 'pending' ? (
        <span className="ui-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      ) : (
        <Icon name={meta.icon} />
      )}
      {label ?? (kind === 'failed' && verdict ? verdict : meta.label)}
    </span>
  );
};

const HEX = 'M12 2.2 20.6 7.1v9.8L12 21.8 3.4 16.9V7.1Z';

/**
 * Tier emblem: a hexagon with one chevron per level (dashed outline at level 0, filled at 4).
 * @param {{ level?: number, size?: number, className?: string }} props
 */
export const TierEmblem = ({ level = 0, size = 22, className = undefined }) => {
  const ys = level <= 0 ? [] : level === 1 ? [13.6] : level === 2 ? [11.6, 15.6] : [9.8, 13.3, 16.8];
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={HEX}
        strokeDasharray={level <= 0 ? '2.4 2.4' : undefined}
        fill={level >= 4 ? 'currentColor' : undefined}
        fillOpacity={level >= 4 ? 0.2 : undefined}
      />
      {ys.map((y) => (
        <path key={y} d={`M8.4 ${y} 12 ${(y - 2.5).toFixed(1)} 15.6 ${y}`} />
      ))}
    </svg>
  );
};

/**
 * Tier badge. `variant="badge"` is the HUD block (emblem + #rank), "chip" a small tinted label,
 * "plain" emblem + tier name as text.
 * @param {{ tier?: { name?: string, level?: number } | null, rank?: number | null, variant?: 'badge' | 'chip' | 'plain', className?: string, [key: string]: any }} props
 */
export const TierBadge = ({ tier = null, rank = null, variant = 'plain', className = '', ...props }) => {
  const level = tier?.level ?? 0;
  const text = variant === 'badge' && Number.isFinite(rank) ? `#${rank}` : tier?.name ?? 'Unranked';
  return (
    <span {...props} className={cx('ui-tier', className)} data-variant={variant}>
      <TierEmblem level={level} size={variant === 'badge' ? 22 : variant === 'chip' ? 16 : 20} />
      {text}
    </span>
  );
};
