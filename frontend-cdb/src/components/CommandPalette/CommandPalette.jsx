import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useRecommendedQuery, useSearchQuery, useUserHistoryQuery } from '../../hooks/queries.js';
import { getSummary } from '../../utils/challenge.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { useLogout } from '../Shared/NavigationGuard.jsx';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip, DifficultyChip } from '../ui/badge.jsx';
import { Kbd, KeyCombo } from '../ui/kbd.jsx';
import { usePalette } from './PaletteContext.jsx';
import {
  POINTS,
  buildGroups,
  challengeItem,
  cycleFilter,
  filterOptions,
  flattenGroups,
  highlightParts,
  moveActive,
  normalizeQuery,
  recentItems,
  searchResultsToItems,
} from './paletteModel.js';
import './CommandPalette.css';

const DEBOUNCE_MS = 160;
const EMPTY_RESULTS = { challenges: [], players: [], rooms: [] };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/** Where the palette was opened, for the chip in the input row. */
const sectionOf = (pathname) => {
  if (pathname === '/') return 'Battle hub';
  if (pathname.startsWith('/challenges/')) return 'Workspace';
  if (pathname.startsWith('/challenges')) return 'Practice';
  if (pathname.startsWith('/multiplayer/')) return 'Live room';
  if (pathname.startsWith('/multiplayer')) return 'Lobby';
  if (pathname.startsWith('/leaderboard')) return 'Ladder';
  if (pathname.startsWith('/profile')) return 'Profile';
  if (pathname.startsWith('/admin')) return 'Admin';
  return 'Arena';
};

/** The built-in actions. Contextual ones from usePaletteActions are prepended by the caller. */
const useBaseActions = ({ openRooms, challengeCount }) => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const requestLogout = useLogout();
  const roomsSub = openRooms === null ? 'Lobby' : `${openRooms} ${openRooms === 1 ? 'room' : 'rooms'} waiting`;
  return useMemo(() => {
    const signedIn = Boolean(user);
    /** @type {any[]} */
    const list = [
      { id: 'go-hub', label: 'Go to Battle hub', sub: signedIn ? roomsSub : 'Home', icon: 'swords', to: '/', keywords: 'home play hub start', desc: 'Live rooms, your recommended challenges, arena activity and your ladder spot.' },
      { id: 'go-practice', label: 'Browse challenges', sub: challengeCount ? `${challengeCount} challenges` : 'Practice', icon: 'target', to: '/challenges', keywords: 'practice list problems search', desc: 'The full challenge list with filters, your status and each challenge’s stats.' },
      { id: 'go-ladder', label: 'Open the ladder', sub: 'Leaderboard', icon: 'trophy', to: '/leaderboard', keywords: 'leaderboard rank ranking tiers', desc: 'Every player by score, the tier bands and where you stand.' },
    ];
    if (signedIn) {
      list.push(
        { id: 'go-profile', label: 'View your profile', sub: user.username, icon: 'user', to: '/profile', keywords: 'me badges stats account', desc: 'Your stats, badges, activity and recent submissions.' },
        { id: 'quick-match', label: 'Quick match', sub: roomsSub, icon: 'bolt', to: '/multiplayer?intent=quick-match', keywords: 'multiplayer battle play join random', desc: 'Joins the fullest open room with a free seat, or starts a new one with two Easy or Medium challenges.' },
        { id: 'create-room', label: 'Create room', sub: 'Lobby · 1 to 3 challenges', icon: 'plus', to: '/multiplayer?intent=create', keywords: 'multiplayer battle new lobby host', desc: 'Name a room and pick 1 to 3 challenges. Up to 5 players race through timed rounds; the fastest correct submit takes each round.' },
        { id: 'join-room', label: 'Join a live room', sub: roomsSub, icon: 'users', to: '/multiplayer', keywords: 'multiplayer battle lobby rooms open', desc: 'Open rooms waiting for players, with their host, seats and rounds.' }
      );
      if (user.role === 'admin') {
        list.push({ id: 'go-admin', label: 'Open admin', sub: 'Users and challenges', icon: 'shield', to: '/admin', keywords: 'admin manage users', desc: 'Manage users, roles and challenges.' });
      }
    }
    list.push({
      id: 'theme',
      label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      sub: 'Appearance',
      icon: theme === 'dark' ? 'sun' : 'moon',
      run: toggleTheme,
      keywords: 'dark light mode appearance theme colour color',
      desc: 'Your choice is remembered on this device. Until you pick one, CDB follows your system setting.',
      go: 'Switch theme',
    });
    if (signedIn) {
      list.push({ id: 'logout', label: 'Log out', sub: user.username, icon: 'logout', run: requestLogout, keywords: 'sign out exit', desc: 'Ends your session on this device.', go: 'Log out' });
    } else {
      list.push(
        { id: 'login', label: 'Log in', sub: 'Account', icon: 'user', to: '/login', keywords: 'sign in account', desc: 'Log in to play live rooms and keep your score.' },
        { id: 'signup', label: 'Sign up', sub: 'Account', icon: 'plus', to: '/signup', keywords: 'register create account join', desc: 'Create an account to battle, climb the ladder and earn badges.' }
      );
    }
    return list.map((a) => ({ ...a, kind: /** @type {const} */ ('action') }));
  }, [user, theme, toggleTheme, requestLogout, roomsSub, challengeCount]);
};

