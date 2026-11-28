import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/**
 * Arena panel: surface, hairline border, 18 px radius and a 1 px inner highlight.
 * @param {{ as?: any, padded?: boolean, className?: string, children?: any, [key: string]: any }} props
 */
export const Panel = ({ as: Comp = 'section', padded = true, className = '', children = null, ...props }) => (
  <Comp {...props} className={cx('ui-panel', className)} data-padded={padded || undefined}>
    {children}
  </Comp>
);

/**
 * Panel heading row: an optional kicker, the title (Unbounded 17 px), a subtitle, and actions on the right.
 * @param {{ title: any, subtitle?: any, kicker?: any, actions?: any, level?: 'h1' | 'h2' | 'h3', id?: string, className?: string }} props
 */
export const PanelHeader = ({ title, subtitle = null, kicker = null, actions = null, level = 'h2', id = undefined, className = '' }) => {
  const Heading = level;
  return (
    <div className={cx('ui-panel-header', className)}>
      <div style={{ minWidth: 0 }}>
        {kicker && <span className="ui-kicker">{kicker}</span>}
        <Heading className="ui-panel-title" id={id}>
          {title}
        </Heading>
        {subtitle && <p className="ui-panel-sub">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
};

/** Motion versions of the elements a card can be, created once at module level. */
const MOTION = {
  div: motion.div,
  article: motion.article,
  li: motion.li,
  button: motion.button,
  a: motion.a,
  link: motion.create(Link),
};

/** The one card spring: quick, no overshoot you would notice (stiffness 400, damping 30). */
const CARD_SPRING = /** @type {const} */ ({ type: 'spring', stiffness: 400, damping: 30 });

/**
 * The pressable card every page uses (challenge, room, recommendation). On hover: a 2 px lift,
 * the border turns to the accent edge (lime, or violet with tone="live"), a soft shadow step and,
 * optionally, a 1 px border highlight that follows the pointer. On press: scale 0.985. Springs
 * animate transform only; the border and shadow cross-fade with opacity/colour. Under reduced
 * motion only the colour changes (MotionConfig reducedMotion="user" in AppShell).
 *
 * <InteractiveCard as="link" to={`/challenges?selected=${id}`} tone="accent">…</InteractiveCard>
 * <InteractiveCard onClick={join} tone="live" aria-label="Join Evening arrays scrim">…</InteractiveCard>
 *
 * @param {{ as?: 'div' | 'article' | 'li' | 'button' | 'a' | 'link', tone?: 'accent' | 'live' | 'neutral', highlight?: boolean, selected?: boolean, className?: string, children?: any, [key: string]: any }} props
 */
export const InteractiveCard = ({
  as = 'div',
  tone = 'accent',
  highlight = true,
  selected = false,
  className = '',
  children = null,
  onPointerMove = undefined,
  ...props
}) => {
  const Comp = MOTION[as] ?? MOTION.div;
  const isNativeButton = as === 'button';
  const clickable = Boolean(props.onClick) && as === 'div';

  const trackPointer = useCallback(
    (e) => {
      if (highlight) {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      onPointerMove?.(e);
    },
    [highlight, onPointerMove]
  );

  return (
    <Comp
      {...(isNativeButton ? { type: 'button' } : {})}
      {...(clickable ? { role: 'button', tabIndex: 0 } : {})}
      {...props}
      onKeyDown={
        clickable
          ? (e) => {
              props.onKeyDown?.(e);
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                props.onClick(e);
              }
            }
          : props.onKeyDown
      }
      className={cx('ui-card ui-icard', className)}
      data-tone={tone}
      data-selected={selected || undefined}
      data-highlight={highlight || undefined}
      onPointerMove={trackPointer}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      whileFocus={{ y: -2 }}
      transition={CARD_SPRING}
    >
      {children}
    </Comp>
  );
};

/**
 * A static card surface (no hover). For anything clickable use InteractiveCard; `interactive`
 * here is a shortcut that renders one (pass an `as` InteractiveCard accepts).
 * @param {{ as?: any, interactive?: boolean, className?: string, children?: any, [key: string]: any }} props
 */
export const Card = ({ as: Comp = 'div', interactive = false, className = '', children = null, ...props }) => {
  if (interactive) {
    return (
      <InteractiveCard as={Comp} className={className} {...props}>
        {children}
      </InteractiveCard>
    );
  }
  return (
    <Comp {...props} className={cx('ui-card', className)}>
      {children}
    </Comp>
  );
};
