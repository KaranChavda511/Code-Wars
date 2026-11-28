import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { queryKeys } from '../../hooks/queries.js';
import useChallengeQuery from '../../hooks/useChallengeQuery.js';
import API from '../../services/api.js';
import { getErrorMessage } from '../../services/errors.js';
import { getDifficulty } from '../../utils/challenge.js';
import { usePaletteActions } from '../CommandPalette/PaletteContext.jsx';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { DifficultyChip } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { useConfirm } from '../ui/confirm.jsx';
import Skeleton from '../ui/skeleton.jsx';
import Tooltip from '../ui/tooltip.jsx';
import { ChallengeWorkspace } from '../Workspace/index.js';
import { MAX_PLAYERS, formatClock, getBattlePlayers, getLastRound, getTimerPhase } from './gameState.js';

const SUBMIT_CONFIRM = {
  title: 'Submit your final answer?',
  description: 'You get one submission per round.',
  confirmLabel: 'Submit',
  cancelLabel: 'Keep editing',
  tone: /** @type {const} */ ('live'),
  icon: 'send',
};

const Sep = () => <span className="ws-vsep" aria-hidden="true" />;

/** A clock that ticks every second. */
const useNow = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

const RING_R = 16;
const RING_C = 2 * Math.PI * RING_R;

/** The round countdown: a ring (violet, amber at 30 s, red and pulsing in the last 10 s) and the clock. */
const BattleTimer = ({ timer }) => {
  const grading = timer.phase === 'grading';
  return (
    <div className="mp-timer" data-phase={timer.phase} role="timer" aria-label={grading ? 'Time is up, grading' : `${formatClock(timer.secondsLeft)} left in this round`}>
      <svg className="mp-ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle className="mp-ring-track" cx="20" cy="20" r={RING_R} />
        <circle className="mp-ring-bar" cx="20" cy="20" r={RING_R} strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - timer.progress)} transform="rotate(-90 20 20)" />
      </svg>
      <div className="ws-stat mp-timer-stat">
        <span>{grading ? 'Time is up' : 'Round ends in'}</span>
        <b className="tabular">{grading ? 'Grading' : formatClock(timer.secondsLeft)}</b>
      </div>
    </div>
  );
};

const STATUS = {
  solving: { label: 'Solving', icon: null },
  submitted: { label: 'Grading', icon: null },
  solved: { label: 'Solved', icon: 'check' },
  failed: { label: 'Failed', icon: 'x' },
  left: { label: 'Left', icon: 'logout' },
};

