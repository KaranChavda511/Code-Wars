import { useRef } from 'react';
import Icon from '../Shared/Icon.jsx';
import './primitives.css';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/** @typedef {{ value: string, label: any, icon?: string, count?: number | string, live?: boolean, disabled?: boolean, title?: string }} TabItem */

/** Arrow / Home / End move focus (and selection) between enabled items. */
const useRovingKeys = (items, value, onValueChange) => {
  const refs = useRef(new Map());
  const onKeyDown = (e) => {
    const enabled = items.filter((it) => !it.disabled);
    const i = enabled.findIndex((it) => it.value === value);
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(i + 1) % enabled.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = enabled[(i - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') next = enabled[0];
    else if (e.key === 'End') next = enabled[enabled.length - 1];
    if (!next) return;
    e.preventDefault();
    onValueChange(next.value);
    refs.current.get(next.value)?.focus();
  };
  const setRef = (v) => (el) => {
    if (el) refs.current.set(v, el);
    else refs.current.delete(v);
  };
  return { onKeyDown, setRef };
};

const Count = ({ count, live }) =>
  count === undefined || count === null ? null : (
    <span className="ui-count" data-live={live || undefined}>
      {count}
    </span>
  );

/**
 * Segmented control. `mode="tabs"` is a tablist (one selected, arrow keys, pair with
 * `idBase` + panels id `${idBase}-panel-${value}`); `mode="toggle"` is a group of pressed
 * buttons for filters. Sizes: sm 32 px, default 40 px, lg 44 px.
 * @param {{ items: TabItem[], value: string, onValueChange: (v: string) => void, mode?: 'tabs' | 'toggle', size?: 'sm' | 'default' | 'lg', ariaLabel: string, idBase?: string, className?: string }} props
 */
export const Segmented = ({ items, value, onValueChange, mode = 'toggle', size = 'default', ariaLabel, idBase = undefined, className = '' }) => {
  const { onKeyDown, setRef } = useRovingKeys(items, value, onValueChange);
  const isTabs = mode === 'tabs';
  return (
    <div
      className={cx('ui-seg', className)}
      data-size={size}
      role={isTabs ? 'tablist' : 'group'}
      aria-label={ariaLabel}
      onKeyDown={isTabs ? onKeyDown : undefined}
    >
      {items.map((it) => {
        const selected = it.value === value;
        return (
          <button
            key={it.value}
            ref={setRef(it.value)}
            type="button"
            className="ui-seg-item"
            disabled={it.disabled}
            title={it.title}
            {...(isTabs
              ? {
                  role: 'tab',
                  'aria-selected': selected,
                  tabIndex: selected ? 0 : -1,
                  id: idBase ? `${idBase}-tab-${it.value}` : undefined,
                  'aria-controls': idBase ? `${idBase}-panel-${it.value}` : undefined,
                }
              : { 'aria-pressed': selected })}
            onClick={() => onValueChange(it.value)}
          >
            {it.icon && <Icon name={it.icon} />}
            {it.label}
            <Count count={it.count} live={it.live} />
          </button>
        );
      })}
    </div>
  );
};

/**
 * Underline tabs for use inside panels. Same item shape and keyboard model as Segmented tabs.
 * @param {{ items: TabItem[], value: string, onValueChange: (v: string) => void, ariaLabel: string, idBase?: string, className?: string }} props
 */
export const Tabs = ({ items, value, onValueChange, ariaLabel, idBase = undefined, className = '' }) => {
  const { onKeyDown, setRef } = useRovingKeys(items, value, onValueChange);
  return (
    <div className={cx('ui-tabs', className)} role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {items.map((it) => {
        const selected = it.value === value;
        return (
          <button
            key={it.value}
            ref={setRef(it.value)}
            type="button"
            role="tab"
            className="ui-tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={it.disabled}
            id={idBase ? `${idBase}-tab-${it.value}` : undefined}
            aria-controls={idBase ? `${idBase}-panel-${it.value}` : undefined}
            onClick={() => onValueChange(it.value)}
          >
            {it.icon && <Icon name={it.icon} />}
            {it.label}
            <Count count={it.count} live={it.live} />
          </button>
        );
      })}
    </div>
  );
};
