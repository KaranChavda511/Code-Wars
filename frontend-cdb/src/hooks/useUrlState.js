import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { applySearchUpdates, readSearchParam } from '../utils/urlState.js';

/**
 * One query param as state, typed by its default (string, number, boolean or string[]).
 * Writing uses `replace` by default (filters, tabs: no history spam); pass `{ history: 'push' }`
 * when the change opens something the Back button should close (selecting an item).
 * Defaults and empty values are removed from the URL. Other params are kept. To change several
 * params in one go (e.g. clear all filters), use useSetUrlParams, not several setters in a row.
 *
 * const [q, setQ] = useUrlState('q', '');
 * const [difficulty, setDifficulty] = useUrlState('difficulty', 'all', { allowed: ['all', 'Easy', 'Medium', 'Hard'] });
 * const [selected, setSelected] = useUrlState('selected', '');
 * setSelected(id, { history: 'push' });
 *
 * @template T
 * @param {string} key
 * @param {T} defaultValue
 * @param {{ allowed?: readonly T[], history?: 'replace' | 'push' }} [options]
 * @returns {[T, (value: T, opts?: { history?: 'replace' | 'push' }) => void]}
 */
const useUrlState = (key, defaultValue, { allowed = undefined, history = 'replace' } = {}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const value = readSearchParam(location.search, key, defaultValue, allowed);
  // Defaults are compared by value, so an inline [] or {} does not change the setter each render.
  const defaultKey = JSON.stringify(defaultValue);

  const setValue = useCallback(
    (next, opts = {}) => {
      const search = applySearchUpdates(location.search, { [key]: next }, { [key]: JSON.parse(defaultKey) });
      navigate(
        { pathname: location.pathname, search, hash: location.hash },
        { replace: (opts.history ?? history) === 'replace', preventScrollReset: true, state: location.state }
      );
    },
    [key, navigate, history, location.pathname, location.search, location.hash, location.state, defaultKey]
  );

  return [value, setValue];
};

/**
 * Several params at once (e.g. clearing all filters): setParams({ q: '', difficulty: 'all' }).
 * @param {Record<string, any>} defaults
 * @returns {(updates: Record<string, any>, opts?: { history?: 'replace' | 'push' }) => void}
 */
export const useSetUrlParams = (defaults = {}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const defaultsKey = JSON.stringify(defaults);
  return useCallback(
    (updates, opts = {}) => {
      const search = applySearchUpdates(location.search, updates, JSON.parse(defaultsKey));
      navigate(
        { pathname: location.pathname, search, hash: location.hash },
        { replace: (opts.history ?? 'replace') === 'replace', preventScrollReset: true, state: location.state }
      );
    },
    [navigate, location.pathname, location.search, location.hash, location.state, defaultsKey]
  );
};

export default useUrlState;
