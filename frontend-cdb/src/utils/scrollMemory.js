// Scroll positions of inner scroll containers, per route entry (location.key) and container key,
// in sessionStorage. A PUSH gets a new location.key, so a new visit starts at the top; going back
// (POP) finds the old key and restores.

const PREFIX = 'cdb-scroll:';

/** The storage key for a container on a route entry. */
export const scrollStorageKey = (locationKey, key) => `${PREFIX}${locationKey ?? 'default'}:${key}`;

/** Saved position, or null. Never throws (storage may be blocked). */
export const readScroll = (storage, storageKey) => {
  try {
    const raw = storage?.getItem(storageKey);
    if (raw === null || raw === undefined) return null;
    const [top, left] = String(raw).split(',').map(Number);
    return Number.isFinite(top) ? { top, left: Number.isFinite(left) ? left : 0 } : null;
  } catch {
    return null;
  }
};

/** Saves a position. Never throws. */
export const writeScroll = (storage, storageKey, { top, left = 0 }) => {
  try {
    storage?.setItem(storageKey, `${Math.round(top)},${Math.round(left)}`);
  } catch {
    /* storage full or blocked: this container just starts at the top next time */
  }
};
