import { useEffect, useState } from 'react';
import useScrollMemory from '../../hooks/useScrollMemory.js';
import { shortDay } from '../../utils/ladder.js';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip, DifficultyPips } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Card, InteractiveCard, Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { EmptyState, ErrorState } from '../ui/states.jsx';
import { MAX_PLAYERS, isRoomMember } from './gameState.js';
import { isRoomFull, waitedFor } from './lobbyFlow.js';

/** The current time, refreshed every minute (for "waiting 12 min"). */
const useMinuteClock = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

const Seats = ({ names, me, size = 28 }) => (
  <div className="mp-seats" aria-label={`${names.length} of ${MAX_PLAYERS} seats taken`}>
    {Array.from({ length: MAX_PLAYERS }, (_, i) =>
      names[i] ? (
        <Avatar key={`${names[i]}-${i}`} name={names[i]} size={size} me={names[i] === me} title={names[i]} />
      ) : (
        <span key={`open-${i}`} className="mp-seat-open" style={/** @type {any} */ ({ '--size': `${size}px` })} title="Open seat">
          <Icon name="plus" />
        </span>
      )
    )}
  </div>
);

/**
 * One open room: name, host and wait, its rounds, the seats, and Join on the trailing edge. The
 * whole card joins; a full room is a plain card.
 */
const RoomRow = ({ room, byId, me, userId, now, busy, onJoin }) => {
  const names = room.playerNames ?? [];
  const member = isRoomMember(room, userId);
  const full = !member && isRoomFull(room);
  const joining = busy === `join:${room.roomId}`;
  const rounds = room.challenges ?? [];
  const body = (
    <>
      <div className="mp-room-main">
        <h3 title={room.roomName}>{room.roomName}</h3>
        <p>
          Host <b>{room.host ?? names[0] ?? 'unknown'}</b> · waiting {waitedFor(room.createdAt, now)} · {rounds.length}{' '}
          {rounds.length === 1 ? 'round' : 'rounds'}
        </p>
        <ul className="mp-room-rounds">
          {rounds.map((id, i) => {
            const c = byId.get(String(id));
            return (
              <li key={`${id}-${i}`} title={c?.title}>
                <span className="mp-rn">R{i + 1}</span>
                <span className="mp-rt">{c?.title ?? 'Challenge'}</span>
                {c && <DifficultyPips difficulty={c.difficulty ?? 'Easy'} />}
              </li>
            );
          })}
        </ul>
      </div>
      <Seats names={names} me={me} />
      <div className="mp-room-cta">
        {full ? (
          <Chip tone="neutral" icon="lock">
            Full
          </Chip>
        ) : (
          <span className={`btn btn-md ${member ? 'btn-live' : 'btn-tonal'} mp-fake-btn`} aria-hidden="true">
            {joining ? <span className="btn-spinner" /> : null}
            {member ? 'Open' : 'Join'}
            {!joining && <Icon name="arrowRight" />}
          </span>
        )}
      </div>
    </>
  );

  if (full) {
    return (
      <Card as="article" className="mp-room" aria-label={`${room.roomName}, full`}>
        {body}
      </Card>
    );
  }
  return (
    <InteractiveCard
      as="div"
      tone="live"
      className="mp-room"
      data-room={room.roomId}
      aria-label={`${member ? 'Open' : 'Join'} ${room.roomName}, ${names.length} of ${MAX_PLAYERS} players`}
      aria-busy={joining || undefined}
      onClick={() => {
        if (!busy) onJoin(room);
      }}
    >
      {body}
    </InteractiveCard>
  );
};

/**
 * The lobby's lead panel: open rooms (fullest first) as cards, with Quick match as the page's one
 * lime action.
 */
