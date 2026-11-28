import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import useDocumentTitle from '../../hooks/useDocumentTitle.js';
import useScrollMemory from '../../hooks/useScrollMemory.js';
import { useSetUrlParams } from '../../hooks/useUrlState.js';
import { getDifficulty, getSolvedIds } from '../../utils/challenge.js';
import {
  ALL_CATEGORIES,
  BROWSER_DEFAULTS,
  MAX_QUERY,
  categoriesOf,
  countByDifficulty,
  filterChallenges,
  groupByCategory,
  isFiltered,
  moveSelection,
  orderedIds,
  readBrowserState,
  resolveSelection,
  statusOf,
} from '../../utils/challengeBrowser.js';
import { readScroll, scrollStorageKey } from '../../utils/scrollMemory.js';
import Icon from '../Shared/Icon.jsx';
import { DifficultyChip } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Panel } from '../ui/card.jsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu.jsx';
import ListRow from '../ui/list-row.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState, ErrorState } from '../ui/states.jsx';
import { Segmented } from '../ui/tabs.jsx';
import ChallengeDetail from './ChallengeDetail.jsx';
import { StatusGlyph } from './ChallengeBits.jsx';
import './ChallengeBrowser.css';

const LIST_KEY = 'challenge-list';
const rowId = (id) => `cb-row-${id}`;

