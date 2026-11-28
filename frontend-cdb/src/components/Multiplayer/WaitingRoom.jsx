import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { queryKeys } from '../../hooks/queries.js';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import { getDifficulty } from '../../utils/challenge.js';
import { usePaletteActions } from '../CommandPalette/PaletteContext.jsx';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip, DifficultyChip } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Tooltip from '../ui/tooltip.jsx';
import { MAX_PLAYERS, refId } from './gameState.js';

/** The invite link: the lobby's join flow for this room (it handles "you're in another room"). */
const inviteUrl = (roomId) => `${window.location.origin}/multiplayer?room=${encodeURIComponent(roomId)}`;

/**
 * Waiting room: the seats (host badge, you), the rounds, the invite link, and Start for the host
 * (disabled with its reason until 2 players are in). Leave goes through the room's leave guard.
 * @param {{ room: any, view: NonNullable<ReturnType<typeof import('./gameState.js').getRoomView>>, userId: string | null }} props
 */
const WaitingRoom = ({ room, view, userId }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { challenges } = useChallenges();
  const byId = useMemo(() => new Map(challenges.map((c) => [String(c._id), c])), [challenges]);
  const [starting, setStarting] = useState(false);
  const ownerId = refId(room.owner);
  const hostName = room.owner?.username ?? room.players.find((p) => refId(p.user) === ownerId)?.user?.username ?? 'the host';
  const players = room.players ?? [];
  const rounds = room.challenges ?? [];

  const start = useCallback(async () => {
    if (view.startBlocker || starting) return;
    setStarting(true);
    try {
      // The server starts the round clock and tells every player (gameStarted).
      await API.post(`/multiplayer/room/${room.roomId}/start`);
      queryClient.invalidateQueries({ queryKey: queryKeys.room(room.roomId, userId) });
    } catch (error) {
      if (!error?.handled) toast.error('Could not start the game', { description: getErrorMessage(error, 'Try again in a moment.') });
      queryClient.invalidateQueries({ queryKey: queryKeys.room(room.roomId, userId) });
    } finally {
      setStarting(false);
    }
  }, [view.startBlocker, starting, room.roomId, queryClient, userId]);

  const copyInvite = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl(room.roomId));
      toast.success('Invite link copied', { description: 'It opens this room in the lobby.' });
    } catch {
      toast.error('Could not copy the link', { description: 'Copy it from the Rounds panel instead.' });
    }
  }, [room.roomId]);

  const leave = useCallback(() => navigate('/multiplayer'), [navigate]);

  usePaletteActions(
    [
      ...(view.isHost ? [{ id: 'room-start', label: 'Start the game', sub: room.roomName, icon: 'play', keywords: 'begin battle go', run: start, disabled: Boolean(view.startBlocker), disabledReason: view.startBlocker }] : []),
      { id: 'room-invite', label: 'Copy invite link', sub: room.roomName, icon: 'copy', keywords: 'share friends link', run: copyInvite },
      { id: 'room-leave', label: 'Leave the room', sub: view.isHost ? (view.alone ? 'Closes it' : 'Hands over the host') : room.roomName, icon: 'logout', keywords: 'exit quit', run: leave },
    ],
    { context: room.roomName }
  );

  const seats = Array.from({ length: MAX_PLAYERS }, (_, i) => players[i] ?? null);

  return (
    <div className="mp-room-page">
      <Panel className="mp-panel mp-wait" aria-labelledby="mp-wait-title">
        <header className="mp-lead-head">
          <div className="mp-lead-id">
            <span className="ui-kicker mp-live">
              <span className="mp-live-dot" aria-hidden="true" />
              Waiting room
            </span>
            <h1 className="mp-display" id="mp-wait-title" title={room.roomName}>
              {room.roomName}
            </h1>
            <p className="mp-meta">
              <span className="tabular">
                {players.length}/{MAX_PLAYERS}
              </span>{' '}
              players · {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'} of {room.timerDuration} s
            </p>
          </div>
          <div className="mp-lead-cta">
            <Button variant="secondary" size="lg" icon="logout" onClick={leave}>
              Leave
            </Button>
            {view.isHost ? (
              <Tooltip content={view.startBlocker} wrap={Boolean(view.startBlocker)}>
                <Button variant="primary" size="lg" icon="play" onClick={start} loading={starting} disabled={Boolean(view.startBlocker)}>
                  Start game
                </Button>
              </Tooltip>
            ) : (
              <span className="mp-waiting-host">
                <span className="ui-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {hostName} starts it
              </span>
            )}
          </div>
        </header>

        <ul className="mp-seat-grid" aria-label="Seats">
          {seats.map((p, i) => {
            if (!p) {
              return (
                <li key={`open-${i}`} className="mp-seat" data-open>
                  <span className="mp-seat-plus" aria-hidden="true">
                    <Icon name="plus" />
                  </span>
                  <b>Open seat</b>
                  <span className="mp-seat-sub">Share the link</span>
                </li>
              );
            }
            const id = refId(p.user);
            const isMe = id === userId;
            const isHost = id === ownerId;
            return (
              <li key={id} className="mp-seat" data-me={isMe || undefined}>
                <Avatar name={p.user?.username ?? '?'} size={52} me={isMe} />
                <b title={p.user?.username}>{isMe ? 'You' : p.user?.username ?? 'Unknown'}</b>
                {isHost ? (
                  <Chip tone="warn" size="sm" icon="crown">
                    Host
                  </Chip>
                ) : (
                  <span className="mp-seat-sub">Ready</span>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel className="mp-panel mp-wait-side" aria-labelledby="mp-rounds-title">
        <PanelHeader id="mp-rounds-title" title="Rounds" subtitle={`${room.timerDuration} s each · fastest correct wins`} />
        <ol className="mp-round-list">
          {rounds.map((id, i) => {
            const c = byId.get(refId(id));
            return (
              <li key={`${refId(id)}-${i}`}>
                <span className="mp-rn">R{i + 1}</span>
                <span className="mp-rt" title={c?.title}>
                  {c?.title ?? 'Challenge'}
                </span>
                {c && <DifficultyChip difficulty={getDifficulty(c)} size="sm" />}
              </li>
            );
          })}
        </ol>
        <div className="mp-invite">
          <span className="field-label" id="mp-invite-label">
            Invite link
          </span>
          <div className="mp-invite-row">
            <code aria-labelledby="mp-invite-label" title={inviteUrl(room.roomId)}>
              {inviteUrl(room.roomId).replace(/^https?:\/\//, '')}
            </code>
            <Button variant="secondary" size="md" icon="copy" onClick={copyInvite}>
              Copy
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
};

export default WaitingRoom;