/** Recent + Suggested (empty input) from the shared cache: instant on every reopen. */
const useEmptyState = (user) => {
  const userId = user?.id ?? user?._id;
  const history = useUserHistoryQuery(userId);
  const recommended = useRecommendedQuery(userId);
  const recent = useMemo(() => recentItems(history.data?.recent ?? [], shortDate), [history.data]);
  const suggested = useMemo(
    () =>
      (recommended.data ?? []).map((r) => ({
        ...challengeItem(r.challenge, ['Recommended', r.reason].filter(Boolean).join(' · ')),
        desc: r.reason,
      })),
    [recommended.data]
  );
  return { recent, suggested };
};

/** The value after it has stopped changing for `ms`. */
const useDebounced = (value, ms) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return settled;
};

/** Debounced GET /search?q= (cached per query). While a new query loads, the last results stay. */
const useSearch = (q, userId) => {
  const query = normalizeQuery(q);
  const debounced = useDebounced(query, DEBOUNCE_MS);
  const search = useSearchQuery(debounced, userId);
  const results = useMemo(() => (search.data ? searchResultsToItems(search.data) : EMPTY_RESULTS), [search.data]);
  return {
    results,
    pending: Boolean(query) && (query !== debounced || search.isFetching),
    error: Boolean(query) && search.isError && !search.isFetching,
  };
};

const ItemIcon = ({ item, me }) => {
  if (item.kind === 'player') {
    return (
      <span className="cmdk-ci is-avatar">
        <Avatar name={item.label} size={28} me={item.label === me} />
      </span>
    );
  }
  const name =
    item.kind === 'challenge' ? (item.ref?.myStatus === 'solved' ? 'check' : 'target') : item.kind === 'room' ? 'users' : item.icon ?? 'arrowRight';
  return (
    <span className="cmdk-ci">
      <Icon name={name} />
    </span>
  );
};

const Label = ({ item }) =>
  highlightParts(item.label, item.hl).map((part, i) => (part.match ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>));

const Go = ({ children }) => (
  <div className="cmdk-go">
    <Kbd>↵</Kbd>
    {children}
  </div>
);

const STATUS_TEXT = { solved: 'Solved', tried: 'Attempted', new: 'Not started' };