const CategoryMenu = ({ value, categories, onChange }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button size="md" variant="secondary" iconRight="chevronDown" className="cb-cat" aria-label={`Category: ${value === ALL_CATEGORIES ? 'all' : value}`}>
        <span className="cb-cat-lbl">{value === ALL_CATEGORIES ? 'All categories' : value}</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="cb-cat-menu">
      <DropdownMenuLabel>Category</DropdownMenuLabel>
      <DropdownMenuItem onSelect={() => onChange(ALL_CATEGORIES)}>
        <Icon name={value === ALL_CATEGORIES ? 'check' : 'list'} />
        All categories
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {categories.map((c) => (
        <DropdownMenuItem key={c.name} onSelect={() => onChange(c.name)}>
          <Icon name={value === c.name ? 'check' : 'target'} />
          {c.name}
          <span className="ui-menu-hint tabular">{c.count}</span>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);

const ListSkeleton = () => (
  <div className="cb-skel" aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => (
      <div key={i} className="cb-skel-row">
        <Skeleton width={24} height={24} radius={12} />
        <div style={{ display: 'grid', gap: 6 }}>
          <Skeleton width={`${50 + ((i * 17) % 35)}%`} height={13} />
          <Skeleton width="40%" height={10} />
        </div>
        <Skeleton width={72} height={22} />
        <Skeleton width={56} height={22} />
      </div>
    ))}
  </div>
);

/**
 * /challenges: every challenge in a filterable list grouped by category (left) with the selected
 * one open beside it (right). URL = state: ?q=&difficulty=&category=&status= are replaced as you
 * filter, ?selected= is pushed when you click a row (Back steps through what you looked at) and
 * replaced while you move with the arrow keys. Enter opens the editor.
 */
const ChallengeBrowser = () => {
  useDocumentTitle('Challenges - CDB');
  const location = useLocation();
  const navigate = useNavigate();
  const { challenges, isLoading, loadError, reloadChallenges } = useChallenges();
  const { user } = useAuth();
  const userId = user ? String(user.id ?? user._id ?? '') : null;
  const solvedIds = useMemo(() => (user ? getSolvedIds(user) : null), [user]);
  const urlState = useMemo(() => readBrowserState(location.search), [location.search]);
  const setUrlParams = useSetUrlParams(BROWSER_DEFAULTS);
  // URL writes made here (filters, selection) keep the list where it is; any other new
  // navigation to this page (the HUD tab, a palette pick) starts the list at the top.
  const ownNav = useRef(false);
  const setParams = useCallback(
    (updates, opts = undefined) => {
      ownNav.current = true;
      setUrlParams(updates, opts);
    },
    [setUrlParams]
  );
  // Back / forward restores: an entry this page has already shown (same history index and key)
  // is a traverse. useNavigationType() cannot tell here (AppShell renders pages through
  // <Routes location>, which reports POP for everything).
  const seenKey = useRef(location.key);
  const entries = useRef(/** @type {Map<number, string>} */ (new Map()));
  // The search box types into local state (instant filtering, no lost keystrokes) and writes the
  // URL 150 ms after the last key; null = in sync with the URL.
  const [qDraft, setQDraft] = useState(/** @type {string | null} */ (null));
  const qTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(qTimer.current), []);
  const state = useMemo(() => (qDraft === null ? urlState : { ...urlState, q: qDraft }), [urlState, qDraft]);
  const setQuery = useCallback(
    (value, delay = 150) => {
      setQDraft(value);
      window.clearTimeout(qTimer.current);
      qTimer.current = window.setTimeout(() => {
        setParams({ q: value });
        setQDraft(null);
      }, delay);
    },
    [setParams]
  );

  const counts = useMemo(() => countByDifficulty(challenges), [challenges]);
  const categories = useMemo(() => categoriesOf(challenges), [challenges]);
  const rows = useMemo(() => filterChallenges(challenges, state, solvedIds), [challenges, state, solvedIds]);
  const groups = useMemo(() => groupByCategory(rows, challenges, solvedIds), [rows, challenges, solvedIds]);
  const ids = useMemo(() => orderedIds(groups), [groups]);
  const selectedId = resolveSelection(ids, state.selected);
  const selected = useMemo(() => rows.find((c) => String(c._id) === selectedId) ?? null, [rows, selectedId]);
  const ready = !isLoading && !loadError;

  const listRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const scrollRef = useScrollMemory(LIST_KEY, { ready });
  const setListRef = useCallback(
    (el) => {
      listRef.current = el;
      scrollRef(el);
    },
    [scrollRef]
  );

  useEffect(() => {
    if (seenKey.current === location.key) {
      entries.current.set(window.history.state?.idx, location.key);
      return;
    }
    seenKey.current = location.key;
    const idx = window.history.state?.idx;
    const traverse = entries.current.get(idx) === location.key;
    entries.current.set(idx, location.key);
    const external = !ownNav.current && !traverse;
    ownNav.current = false;
    if (!external || !listRef.current) return;
    listRef.current.scrollTop = 0;
    // A palette pick lands here with ?selected=: bring that row into view.
    const sel = new URLSearchParams(location.search).get('selected');
    if (sel) requestAnimationFrame(() => listRef.current?.querySelector(`#${CSS.escape(rowId(sel))}`)?.scrollIntoView({ block: 'center' }));
  }, [location.key, location.search]);

  const select = useCallback((/** @type {string} */ id, /** @type {'push' | 'replace'} */ history = 'push') => setParams({ selected: id }, { history }), [setParams]);
  const open = useCallback((id) => navigate(`/challenges/${id}`, { state: { from: 'browser' } }), [navigate]);

  // Keep the selected row in view: on keyboard moves, and once on arrival when this history
  // entry has no saved list position (a deep link or a palette pick).
  const revealRef = useRef(false);
  const revealRow = useCallback((/** @type {string} */ id, /** @type {ScrollLogicalPosition} */ block = 'nearest') => {
    const list = listRef.current;
    const row = list?.querySelector(`#${CSS.escape(rowId(id))}`);
    if (!list || !row) return;
    const r = row.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    // The sticky group header covers the top 34 px of the list.
    if (r.top < l.top + 34 || r.bottom > l.bottom) row.scrollIntoView({ block });
  }, []);
  useEffect(() => {
    if (!ready || revealRef.current || !selectedId) return;
    revealRef.current = true;
    let saved;
    try {
      saved = readScroll(window.sessionStorage, scrollStorageKey(location.key, LIST_KEY));
    } catch {
      saved = null;
    }
    if (!saved && state.selected) requestAnimationFrame(() => revealRow(selectedId, 'center'));
  }, [ready, selectedId, state.selected, location.key, revealRow]);

  const onListKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' && selectedId) {
      e.preventDefault();
      open(selectedId);
      return;
    }
    const next = moveSelection(ids, selectedId, e.key);
    if (next === null) return;
    e.preventDefault();
    if (next !== selectedId) {
      select(next, 'replace');
      requestAnimationFrame(() => revealRow(next));
    }
  };

  const onSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown' && ids.length) {
      e.preventDefault();
      listRef.current?.focus();
    } else if (e.key === 'Enter' && selectedId) {
      e.preventDefault();
      open(selectedId);
    } else if (e.key === 'Escape' && state.q) {
      e.preventDefault();
      setQuery('', 0);
    }
  };

  const filtered = isFiltered(state);
  const clearFilters = () => {
    window.clearTimeout(qTimer.current);
    setQDraft(null);
    setParams({ q: '', difficulty: 'all', category: ALL_CATEGORIES, status: 'any' });
  };

  return (
    <div className="cb">
      <Panel as="section" padded={false} className="cb-master" aria-label="Challenge list">
        <div className="cb-tools">
          <div className="cb-tools-row">
            <label className="cb-search">
              <Icon name="search" />
              <input
                type="search"
                className="input"
                value={state.q}
                maxLength={MAX_QUERY}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder="Title, function or category"
                aria-label="Filter challenges"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            {user && (
              <Segmented
                size="sm"
                ariaLabel="Your status"
                value={state.status}
                onValueChange={(v) => setParams({ status: v })}
                items={[
                  { value: 'any', label: 'Any' },
                  { value: 'solved', label: 'Solved' },
                  { value: 'tried', label: 'Tried' },
                  { value: 'new', label: 'New' },
                ]}
                className="cb-seg"
              />
            )}
          </div>
          <div className="cb-tools-row cb-tools-wrap">
            <Segmented
              size="sm"
              ariaLabel="Difficulty"
              value={state.difficulty}
              onValueChange={(v) => setParams({ difficulty: v })}
              items={[
                { value: 'all', label: 'All', count: counts.all },
                ...['Easy', 'Medium', 'Hard'].map((d) => ({ value: d, label: d, count: counts[d] })),
              ]}
              className="cb-seg"
            />
            <CategoryMenu value={state.category} categories={categories} onChange={(v) => setParams({ category: v })} />
          </div>
        </div>

        <div className="cb-cols" aria-hidden="true">
          <span />
          <span>Challenge</span>
          <span className="cb-col-end">
            <span className="cb-col-diff">Difficulty</span>
            <span className="cb-col-acc">Acceptance</span>
          </span>
        </div>

        {loadError ? (
          <ErrorState compact title="Challenges did not load" description={loadError} onRetry={reloadChallenges} />
        ) : isLoading ? (
          <ListSkeleton />
        ) : (
          <div
            ref={setListRef}
            className="cb-list"
            role="listbox"
            aria-label="Challenges"
            tabIndex={0}
            aria-activedescendant={selectedId ? rowId(selectedId) : undefined}
            onKeyDown={onListKeyDown}
          >
            {groups.length === 0 ? (
              <EmptyState
                compact
                icon="search"
                title={state.q ? `No match for "${state.q}"` : 'No challenge matches'}
                action={
                  <Button size="md" icon="x" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              groups.map((g) => (
                <div key={g.name} role="group" aria-label={g.name} className="cb-group">
                  <div className="cb-g" aria-hidden="true">
                    <b>{g.name}</b>
                    <span className="tabular">{g.items.length}</span>
                    {g.solved !== null && (
                      <span className="cb-g-you tabular">
                        You {g.solved}/{g.total}
                      </span>
                    )}
                  </div>
                  {g.items.map((c) => {
                    const id = String(c._id);
                    const isSel = id === selectedId;
                    const st = statusOf(c, solvedIds);
                    const hidden = c.hidden ?? 0;
                    return (
                      <ListRow
                        key={id}
                        id={rowId(id)}
                        role="option"
                        tabIndex={-1}
                        selected={isSel}
                        className="cb-row"
                        onClick={() => {
                          if (!isSel) select(id);
                          listRef.current?.focus({ preventScroll: true });
                        }}
                        onDoubleClick={() => open(id)}
                        leading={<StatusGlyph status={st} />}
                        title={c.title}
                        subtitle={`${c.functionName || 'solve'}() · ${c.tests ?? 0} tests${hidden ? `, ${hidden} hidden` : ''}`}
                        trailing={
                          <>
                            <span className="cb-diff">
                              <DifficultyChip difficulty={getDifficulty(c)} size="sm" />
                            </span>
                            <span className="cb-acc">
                              <b className="tabular">{c.acceptance ?? 0}%</b>
                              <i style={/** @type {any} */ ({ '--v': `${c.acceptance ?? 0}%` })} />
                            </span>
                          </>
                        }
                      />
                    );
                  })}
                </div>
              ))
            )}
          </div>
        )}

        <div className="cb-foot">
          <span className="tabular">
            {rows.length} of {challenges.length} shown
          </span>
          {filtered ? (
            <Button variant="ghost" size="sm" icon="x" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : (
            <span className="cb-keys">
              <kbd className="ui-kbd">↑</kbd>
              <kbd className="ui-kbd">↓</kbd> select <kbd className="ui-kbd">↵</kbd> open
            </span>
          )}
        </div>
      </Panel>

      <Panel as="section" padded={false} className="cb-detail" aria-live="polite" aria-labelledby={selected ? 'cd-title' : undefined}>
        {selected ? (
          <ChallengeDetail challenge={selected} status={statusOf(selected, solvedIds)} userId={userId} onOpen={() => open(selectedId)} />
        ) : isLoading ? (
          <div className="cd-loading" aria-hidden="true">
            <Skeleton width={180} height={26} />
            <Skeleton width="50%" height={30} />
            <Skeleton width="100%" height={220} radius={14} />
          </div>
        ) : (
          <EmptyState icon="target" title="Nothing selected" description={filtered ? 'Change the filters to see challenges.' : 'No challenges yet.'} />
        )}
      </Panel>
    </div>
  );
};

export default ChallengeBrowser;
