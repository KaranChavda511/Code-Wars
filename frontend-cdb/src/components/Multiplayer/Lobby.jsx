import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { useMyRoomsQuery, useOpenRoomsQuery, useRecentRoomsQuery } from '../../hooks/queries.js';
import useLeaveGuard from '../../hooks/useLeaveGuard.js';
import { usePaletteActions } from '../CommandPalette/PaletteContext.jsx';
import { useNavigationGuard } from '../Shared/NavigationGuard.jsx';
import CreateRoomPanel from './CreateRoomPanel.jsx';
import { FinishedRoomsPanel, OpenRoomsPanel, ResumeBanner } from './LobbyRooms.jsx';
import { clearIntentSearch, parseLobbyIntent, sortOpenRooms } from './lobbyFlow.js';
import useRoomFlows from './useRoomFlows.jsx';
import './Multiplayer.css';

const EMPTY_FORM = { name: '', picked: /** @type {string[]} */ ([]), query: '' };
/** The lobby polls open rooms while it is visible (the server pushes no room-list events). */
const LOBBY_POLL_MS = 10_000;

/**
 * /multiplayer: open rooms, recently finished battles, the create-room form and Quick match.
 * URL intents run once per history entry: ?room=<id> joins it, ?intent=quick-match matches,
 * ?intent=create focuses the form. Joining, creating or matching while you are in another room
 * asks first (useRoomFlows).
 */
const Lobby = () => {
  const { user } = useAuth();
  const userId = user ? String(user.id ?? user._id ?? '') : null;
  const me = user?.username ?? '';
  const navigate = useNavigate();
  const location = useLocation();
  const { allowNextNavigation } = useNavigationGuard();
  const { challenges, isLoading: challengesLoading } = useChallenges();
  const byId = useMemo(() => new Map(challenges.map((c) => [String(c._id), c])), [challenges]);

  const openRooms = useOpenRoomsQuery(true, { refetchInterval: LOBBY_POLL_MS });
  const sortedRooms = useMemo(() => sortOpenRooms(openRooms.data), [openRooms.data]);
  const rooms = useMemo(() => ({ ...openRooms, data: openRooms.data ? sortedRooms : undefined }), [openRooms, sortedRooms]);
  const recent = useRecentRoomsQuery(12);
  const mine = useMyRoomsQuery(userId, { staleTime: 5_000 });
  const current = mine.data?.[0] ?? null;

  const flows = useRoomFlows();
  const [form, setForm] = useState(EMPTY_FORM);
  const nameRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const onFormChange = useCallback((patch) => setForm((f) => ({ ...f, ...patch })), []);

  // A half-filled form asks before the page is left (flows that open a room skip it).
  const dirty = Boolean(form.name.trim() || form.picked.length);
  useLeaveGuard(dirty && !flows.busy, {
    title: 'Discard your changes?',
    description: 'Your room name and picks are lost.',
    confirmLabel: 'Discard',
    cancelLabel: 'Keep editing',
    tone: 'danger',
  });

  const join = useCallback((room, options) => flows.join({ roomId: room.roomId, roomName: room.roomName }, options), [flows]);
  const quickMatch = useCallback(() => flows.quickMatch(), [flows]);
  const create = useCallback(() => {
    flows.create({ roomName: form.name.trim(), challenges: form.picked });
  }, [flows, form.name, form.picked]);

  const focusForm = useCallback(() => {
    const el = nameRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'nearest' });
    el.focus({ preventScroll: true });
  }, []);

  // URL intents: once per history entry, and only once you are known.
  const intent = useMemo(() => parseLobbyIntent(location.search), [location.search]);
  const handledKey = useRef(/** @type {string | null} */ (null));
  const latest = useRef({ flows, rooms: openRooms.data, location });
  useEffect(() => {
    latest.current = { flows, rooms: openRooms.data, location };
  });
  useEffect(() => {
    if (!intent || !userId || handledKey.current === location.key) return;
    handledKey.current = location.key;
    const clear = () => {
      const loc = latest.current.location;
      navigate({ pathname: loc.pathname, search: clearIntentSearch(loc.search) }, { replace: true, preventScrollReset: true });
    };
    if (intent.type === 'create') {
      clear();
      window.requestAnimationFrame(focusForm);
      return;
    }
    const run =
      intent.type === 'quick-match'
        ? latest.current.flows.quickMatch({ replace: true })
        : latest.current.flows.join(
            { roomId: intent.roomId, roomName: latest.current.rooms?.find((r) => r.roomId === intent.roomId)?.roomName ?? null },
            { replace: true }
          );
    run.then((opened) => {
      if (!opened) clear();
    });
  }, [intent, userId, location.key, navigate, focusForm]);

  usePaletteActions(
    [
      { id: 'lobby-create', label: 'Name a new room', sub: 'Focus the create form', icon: 'plus', keywords: 'create room host new', run: focusForm },
      ...(current ? [{ id: 'lobby-resume', label: `Resume ${current.roomName}`, sub: current.status === 'active' ? 'Live now' : 'Waiting', icon: 'swords', keywords: 'resume back game room', run: () => { allowNextNavigation(); navigate(`/multiplayer/${current.roomId}`); } }] : []),
    ],
    { context: 'Lobby' }
  );

  return (
    <div className="mp-lobby">
      {current && (
        <ResumeBanner
          room={current}
          onResume={() => {
            allowNextNavigation();
            navigate(`/multiplayer/${current.roomId}`);
          }}
        />
      )}
      <div className="mp-col">
        <OpenRoomsPanel rooms={rooms} byId={byId} me={me} userId={userId} busy={flows.busy} onJoin={join} onQuickMatch={quickMatch} />
        <FinishedRoomsPanel recent={recent} me={me} />
      </div>
      <CreateRoomPanel
        form={form}
        onChange={onFormChange}
        challenges={challenges}
        loading={challengesLoading && challenges.length === 0}
        busy={flows.busy}
        apiErrors={flows.fieldErrors}
        onClearApiError={flows.clearFieldError}
        onCreate={create}
        nameRef={nameRef}
      />
      {flows.dialog}
    </div>
  );
};

export default Lobby;
