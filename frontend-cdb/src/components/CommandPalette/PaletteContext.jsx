import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PALETTE_OPEN_EVENT, isPaletteHotkey } from './paletteBus.js';

const PaletteContext = createContext(null);

/**
 * Owns the palette's open state, the global Ctrl/⌘+K hotkey and the actions pages register.
 * Mounted once in AppShell, with <CommandPalette /> inside it.
 */
export const PaletteProvider = ({ children }) => {
  // Open "at" a history entry: any navigation (a pick, Back, a link) closes it, so its scroll
  // lock can never outlive the page it was opened on.
  const { key } = useLocation();
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);
  const [openAt, setOpenAt] = useState(/** @type {string | null} */ (null));
  const open = openAt !== null && openAt === key;
  const setOpen = useCallback((next) => {
    setOpenAt((prev) => {
      const isOpen = prev !== null && prev === keyRef.current;
      const want = typeof next === 'function' ? next(isOpen) : next;
      return want ? keyRef.current : null;
    });
  }, []);
  const registrations = useRef(new Map());
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onKey = (e) => {
      if (!isPaletteHotkey(e)) return;
      e.preventDefault();
      setOpen((v) => !v);
    };
    const onOpen = () => setOpen(true);
    // Capture phase: runs before page handlers, so Ctrl+K works on every page.
    window.addEventListener('keydown', onKey, true);
    window.addEventListener(PALETTE_OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener(PALETTE_OPEN_EVENT, onOpen);
    };
  }, [setOpen]);

  const register = useCallback((id, getEntry) => {
    registrations.current.set(id, getEntry);
    setVersion((v) => v + 1);
    return () => {
      registrations.current.delete(id);
      setVersion((v) => v + 1);
    };
  }, []);

  const touch = useCallback(() => setVersion((v) => v + 1), []);

  /** The registered page actions (latest callbacks), plus the most recent page context label. */
  const getRegistered = useCallback(() => {
    const entries = [...registrations.current.values()].map((get) => get());
    const actions = entries.flatMap((e) =>
      e.actions.map((a) => ({
        ...a,
        id: `ctx:${a.id}`,
        kind: /** @type {const} */ ('action'),
        context: true,
        sub: a.sub ?? e.context,
      }))
    );
    const context = entries.map((e) => e.context).filter(Boolean).at(-1) ?? null;
    return { actions, context };
  }, []);

  const value = useMemo(
    () => ({ open, setOpen, openPalette: () => setOpen(true), register, touch, getRegistered, version }),
    [open, setOpen, register, touch, getRegistered, version]
  );

  return <PaletteContext.Provider value={value}>{children}</PaletteContext.Provider>;
};

/** `{ open, setOpen, openPalette }` for triggers such as the HUD search pill. */
export const usePalette = () => {
  const context = useContext(PaletteContext);
  if (!context) throw new Error('usePalette must be used within a PaletteProvider (AppShell mounts it)');
  return context;
};

/**
 * Adds page actions to the palette while the calling component is mounted. They are listed first
 * under Actions (also when the input is empty), with `context` as the chip in the input row.
 *
 * usePaletteActions([
 *   { id: 'run', label: 'Run code', sub: 'Ctrl Enter', icon: 'play', keywords: 'execute test', run: handleRun },
 *   { id: 'submit', label: 'Submit', icon: 'send', run: handleSubmit, disabled: isGrading, disabledReason: 'Grading the last run' },
 * ], { context: challenge.title });
 *
 * `run` always calls the latest callback; the list re-registers when ids, labels, subs or disabled change.
 * @param {{ id: string, label: string, sub?: string, icon?: string, keywords?: string, desc?: string, run: () => any, disabled?: boolean, disabledReason?: string }[]} actions
 * @param {{ context?: string }} [options]
 */
export const usePaletteActions = (actions, options = {}) => {
  const context = useContext(PaletteContext);
  const id = useId();
  const latest = useRef({ actions, context: options.context });
  useEffect(() => {
    latest.current = { actions, context: options.context };
  });
  const signature =
    actions.map((a) => [a.id, a.label, a.sub ?? '', a.icon ?? '', a.disabled ? 1 : 0, a.disabledReason ?? ''].join('|')).join(';') +
    `#${options.context ?? ''}`;
  const register = context?.register;
  const touch = context?.touch;

  useEffect(() => {
    if (!register) return undefined;
    return register(id, () => ({
      context: latest.current.context,
      actions: latest.current.actions.map((a) => ({
        ...a,
        run: () => latest.current.actions.find((x) => x.id === a.id)?.run?.(),
      })),
    }));
  }, [register, id]);

  // Labels or disabled flags changed: let an open palette re-read them.
  useEffect(() => {
    touch?.();
  }, [signature, touch]);
};