export const OpenRoomsPanel = ({ rooms, byId, me, userId, busy, onJoin, onQuickMatch }) => {
  const now = useMinuteClock();
  const list = rooms.data ?? [];
  const count = list.length;
  return (
    <Panel className="mp-panel mp-open" aria-labelledby="mp-open-title">
      <header className="mp-lead-head">
        <div className="mp-lead-id">
          <span className="ui-kicker mp-live">
            <span className="mp-live-dot" aria-hidden="true" />
            Lobby
          </span>
          <h1 className="mp-display" id="mp-open-title">
            Open rooms
          </h1>
          <p className="mp-meta">
            {rooms.isPending && !rooms.data ? 'Checking rooms' : `${count} ${count === 1 ? 'room' : 'rooms'} waiting`} · up to {MAX_PLAYERS} players
          </p>
        </div>
        <Button variant="primary" size="lg" icon="bolt" loading={busy === 'quick-match'} disabled={Boolean(busy) && busy !== 'quick-match'} onClick={onQuickMatch}>
          Quick match
        </Button>
      </header>
      {rooms.isPending && !rooms.data ? (
        <div className="mp-room-list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={104} radius={14} />
          ))}
        </div>
      ) : rooms.isError && !rooms.data ? (
        <ErrorState compact title="Rooms did not load" description={null} onRetry={() => rooms.refetch()} />
      ) : count === 0 ? (
        <EmptyState compact icon="swords" title="No open rooms" description="Start one with Quick match or the form." />
      ) : (
        <div className="mp-room-list">
          {list.map((room) => (
            <RoomRow key={room.roomId} room={room} byId={byId} me={me} userId={userId} now={now} busy={busy} onJoin={onJoin} />
          ))}
        </div>
      )}
    </Panel>
  );
};

/** Recently finished battles with each round's winner (yours in lime). Scrolls inside. */
export const FinishedRoomsPanel = ({ recent, me }) => {
  const rooms = recent.data ?? [];
  const listRef = useScrollMemory('lobby-finished', { ready: Boolean(recent.data) });
  return (
    <Panel className="mp-panel mp-done" aria-labelledby="mp-done-title">
      <PanelHeader id="mp-done-title" title="Recently finished" subtitle={rooms.length ? `${rooms.length} battles · round winners` : null} />
      {recent.isPending && !recent.data ? (
        <div className="mp-done-list" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={60} radius={10} />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <EmptyState compact icon="trophy" title="No finished battles yet" />
      ) : (
        <div className="mp-done-scroll" ref={listRef}>
          <ol className="mp-done-list">
            {rooms.map((r) => {
              const mine = (r.players ?? []).includes(me);
              return (
                <li key={r.roomId} className="mp-battle">
                  <div className="mp-battle-top">
                    <b title={r.roomName}>{r.roomName}</b>
                    {mine && (
                      <Chip tone="live" size="sm">
                        You played
                      </Chip>
                    )}
                    <span className="mp-battle-meta tabular" title={(r.players ?? []).join(', ')}>
                      <Icon name="users" />
                      {(r.players ?? []).length} · {shortDay(r.date)}
                    </span>
                  </div>
                  <div className="mp-wchips">
                    {(r.rounds ?? []).map((x, i) => (
                      <span key={i} className="mp-wchip" data-me={x.winner === me || undefined} data-none={!x.winner || undefined} title={x.challenge ?? undefined}>
                        <span className="mp-rn">R{i + 1}</span>
                        {x.winner ? (
                          <>
                            <Icon name="crown" />
                            {x.winner === me ? 'You' : x.winner}
                          </>
                        ) : (
                          'No winner'
                        )}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Panel>
  );
};

/** "Resume your game": you are in a waiting or live room. */
export const ResumeBanner = ({ room, onResume }) => {
  const live = room.status === 'active';
  return (
    <Panel className="mp-resume" aria-label="Resume your game">
      <span className="mp-resume-icon" aria-hidden="true">
        <Icon name="swords" />
      </span>
      <div className="mp-resume-text">
        <b>Resume your game</b>
        <span>
          {room.roomName} · {live ? 'live now' : 'waiting to start'}
        </span>
      </div>
      <Button variant="live" size="md" iconRight="arrowRight" onClick={onResume}>
        {live ? 'Back to the battle' : 'Back to the room'}
      </Button>
    </Panel>
  );
};
