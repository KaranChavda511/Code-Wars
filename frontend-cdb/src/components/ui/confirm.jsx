import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ConfirmDialog from './confirm-dialog.jsx';

const ConfirmContext = createContext(null);

/** @typedef {{ title: any, description?: any, confirmLabel?: string, cancelLabel?: string, tone?: 'danger' | 'default' | 'live', icon?: string }} ConfirmOptions */

/**
 * Renders the one confirm dialog the app uses. Mounted once in AppShell; call `useConfirm()`
 * anywhere below it. A second confirm while one is open cancels the first (resolves false).
 */
export const ConfirmProvider = ({ children }) => {
  const [request, setRequest] = useState(/** @type {(ConfirmOptions & { id: number }) | null} */ (null));
  const [open, setOpen] = useState(false);
  const resolverRef = useRef(/** @type {((ok: boolean) => void) | null} */ (null));
  const idRef = useRef(0);
  const { key } = useLocation();
  const [requestKey, setRequestKey] = useState(key);
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  // A navigation cancels an open confirm (it belonged to the page that was left).
  useEffect(() => {
    if (resolverRef.current && requestKey !== key) {
      const resolve = resolverRef.current;
      resolverRef.current = null;
      resolve(false);
    }
  }, [key, requestKey]);

  const settle = useCallback((ok) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOpen(false);
    resolve?.(ok);
  }, []);

  const confirm = useCallback(
    /** @param {ConfirmOptions} options @returns {Promise<boolean>} */
    (options) =>
      new Promise((resolve) => {
        resolverRef.current?.(false);
        resolverRef.current = resolve;
        idRef.current += 1;
        setRequest({ ...options, id: idRef.current });
        setRequestKey(keyRef.current);
        setOpen(true);
      }),
    []
  );

  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {request && (
        <ConfirmDialog
          key={request.id}
          open={open && requestKey === key}
          onOpenChange={(next) => {
            if (!next) settle(false);
          }}
          title={request.title}
          description={request.description}
          confirmLabel={request.confirmLabel ?? 'Confirm'}
          cancelLabel={request.cancelLabel ?? 'Cancel'}
          tone={request.tone ?? 'default'}
          icon={request.icon}
          onConfirm={() => settle(true)}
          onCancel={() => settle(false)}
        />
      )}
    </ConfirmContext.Provider>
  );
};

/**
 * `const confirm = useConfirm(); if (await confirm({ title, description, confirmLabel, tone: 'danger' })) …`
 * Resolves true on confirm, false on cancel / Esc / outside dismissal.
 * @returns {(options: ConfirmOptions) => Promise<boolean>}
 */
export const useConfirm = () => {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within a ConfirmProvider (AppShell mounts it)');
  return context.confirm;
};
