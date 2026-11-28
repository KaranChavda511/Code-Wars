// URL = state. Pure helpers behind useUrlState: read typed params, write updates that drop
// empty / default values so URLs stay short and shareable.

/**
 * A new search string with `updates` applied. A value equal to its default, null, undefined, ''
 * or an empty array removes the param. Arrays are written comma-separated. Keeps other params.
 * @param {string} search current search ("?a=1" or "a=1")
 * @param {Record<string, any>} updates
 * @param {Record<string, any>} [defaults]
 * @returns {string} "?…" or "" when nothing is left
 */
export const applySearchUpdates = (search, updates, defaults = {}) => {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(updates)) {
    const serial = Array.isArray(value) ? value.join(',') : value;
    const def = Array.isArray(defaults[key]) ? defaults[key].join(',') : defaults[key];
    if (serial === undefined || serial === null || serial === '' || String(serial) === String(def ?? '')) params.delete(key);
    else params.set(key, String(serial));
  }
  const out = params.toString();
  return out ? `?${out}` : '';
};

/**
 * Reads a param with the type of its default: number, boolean, string[] (comma-separated) or string.
 * Missing or unparsable values give the default; with `allowed`, values outside it do too.
 * @param {string} search
 * @param {string} key
 * @param {any} defaultValue
 * @param {readonly any[]} [allowed]
 */
export const readSearchParam = (search, key, defaultValue, allowed = undefined) => {
  const raw = new URLSearchParams(search).get(key);
  if (raw === null) return defaultValue;
  let value;
  if (typeof defaultValue === 'number') {
    value = Number(raw);
    if (!Number.isFinite(value)) return defaultValue;
  } else if (typeof defaultValue === 'boolean') {
    value = raw === '1' || raw === 'true';
  } else if (Array.isArray(defaultValue)) {
    value = raw.split(',').filter(Boolean);
    if (allowed) value = value.filter((v) => allowed.includes(v));
    return value;
  } else {
    value = raw;
  }
  if (allowed && !allowed.includes(value)) return defaultValue;
  return value;
};
