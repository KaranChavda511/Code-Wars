import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Flag, Send, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import API from '../../services/api.js';
import { notifyError } from '../../services/errors.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useChallenges } from '../../contexts/ChallengeContext.jsx';
import { useSocket } from '../../contexts/SocketContext.jsx';
import ChallengeEditor from '../Challenges/ChallengeEditor.jsx';
import ProblemPanel from '../Challenges/ProblemPanel.jsx';
import Workspace from '../Challenges/Workspace.jsx';
import RankBadge from '../Leaderboard/RankBadge.jsx';
import Icon from '../Shared/Icon.jsx';
import LoadingSpinner from '../Shared/LoadingSpinner.jsx';
import PageState from '../Shared/PageState.jsx';
import { ToastIcon } from '../ui/sonner.jsx';
import Tooltip from '../ui/tooltip.jsx';
import CountdownRing from './CountdownRing.jsx';
import PlayerList from './PlayerList.jsx';
import {
  MAX_PLAYERS,
  formatRoundResults,
  getCurrentChallengeId,
  getFinalStandings,
  getPlayerStandings,
  getSecondsLeft,
  refId,
} from './gameState.js';
import './GameRoom.css';

// Every room event just re-reads the room from the server instead of patching local state.
const REFRESH_EVENTS = ['playerJoined', 'gameStarted', 'solutionSubmitted', 'challengeEnded', 'nextChallenge', 'gameCompleted'];