const StatusTag = ({ status }) => {
  const meta = STATUS[status] ?? STATUS.solving;
  return (
    <span className="mp-st" data-status={status}>
      {meta.icon ? (
        <Icon name={meta.icon} />
      ) : (
        <span className="ui-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
      {meta.label}
    </span>
  );
};

/** Who is in the round and how each stands, plus the last round's winner (or the rule). */
const BattleStrip = ({ players, lastRound }) => (
  <div className="mp-strip" aria-label="Players this round">
    <span className="ui-kicker mp-strip-kicker">
      Players <span className="tabular">{players.length}/{MAX_PLAYERS}</span>
    </span>
    <ul className="mp-pchips">
      {players.map((p) => (
        <li key={p.id} className="mp-pchip" data-me={p.isMe || undefined} data-status={p.status}>
          <Avatar name={p.username} size={30} me={p.isMe} />
          <span className="mp-pchip-name" title={p.username}>
            {p.isMe ? 'You' : p.username}
          </span>
          <StatusTag status={p.status} />
        </li>
      ))}
    </ul>
    <span className="mp-strip-end">
      {lastRound ? (
        <>
          <span className="mp-rn">R{lastRound.round}</span>
          {lastRound.winner ? (
            <>
              <Icon name="crown" />
              <b>{lastRound.isMe ? 'You' : lastRound.winner}</b> won
            </>
          ) : (
            'No winner'
          )}
        </>
      ) : (
        <>
          Fastest correct submit <b>wins the round</b>
        </>
      )}
    </span>
  </div>
);

/** Over the editor once the clock hits 0: late submits are still graded before results. */
const GradingOverlay = ({ timer, myStatus }) => (
  <div className="mp-overlay" role="status" aria-live="polite">
    <div className="mp-overlay-card">
      <span className="mp-overlay-icon" aria-hidden="true">
        <Icon name="hourglass" />
      </span>
      <b>Time's up, grading…</b>
      <span className="tabular">{timer.gradingLeft > 0 ? `Results in ${timer.gradingLeft} s` : 'Results any moment'}</span>
      <span className="mp-overlay-mine" data-status={myStatus}>
        {myStatus === 'solved' ? 'Your answer passed' : myStatus === 'failed' ? 'Your answer failed' : myStatus === 'submitted' ? 'Your answer is being graded' : 'No answer from you this round'}
      </span>
    </div>
  </div>
);

/**
 * A live round: the solo workspace (same problem tabs, editor and results panel) with the battle
 * toolbar (round, countdown, extra time), the player strip, the one-submission confirm and the
 * "Time's up, grading…" layer. The workspace remounts per round (keyed by challenge).
 * @param {{ room: any, view: NonNullable<ReturnType<typeof import('./gameState.js').getRoomView>>, userId: string | null }} props
 */
const BattleRoom = ({ room, view, userId }) => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const now = useNow();
  const challengeQuery = useChallengeQuery(view.currentChallengeId ?? undefined);
  const challenge = challengeQuery.data ?? null;
  const [pendingRound, setPendingRound] = useState(/** @type {number | null} */ (null));

  const timer = getTimerPhase({ challengeStartTime: room.challengeStartTime, timerDuration: room.timerDuration, now });
  const grading = timer.phase === 'grading';
  const pending = pendingRound === view.round;
  const players = useMemo(
    () => getBattlePlayers(room.players, view.currentChallengeId, { meId: userId, pendingFor: pending ? userId : null }),
    [room.players, view.currentChallengeId, userId, pending]
  );
  const myStatus = players.find((p) => p.isMe)?.status ?? 'solving';
  const last = getLastRound(room.results, room.players);
  const lastRound = last ? { ...last, isMe: last.winnerId === userId } : null;

  const submitDisabledReason = view.hasSubmitted ? 'One submission per round. Yours is in' : grading ? "Time's up for this round" : '';

  const onSubmit = useCallback(
    async (code) => {
      if (!(await confirm(SUBMIT_CONFIRM))) return null;
      const round = view.round;
      setPendingRound(round);
      try {
        const { data } = await API.post('/multiplayer/submit', { roomId: room.roomId, code });
        const result = data?.result ?? null;
        if (result) {
          toast[result.success ? 'success' : 'error'](result.success ? 'Correct' : 'Not quite', {
            description: `${result.passedCount ?? 0} of ${result.totalTests ?? 0} tests pass. That was your answer for round ${round}.`,
          });
        }
        return result;
      } catch (error) {
        if (!error?.handled) toast.error('Submission not counted', { description: getErrorMessage(error, 'Try again in a moment.') });
        return null;
      } finally {
        setPendingRound(null);
        queryClient.invalidateQueries({ queryKey: queryKeys.room(room.roomId, userId) });
      }
    },
    [confirm, view.round, room.roomId, queryClient, userId]
  );

  const leave = useCallback(() => navigate('/multiplayer'), [navigate]);
  usePaletteActions([{ id: 'battle-leave', label: 'Leave the battle', sub: 'You forfeit this game', icon: 'logout', keywords: 'quit forfeit exit', run: leave }], { context: room.roomName });

  const powerUps = user?.powerUps ?? 0;
  const toolbar = (
    <>
      <Tooltip content="Leave the battle">
        <Button variant="ghost" size="md" iconOnly icon="logout" aria-label="Leave the battle" onClick={leave} />
      </Tooltip>
      <Sep />
      <div className="ws-cap">
        <b title={room.roomName}>{room.roomName}</b>
        <span>
          Round {view.round} of {view.rounds}
          {challenge ? ` · ${challenge.title}` : ''}
        </span>
      </div>
      {challenge && <DifficultyChip difficulty={getDifficulty(challenge)} />}
      <span className="ws-sp" />
      <BattleTimer timer={timer} />
      <Sep />
      <Tooltip content="Rounds share one server clock, so extra time is off in battles" wrap>
        <Button variant="secondary" size="md" icon="timer" disabled>
          +30 s <span className="tabular ws-count">{powerUps}</span>
        </Button>
      </Tooltip>
    </>
  );
  const strip = <BattleStrip players={players} lastRound={lastRound} />;

  if (!challenge) {
    return (
      <div className="ws mp-ws-loading">
        <div className="ws-bar">{toolbar}</div>
        {strip}
        <div className="mp-ws-skeleton" aria-busy="true" aria-label="Loading this round">
          <Skeleton height="100%" radius={18} />
          <Skeleton height="100%" radius={18} />
        </div>
      </div>
    );
  }

  return (
    <ChallengeWorkspace
      key={String(challenge._id)}
      challenge={challenge}
      toolbar={toolbar}
      strip={strip}
      onSubmit={onSubmit}
      submitDisabledReason={submitDisabledReason}
      showHints={false}
      showSubmissions={false}
      showHistory={false}
      layoutId="battle"
      editorOverlay={grading ? <GradingOverlay timer={timer} myStatus={myStatus} /> : null}
    />
  );
};

export default BattleRoom;
