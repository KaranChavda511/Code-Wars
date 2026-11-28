import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { useOpenRoomsQuery } from '../../hooks/queries.js';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { DifficultyPips } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { InteractiveCard, Panel } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState, ErrorState } from '../ui/states.jsx';

const MAX_PLAYERS = 5;
const SHOWN = 3;

/** "12 min", "3 h", "2 d" since `createdAt`. */
const waitedFor = (createdAt, now) => {
  const minutes = Math.max(1, Math.round((now - new Date(createdAt).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / 1440)} d`;
};

/** The current time, refreshed every minute (for "waiting 12 min"). */
const useMinuteClock = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

const RoomCard = ({ room, byId, me, now }) => {
  const names = room.playerNames ?? [];
  const seats = Array.from({ length: MAX_PLAYERS }, (_, i) => names[i] ?? null);
  return (
    <InteractiveCard
      as="link"
      to={`/multiplayer?room=${encodeURIComponent(room.roomId)}`}
      tone="live"
      className="hub-room"
      aria-label={`Join ${room.roomName}, ${names.length} of ${MAX_PLAYERS} players`}
    >
      <div className="hub-room-top">
        <span className="ui-kicker hub-live">
          <span className="hub-live-dot" aria-hidden="true" />
          Waiting · {waitedFor(room.createdAt, now)}
        </span>
        <span className="hub-seat-count tabular">
          {names.length}
          <small>/{MAX_PLAYERS}</small>
        </span>
      </div>
      <div className="hub-room-id">
        <h3 title={room.roomName}>{room.roomName}</h3>
        <p>
          Host <b>{room.host ?? names[0] ?? 'unknown'}</b>
        </p>
      </div>
      <ol className="hub-rounds">
        {(room.challenges ?? []).map((id, i) => {
          const c = byId.get(String(id));
          return (
            <li key={`${id}-${i}`}>
              <span className="hub-rn">R{i + 1}</span>
              <span className="hub-rt">{c?.title ?? 'Challenge'}</span>
              {c && <DifficultyPips difficulty={c.difficulty ?? 'Easy'} />}
            </li>
          );
        })}
      </ol>
      <div className="hub-room-foot">
        <div className="hub-seats">
          {seats.map((name, i) =>
            name ? (
              <Avatar key={`${name}-${i}`} name={name} size={26} me={name === me} title={name} />
            ) : (
              <span key={`open-${i}`} className="hub-seat-open" title="Open seat">
                <Icon name="plus" />
              </span>
            )
          )}
        </div>
        <span className="btn btn-tonal btn-md hub-join" aria-hidden="true">
          Join
          <Icon name="arrowRight" />
        </span>
      </div>
    </InteractiveCard>
  );
};

/**
 * Battle hub lead panel: the real waiting rooms (fullest first) with seats and rounds, plus
 * Quick match (the page's one lime action) and Create room. Both link to the lobby, which runs them.
 * @param {{ user: { username: string } }} props
 */
const LiveRooms = ({ user }) => {
  const rooms = useOpenRoomsQuery(true);
  const { challenges } = useChallenges();
  const now = useMinuteClock();
  const byId = useMemo(() => new Map(challenges.map((c) => [String(c._id), c])), [challenges]);
  const list = useMemo(
    () =>
      [...(rooms.data ?? [])].sort(
        (a, b) =>
          (b.playerNames?.length ?? 0) - (a.playerNames?.length ?? 0) ||
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    [rooms.data]
  );
  const waiting = list.length;

  return (
    <Panel className="hub-rooms" aria-labelledby="hub-rooms-title">
      <header className="hub-rooms-head">
        <div>
          <span className="ui-kicker hub-live">
            <span className="hub-live-dot" aria-hidden="true" />
            Live now
          </span>
          <h1 className="hub-display" id="hub-rooms-title">
            Join a live room
          </h1>
          <p className="hub-meta">
            {rooms.isPending ? 'Checking rooms' : `${waiting} ${waiting === 1 ? 'room' : 'rooms'} waiting`} · up to {MAX_PLAYERS} players
          </p>
        </div>
        <div className="hub-rooms-cta">
          <Button as={Link} to="/multiplayer?intent=create" variant="secondary" size="lg" icon="plus">
            Create room
          </Button>
          <Button as={Link} to="/multiplayer?intent=quick-match" variant="primary" size="lg" icon="bolt">
            Quick match
          </Button>
        </div>
      </header>

      {rooms.isPending && !rooms.data ? (
        <div className="hub-room-grid" aria-hidden="true">
          {Array.from({ length: SHOWN }, (_, i) => (
            <Skeleton key={i} height={232} radius={16} />
          ))}
        </div>
      ) : rooms.isError && !rooms.data ? (
        <ErrorState compact title="Rooms did not load" description={null} onRetry={() => rooms.refetch()} />
      ) : waiting === 0 ? (
        <EmptyState
          compact
          icon="swords"
          title="No open rooms"
          action={
            <Button as={Link} to="/multiplayer?intent=create" variant="secondary" size="md" icon="plus">
              Create room
            </Button>
          }
        />
      ) : (
        <div className="hub-room-grid">
          {list.slice(0, SHOWN).map((room) => (
            <RoomCard key={room.roomId} room={room} byId={byId} me={user.username} now={now} />
          ))}
        </div>
      )}
      {waiting > SHOWN && (
        <div className="hub-rooms-more">
          <Button as={Link} to="/multiplayer" variant="ghost" size="sm" iconRight="chevronRight">
            All {waiting} rooms
          </Button>
        </div>
      )}
    </Panel>
  );
};

export default LiveRooms;
