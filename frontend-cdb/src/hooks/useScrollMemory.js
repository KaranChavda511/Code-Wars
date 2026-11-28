import { useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { readScroll, scrollStorageKey, writeScroll } from '../utils/scrollMemory.js';

const storage = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

/**
 * Remembers an inner scroll container's position for this history entry (window scroll is handled
 * by <ScrollRestoration>). Back/forward restores it; a new visit (PUSH) starts at the top, and it
 * never leaks to another page. Attach the returned ref to the scrolling element:
 *
 * const listRef = useScrollMemory('challenge-list');
 * <div ref={listRef} className="cb-list">…</div>
 *
 * Content that arrives later (a query resolving) is handled: the position is re-applied once the
 * element is tall enough, until the user scrolls. Pass `ready` (e.g. !isPending) to wait for data.
 * @param {string} key unique per container on the page
 * @param {{ ready?: boolean }} [options]
 * @returns {(el: HTMLElement | null) => void}
 */
const useScrollMemory = (key, { ready = true } = {}) => {
  const { key: locationKey } = useLocation();
  const elRef = useRef(/** @type {HTMLElement | null} */ (null));
  const storageKey = scrollStorageKey(locationKey, key);
  const restoredRef = useRef(false);

  // Restore once the element exists and the content is ready.
  useEffect(() => {
    const el = elRef.current;
    if (!el || !ready || restoredRef.current) return undefined;
    const saved = readScroll(storage(), storageKey);
    if (!saved) {
      restoredRef.current = true;
      return undefined;
    }
    let tries = 0;
    let frame = 0;
    const apply = () => {
      el.scrollTop = saved.top;
      el.scrollLeft = saved.left;
      tries += 1;
      // Content may still be laying out: retry for a few frames until it fits.
      if (Math.abs(el.scrollTop - saved.top) > 1 && tries < 20) frame = requestAnimationFrame(apply);
      else restoredRef.current = true;
    };
    apply();
    return () => cancelAnimationFrame(frame);
  }, [storageKey, ready]);

  // A different history entry: allow a fresh restore.
  useEffect(() => {
    restoredRef.current = false;
  }, [storageKey]);

  // Same page, new history entry (a filter or selection rewrote the URL) while the container
  // stayed mounted: it is still where it was, so record that position for the new entry (unless
  // that entry has its own). Otherwise Back from the next page would find nothing and reset to the top.
  const prevKeyRef = useRef(storageKey);
  useEffect(() => {
    if (prevKeyRef.current === storageKey) return;
    prevKeyRef.current = storageKey;
    const el = elRef.current;
    if (el && !readScroll(storage(), storageKey)) writeScroll(storage(), storageKey, { top: el.scrollTop, left: el.scrollLeft });
  }, [storageKey]);

  const onScroll = useCallback(() => {
    const el = elRef.current;
    if (!el) return;
    restoredRef.current = true;
    writeScroll(storage(), storageKey, { top: el.scrollTop, left: el.scrollLeft });
  }, [storageKey]);

  // Callback ref: (re)binds the scroll listener when the element mounts or changes.
  return useCallback(
    (el) => {
      if (elRef.current) elRef.current.removeEventListener('scroll', onScroll);
      elRef.current = el;
      if (el) el.addEventListener('scroll', onScroll, { passive: true });
    },
    [onScroll]
  );
};

export default useScrollMemory;