const Preview = ({ item, challenges, me }) => {
  if (!item) return <p className="cmdk-prev-empty">Nothing to preview.</p>;

  if (item.kind === 'challenge') {
    const c = { ...item.ref, ...(challenges.find((x) => x._id === item.ref?._id) ?? {}) };
    const summary = c.description ? getSummary(c.description) : null;
    const rows = [
      Number.isFinite(c.acceptance) && ['Acceptance', `${c.acceptance}%`],
      Number.isFinite(c.solvedBy) && ['Solved by', `${c.solvedBy} ${c.solvedBy === 1 ? 'player' : 'players'}`],
      Number.isFinite(c.tests) && ['Tests', c.hidden ? `${c.tests} · ${c.hidden} hidden` : String(c.tests)],
      Number.isFinite(c.hintCount) && ['Hints', c.hintCount ? `${c.hintCount} (−5 pts each)` : 'None'],
      POINTS[c.difficulty] && ['First solve', <span className="cmdk-pts">+{POINTS[c.difficulty]} pts</span>],
      c.myStatus && ['You', STATUS_TEXT[c.myStatus] ?? c.myStatus],
    ].filter(Boolean);
    return (
      <>
        <div className="cmdk-chips">
          {c.difficulty && <DifficultyChip difficulty={c.difficulty} />}
          {c.category && <Chip>{c.category}</Chip>}
        </div>
        <h3 className="cmdk-prev-title">{c.title}</h3>
        {c.functionName && <p className="cmdk-prev-fn">{c.functionName}()</p>}
        {(item.desc || summary) && <p>{item.desc ?? summary}</p>}
        <Details rows={rows} />
        <Go>{item.go ?? 'Open'}</Go>
      </>
    );
  }

  if (item.kind === 'player') {
    const p = item.ref ?? {};
    return (
      <>
        <div className="cmdk-player">
          <Avatar name={p.username} size={44} me={p.username === me} />
          <div>
            <h3 className="cmdk-prev-title">{p.username}</h3>
            {p.username === me && <span className="cmdk-prev-note">That's you</span>}
          </div>
        </div>
        <Details
          rows={[
            Number.isFinite(p.rank) && ['Rank', `#${p.rank}`],
            ['Score', `${p.score ?? 0} pts`],
            p.tier && ['Tier', typeof p.tier === 'string' ? p.tier : p.tier.name],
          ].filter(Boolean)}
        />
        <Go>{item.go}</Go>
      </>
    );
  }

  if (item.kind === 'room') {
    const r = item.ref ?? {};
    const open = r.status === 'waiting';
    return (
      <>
        <h3 className="cmdk-prev-title">{r.roomName}</h3>
        <p>
          {open
            ? `Open: waiting for ${r.host ?? 'the host'} to start. Rooms hold 5 players.`
            : r.status === 'active'
              ? 'A game is in progress.'
              : 'This game has finished.'}
        </p>
        <Details rows={[['Players', `${r.players ?? 0} of 5`], r.host && ['Host', r.host], ['Status', open ? 'Waiting' : r.status === 'active' ? 'Live' : 'Finished']].filter(Boolean)} />
        <Go>{item.go}</Go>
      </>
    );
  }

  return (
    <>
      <h3 className="cmdk-prev-title">{item.label}</h3>
      {(item.desc || item.sub) && <p>{item.desc ?? item.sub}</p>}
      {item.details && <Details rows={item.details} />}
      {item.disabled ? (
        <Chip className="cmdk-unavailable">{item.disabledReason ?? 'Unavailable right now'}</Chip>
      ) : (
        <Go>{item.go ?? (item.run ? 'Run' : 'Go there')}</Go>
      )}
    </>
  );
};

const Details = ({ rows }) =>
  rows.length ? (
    <dl className="cmdk-dl">
      {rows.map(([k, v]) => (
        <div key={k} className="cmdk-dl-row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  ) : null;

/** The palette body; mounted only while open, so every open starts fresh. */
const PaletteBody = ({ onClose, openRooms }) => {
  const { user } = useAuth();
  const { challenges } = useChallenges();
  const { getRegistered, version } = usePalette();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  const base = useBaseActions({ openRooms, challengeCount: challenges.length });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the change signal for registered actions
  const registered = useMemo(() => getRegistered(), [getRegistered, version]);
  const actions = useMemo(() => [...registered.actions, ...base], [registered, base]);
  const { recent, suggested } = useEmptyState(user);
  const { results, pending, error } = useSearch(q, user?.id ?? user?._id);
  const query = normalizeQuery(q);

  const groups = useMemo(() => {
    const byId = (id) => actions.find((a) => a.id === id);
    const suggestedGroup = user
      ? [byId('join-room'), ...suggested, byId('create-room')].filter(Boolean)
      : [byId('go-practice'), byId('go-ladder'), byId('login')].filter(Boolean);
    return buildGroups({
      q,
      filter: /** @type {any} */ (filter),
      actions,
      results,
      empty: [
        { key: 'context', label: registered.context ?? 'This page', items: registered.actions },
        { key: 'recent', label: 'Recent', items: recent },
        { key: 'suggested', label: 'Suggested', items: suggestedGroup },
      ],
    });
  }, [q, filter, actions, results, registered, recent, suggested, user]);

  const flat = useMemo(() => flattenGroups(groups), [groups]);
  const activeIndex = Math.min(active, Math.max(0, flat.length - 1));
  const current = flat[activeIndex];
  const options = query ? filterOptions({ q, actions, results }) : [];

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, groups]);

  const pick = (item) => {
    if (!item || item.disabled) return;
    onClose();
    if (item.run) {
      item.run();
      return;
    }
    if (item.to) navigate(item.to);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(moveActive(activeIndex, 1, flat.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(moveActive(activeIndex, -1, flat.length));
    } else if (e.key === 'Home' && e.ctrlKey) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End' && e.ctrlKey) {
      e.preventDefault();
      setActive(Math.max(0, flat.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(current);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (!query) return;
      setFilter(cycleFilter(options.map((o) => o.kind), filter, e.shiftKey));
      setActive(0);
    }
  };

  const groupStart = [];
  let running = 0;
  for (const g of groups) {
    groupStart.push(running);
    running += g.items.length;
  }
  const optionId = (i) => `cmdk-opt-${i}`;

  return (
    <div className="cmdk">
      <div className="cmdk-in">
        <Icon name="search" />
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setFilter('all');
          }}
          onKeyDown={onKeyDown}
          maxLength={80}
          placeholder="Search challenges, players, rooms, actions"
          aria-label="Search challenges, players, rooms and actions"
          role="combobox"
          aria-expanded="true"
          aria-controls="cmdk-list"
          aria-autocomplete="list"
          aria-activedescendant={flat.length ? optionId(activeIndex) : undefined}
          autoComplete="off"
          spellCheck={false}
        />
        {pending && <span className="btn-spinner cmdk-spin" aria-hidden="true" />}
        <span className="cmdk-ctx">
          <Icon name="swords" />
          {registered.context ?? sectionOf(pathname)}
        </span>
        <Kbd>Esc</Kbd>
      </div>

      <div className="cmdk-filters">
        {query ? (
          <div className="ui-seg" data-size="sm" role="group" aria-label="Result type">
            {[{ kind: 'all', label: 'All', count: null }, ...options].map((o) => (
              <button
                key={o.kind}
                type="button"
                tabIndex={-1}
                className="ui-seg-item"
                aria-pressed={filter === o.kind}
                onClick={() => {
                  setFilter(o.kind);
                  setActive(0);
                }}
              >
                {o.label}
                {o.count !== null && <span className="ui-count">{o.count}</span>}
              </button>
            ))}
          </div>
        ) : (
          <span className="cmdk-hint">Type to search {challenges.length ? `${challenges.length} challenges, ` : 'challenges, '}players and rooms.</span>
        )}
      </div>

      <div className="cmdk-main">
        <div className="cmdk-list" id="cmdk-list" role="listbox" aria-label="Results" ref={listRef}>
          {groups.map((g, gi) => (
            <div key={g.key} role="group" aria-labelledby={`cmdk-g-${g.key}`}>
              <div className="cmdk-g" id={`cmdk-g-${g.key}`}>
                {g.label}
                <span className="cmdk-more">
                  {g.total > g.items.length ? `${g.items.length} of ${g.total} · Tab for all` : g.total}
                </span>
              </div>
              {g.items.map((item, ii) => {
                const i = groupStart[gi] + ii;
                return (
                  <div
                    key={`${g.key}-${item.id}`}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === activeIndex}
                    aria-disabled={item.disabled || undefined}
                    className="cmdk-item"
                    onMouseMove={() => i !== activeIndex && setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(item)}
                  >
                    <ItemIcon item={item} me={user?.username} />
                    <span className="cmdk-cl">
                      <span className="cmdk-label">
                        <Label item={item} />
                      </span>
                      {item.sub && <span className="cmdk-sub">{item.sub}</span>}
                    </span>
                    <span className="cmdk-right">{item.right}</span>
                  </div>
                );
              })}
            </div>
          ))}
          {!flat.length && (
            <div className="cmdk-empty" role="status">
              {pending ? (
                'Searching…'
              ) : error ? (
                'Search is unavailable right now. Actions still work.'
              ) : query ? (
                <>
                  No matches for “{query}”.
                  <br />
                  Try a function name, such as twoSum, or a player’s name.
                </>
              ) : (
                'Start typing to search.'
              )}
            </div>
          )}
          {error && flat.length > 0 && <div className="cmdk-note">Search is unavailable right now; showing actions only.</div>}
        </div>
        <aside className="cmdk-prev" aria-live="polite">
          <Preview item={current} challenges={challenges} me={user?.username} />
        </aside>
      </div>

      <div className="cmdk-foot">
        <span>
          <KeyCombo keys={['↑', '↓']} />
          Navigate
        </span>
        <span>
          <Kbd>↵</Kbd>
          Open
        </span>
        <span>
          <Kbd>Tab</Kbd>
          Filter by type
        </span>
        <span>
          <Kbd>Esc</Kbd>
          Close
        </span>
        <span className="cmdk-foot-end">
          <KeyCombo keys={['mod', 'K']} />
          Open anywhere
        </span>
      </div>
    </div>
  );
};

/**
 * The global Ctrl/⌘+K command palette (actions, challenges, players, rooms). Rendered once in
 * AppShell inside PaletteProvider. Navigation goes through the router, so leave guards apply.
 * @param {{ openRooms?: number | null }} props
 */
const CommandPalette = ({ openRooms = null }) => {
  const { open, setOpen } = usePalette();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="cmdk-scrim" />
        <DialogPrimitive.Content className="cmdk-box" aria-describedby={undefined}>
          <DialogPrimitive.Title className="visually-hidden">Command palette</DialogPrimitive.Title>
          <PaletteBody onClose={() => setOpen(false)} openRooms={openRooms} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default CommandPalette;