const GameRoom = () => {
  const { roomId } = useParams();
  const [room, setRoom] = useState(null);
  // 'forbidden' (not a player of this room) | 'missing' | 'failed'
  const [loadError, setLoadError] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [now, setNow] = useState(Date.now);
  const [isStarting, setIsStarting] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const socket = useSocket();
  const { user } = useAuth();
  const userId = user?.id ?? user?._id;
  const { challenges } = useChallenges();

  // Room loads can overlap (several events at once); only the newest response is applied.
  const latestLoad = useRef(0);

  const loadRoom = useCallback(() => {
    const loadId = ++latestLoad.current;
    return API.get(`/multiplayer/room/${roomId}`).then(
      ({ data }) => {
        if (loadId !== latestLoad.current) return;
        setRoom(data);
        setLoadError(null);
      },
      (error) => {
        if (loadId !== latestLoad.current) return;
        const status = error?.response?.status;
        if (status === 403) setLoadError('forbidden');
        else if (status === 404) setLoadError('missing');
        else {
          setLoadError('failed');
          notifyError(error, 'Failed to load room');
        }
      }
    );
  }, [roomId]);

  useEffect(() => {
    loadRoom();
    return () => {
      latestLoad.current += 1; // drop responses that arrive after unmount
    };
  }, [loadRoom]);

  // Server events. Handlers are removed by reference so other listeners on the shared socket survive.
  useEffect(() => {
    if (!socket) return;

    // The socket may still be in a room visited earlier; events that name a room must name this one.
    const isOtherRoom = (payload) => Boolean(payload?.roomId) && payload.roomId !== roomId;
    const refresh = (payload) => {
      if (!isOtherRoom(payload)) loadRoom();
    };
    const onPlayerJoined = (payload) => {
      if (!isOtherRoom(payload) && payload?.username) toast(`${payload.username} joined the room`, { icon: <ToastIcon icon={UserPlus} /> });
    };
    const onSolutionSubmitted = (payload) => {
      if (!isOtherRoom(payload) && payload?.username) toast(`${payload.username} submitted a solution`, { icon: <ToastIcon icon={Send} /> });
    };
    const onGameStarted = (payload) => {
      if (!isOtherRoom(payload)) toast.success('Game started', { description: 'Round 1 is live. Solve it before the timer runs out.' });
    };
    const onChallengeEnded = (payload) => {
      if (!isOtherRoom(payload)) toast('Round over', { description: 'Rankings for this round are ready.', icon: <ToastIcon icon={Flag} /> });
    };
    const onGameCompleted = (payload) => {
      if (!isOtherRoom(payload)) toast.success('Game finished', { description: 'Final standings are below.' });
    };
    const onGameError = (payload) => toast.error(payload?.message || 'Game error');
    const handlers = [
      ...REFRESH_EVENTS.map((event) => [event, refresh]),
      ['playerJoined', onPlayerJoined],
      ['solutionSubmitted', onSolutionSubmitted],
      ['gameStarted', onGameStarted],
      ['challengeEnded', onChallengeEnded],
      ['gameCompleted', onGameCompleted],
      ['gameError', onGameError],
      // Missed events while disconnected: catch up on reconnect.
      ['connect', refresh],
    ];

    for (const [event, handler] of handlers) socket.on(event, handler);
    return () => {
      for (const [event, handler] of handlers) socket.off(event, handler);
    };
  }, [socket, loadRoom, roomId]);

  // Subscribe to the room's broadcasts once the server confirms we are a player, and again after
  // every reconnect (a new connection has left all socket rooms).
  const isMember = Boolean(room);
  useEffect(() => {
    if (!socket || !isMember) return;
    const joinRoom = () => socket.emit('mpJoinRoom', { roomId });
    // Emitting while disconnected would be buffered and then sent twice (here and on connect).
    if (socket.connected) joinRoom();
    socket.on('connect', joinRoom);
    return () => {
      socket.off('connect', joinRoom);
    };
  }, [socket, isMember, roomId]);

  const status = room?.status;
  const currentChallengeId = status === 'active' ? getCurrentChallengeId(room) : null;

  // The current challenge's statement (public test cases only). Not fetched before the start.
  useEffect(() => {
    if (!currentChallengeId) return;
    let ignore = false;
    API.get(`/challenges/${currentChallengeId}`)
      .then(({ data }) => {
        if (!ignore) setChallenge(data);
      })
      .catch((error) => {
        if (!ignore) notifyError(error, 'Failed to load challenge');
      });
    return () => {
      ignore = true;
    };
  }, [currentChallengeId]);

  // A stale challenge (previous round) is never shown while the next one loads.
  const currentChallenge = challenge && refId(challenge) === currentChallengeId ? challenge : null;

  // One ticking clock while a round runs.
  useEffect(() => {
    if (status !== 'active') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [status]);

  const timeLeft = room ? getSecondsLeft(room.challengeStartTime, room.timerDuration, now) : 0;
  // After the clock hits 0 the server waits for late submissions to finish grading (~20 s)
  // before it announces the round result, so say so instead of looking frozen.
  const isGrading = status === 'active' && timeLeft === 0;

  const standings = useMemo(
    () => getPlayerStandings(room?.players, currentChallengeId),
    [room?.players, currentChallengeId]
  );
  const challengeTitles = useMemo(
    () => Object.fromEntries(challenges.map((c) => [c._id, c.title])),
    [challenges]
  );
  const rounds = useMemo(
    () => formatRoundResults(room?.results, room?.players, challengeTitles),
    [room?.results, room?.players, challengeTitles]
  );
  const finalStandings = useMemo(
    () => (status === 'completed' ? getFinalStandings(room?.results, room?.players) : []),
    [status, room?.results, room?.players]
  );

  const ownerId = refId(room?.owner);
  const isOwner = Boolean(userId) && ownerId === String(userId);
  const hasSubmitted = standings.some((p) => p.id === String(userId) && p.currentStatus !== 'pending');

  const handleJoin = async () => {
    setIsJoining(true);
    try {
      await API.post(`/multiplayer/room/${roomId}/join`);
      await loadRoom();
    } catch (error) {
      notifyError(error, 'Failed to join room');
    } finally {
      setIsJoining(false);
    }
  };

  const handleStartGame = async () => {
    setIsStarting(true);
    try {
      // The server starts the round timer and tells every player (gameStarted).
      await API.post(`/multiplayer/room/${roomId}/start`);
      await loadRoom();
    } catch (error) {
      notifyError(error, 'Failed to start game');
    } finally {
      setIsStarting(false);
    }
  };

  /** Graded by the room; the editor shows the returned verdict in its console. */
  const handleSubmit = async (code) => {
    try {
      const { data } = await API.post('/multiplayer/submit', { roomId, code });
      // The server announces the submission to the room (solutionSubmitted).
      await loadRoom();
      return data?.result ?? null;
    } catch (error) {
      notifyError(error, 'Submission failed');
      return null;
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Invite link copied', { description: 'Anyone with the link can join while the room is open.' });
    } catch {
      toast.error('Could not copy the link', { description: 'Copy it from the address bar instead.' });
    }
  };

  const backLink = (
    <Link to="/multiplayer" className="back-link">
      <Icon name="arrowLeft" />
      Lobby
    </Link>
  );

  if (loadError === 'forbidden') {
    return (
      <div className="page">
        <PageState
          icon="users"
          title="You're not in this room yet"
          actions={
            <>
              <button type="button" onClick={handleJoin} disabled={isJoining} className="btn btn-primary">
                {isJoining && <span className="spinner spinner-sm" aria-hidden="true" />}
                {isJoining ? 'Joining…' : 'Join room'}
              </button>
              <Link to="/multiplayer" className="btn btn-secondary">
                Back to the lobby
              </Link>
            </>
          }
        >
          Join to see the players and play when the host starts. Rooms hold up to {MAX_PLAYERS} players.
        </PageState>
      </div>
    );
  }
  if (loadError === 'missing' || (loadError && !room)) {
    return (
      <div className="page">
        <PageState
          illustration={loadError === 'missing' ? 'notFound' : 'error'}
          tone={loadError === 'missing' ? 'default' : 'error'}
          title={loadError === 'missing' ? 'This room no longer exists' : "Couldn't load this room"}
          actions={
            <>
              {loadError !== 'missing' && (
                <button type="button" className="btn btn-primary" onClick={loadRoom}>
                  <Icon name="refresh" />
                  Try again
                </button>
              )}
              <Link to="/multiplayer" className={`btn ${loadError === 'missing' ? 'btn-primary' : 'btn-secondary'}`}>
                Back to the lobby
              </Link>
            </>
          }
        >
          {loadError === 'missing' ? 'It may have finished or been closed by its host.' : 'Check your connection, then retry.'}
        </PageState>
      </div>
    );
  }
  if (!room) return <LoadingSpinner label="Loading room…" />;

  const challengeCount = room.challenges.length;

  /* ── Active round: the workspace with a game bar on top ── */
  if (status === 'active') {
    const gameBar = (
      <div className="game-bar">
        <div className="game-bar-left">
          {backLink}
          <span className="game-bar-divider" aria-hidden="true" />
          <h1 className="game-bar-title">{room.roomName}</h1>
          <span className="badge badge-brand tabular">
            Round {room.currentChallengeIndex + 1} of {challengeCount}
          </span>
        </div>
        <PlayerList standings={standings} showStatus ownerId={ownerId} youId={userId} variant="strip" />
        <CountdownRing secondsLeft={timeLeft} total={room.timerDuration} />
      </div>
    );

    if (!currentChallenge) {
      return (
        <div className="workspace has-header">
          {gameBar}
          <LoadingSpinner label="Loading this round's challenge…" />
        </div>
      );
    }

    return (
      <Workspace
        header={gameBar}
        problem={<ProblemPanel challenge={currentChallenge} />}
        editor={
          <div className="game-editor">
            {/* Keyed so the editor resets its code when the round moves on. */}
            <ChallengeEditor
              key={currentChallenge._id}
              challenge={currentChallenge}
              onSubmit={handleSubmit}
              submitDisabled={hasSubmitted || isGrading}
              submitDisabledReason={isGrading ? "Time's up for this round" : 'You already submitted this round'}
            />
            {isGrading && (
              <div className="round-over" role="status" aria-live="polite">
                <span className="round-over-card">
                  <span className="spinner" aria-hidden="true" />
                  <span>
                    <strong>Time's up — waiting for results…</strong>
                    <span className="round-over-sub">Late submissions are still being graded. This takes about 20 seconds.</span>
                  </span>
                </span>
              </div>
            )}
          </div>
        }
      />
    );
  }

  /* ── Waiting room and final results ── */
  const tooFewPlayers = room.players.length < 2;

  return (
    <div className="page game-page">
      <header className="page-header">
        <div>
          {backLink}
          <h1 className="page-title game-title">{room.roomName}</h1>
          <p className="page-subtitle">
            {status === 'waiting'
              ? `${challengeCount} challenge${challengeCount === 1 ? '' : 's'} · ${room.timerDuration}s per round · ${room.players.length}/${MAX_PLAYERS} players`
              : `Game finished · ${challengeCount} round${challengeCount === 1 ? '' : 's'}`}
          </p>
        </div>
        {status === 'waiting' && (
          <div className="page-actions">
            <button type="button" className="btn btn-secondary" onClick={handleCopyLink}>
              <Icon name="copy" />
              Copy invite link
            </button>
            {isOwner && (
              <Tooltip content={tooFewPlayers ? 'At least 2 players are needed to start' : ''} wrap={tooFewPlayers}>
                <button
                  type="button"
                  onClick={handleStartGame}
                  disabled={isStarting || tooFewPlayers}
                  className="btn btn-primary"
                >
                  {isStarting ? <span className="spinner spinner-sm" aria-hidden="true" /> : <Icon name="play" />}
                  {isStarting ? 'Starting…' : 'Start game'}
                </button>
              </Tooltip>
            )}
          </div>
        )}
        {status === 'completed' && (
          <div className="page-actions">
            <Link to="/multiplayer" className="btn btn-primary">
              Play another room
            </Link>
          </div>
        )}
      </header>

      <div className="game-grid">
        <section className="panel" aria-labelledby="players-title">
          <div className="panel-header">
            <h2 id="players-title" className="panel-title">
              {status === 'completed' ? 'Final standings' : 'Players'}
            </h2>
            <span className="panel-meta tabular">
              {room.players.length}/{MAX_PLAYERS}
            </span>
          </div>
          {status === 'completed' ? (
            <ol className="final-list">
              {finalStandings.map((player, index) => (
                <li key={player.userId} className={`final-row${player.userId === String(userId) ? ' is-you' : ''}`}>
                  <RankBadge rank={index + 1} />
                  <span className="avatar avatar-sm" aria-hidden="true">
                    {player.username?.[0] ?? '?'}
                  </span>
                  <span className="final-name">{player.username}</span>
                  <span className="final-solved tabular">
                    {player.solved} of {challengeCount} solved
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <PlayerList standings={standings} ownerId={ownerId} youId={userId} />
          )}
        </section>

        {status === 'waiting' ? (
          <section className="panel waiting-panel" aria-live="polite">
            <div className="panel-body">
              <h2 className="panel-title">
                {isOwner
                  ? tooFewPlayers
                    ? 'Waiting for a second player'
                    : 'Everyone ready? Start when you are.'
                  : `Waiting for ${room.owner?.username ?? 'the host'} to start`}
              </h2>
              <p className="waiting-text">
                {isOwner
                  ? tooFewPlayers
                    ? 'Share the invite link. The game can start as soon as one more player joins.'
                    : `Each round lasts ${room.timerDuration} seconds. Everyone gets the same challenge at the same time.`
                  : 'This page updates by itself when the game starts. Keep it open.'}
              </p>
              <ul className="waiting-facts">
                <li>
                  <Icon name="list" />
                  {challengeCount} challenge{challengeCount === 1 ? '' : 's'}, one per round
                </li>
                <li>
                  <Icon name="timer" />
                  {room.timerDuration} seconds per round
                </li>
                <li>
                  <Icon name="trophy" />
                  Each round is ranked by who solves it first
                </li>
              </ul>
            </div>
          </section>
        ) : (
          <section className="panel" aria-labelledby="rounds-title">
            <div className="panel-header">
              <h2 id="rounds-title" className="panel-title">
                Round by round
              </h2>
            </div>
            {rounds.length === 0 ? (
              <PageState compact icon="list" title="No round results">
                Nobody finished a round in this game.
              </PageState>
            ) : (
              <ol className="round-list">
                {rounds.map((round, index) => (
                  <li key={round.challengeId} className="round-item">
                    <span className="round-number tabular">Round {index + 1}</span>
                    <span className="round-title">{round.title}</span>
                    {round.rankings.length === 0 ? (
                      <span className="round-none">Nobody solved it</span>
                    ) : (
                      <ol className="round-rankings">
                        {round.rankings.map((r, place) => (
                          <li key={r.userId}>
                            <RankBadge rank={place + 1} />
                            {r.username}
                          </li>
                        ))}
                      </ol>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default GameRoom;
