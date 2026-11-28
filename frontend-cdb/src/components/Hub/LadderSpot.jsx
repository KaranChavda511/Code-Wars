import { Link } from 'react-router-dom';
import useLeaderboard from '../../hooks/useLeaderboard.js';
import { ladderNeighbours, rankAfterGain, SOLVE_POINTS } from '../../utils/ladder.js';
import { formatToNext, tierProgress } from '../../utils/tiers.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { TierBadge } from '../ui/badge.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';

/**
 * Your ladder spot: rank, score, tier with progress to the next one, the players just above and
 * below you, and what one Easy solve would do.
 * @param {{ user: any, className?: string }} props
 */
const LadderSpot = ({ user, className = '' }) => {
  const board = useLeaderboard();
  const userId = user.id ?? user._id;
  const score = user.score ?? 0;
  const tier = user.tier ?? null;
  const pct = Math.round(tierProgress(tier, score) * 100);
  const { list } = ladderNeighbours(board.rows, userId, 1);
  const rank = user.rank ?? null;
  const afterEasy = board.rows.length ? rankAfterGain(board.rows, userId, score, SOLVE_POINTS.Easy) : null;

  return (
    <Panel className={`hub-spot ${className}`.trim()} aria-labelledby="hub-spot-title">
      <PanelHeader
        id="hub-spot-title"
        title="Your ladder spot"
        actions={<PanelAction to={`/leaderboard?player=${encodeURIComponent(user.username)}`}>Ladder</PanelAction>}
      />
      <div className="hub-spot-main">
        <div className="hub-big-rank tabular">
          {rank ? `#${rank}` : '–'}
          {board.rows.length > 0 && <small>of {board.rows.length}</small>}
        </div>
        <div className="hub-spot-score">
          <b className="tabular">
            {score}
            <small>pts</small>
          </b>
          <TierBadge tier={tier} />
        </div>
      </div>
      {tier && (
        <div className="hub-tp">
          <div
            className="hub-tp-bar"
            role="progressbar"
            aria-label={`Progress to ${tier.next?.name ?? 'the top tier'}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <i style={{ transform: `scaleX(${pct / 100})` }} />
          </div>
          <div className="hub-tp-lbl">
            <span>
              {tier.name} from {tier.min}
            </span>
            <b>{formatToNext(tier)}</b>
          </div>
        </div>
      )}
      {board.isLoading ? (
        <div className="hub-nb" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={38} radius={10} />
          ))}
        </div>
      ) : (
        list.length > 0 && (
          <ol className="hub-nb" aria-label="Players around you">
            {list.map((r) => {
              const mine = String(r._id) === String(userId);
              const diff = (r.score ?? 0) - score;
              return (
                <li key={r._id}>
                  <Link
                    to={`/leaderboard?player=${encodeURIComponent(r.username)}`}
                    className="hub-nb-row"
                    data-me={mine || undefined}
                    aria-label={`${mine ? 'You' : r.username}, rank ${r.rank}, ${r.score} points`}
                  >
                    <span className="hub-nb-rank tabular">{r.rank}</span>
                    <Avatar name={r.username} size={28} me={mine} />
                    <span className="hub-nb-name">{mine ? 'You' : r.username}</span>
                    <span className="hub-nb-score tabular">{r.score}</span>
                    <span className="hub-nb-diff tabular">{mine ? '' : `${diff > 0 ? '+' : ''}${diff}`}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )
      )}
      {afterEasy !== null && rank !== null && afterEasy < rank && (
        <p className="hub-nudge">
          <Icon name="bolt" />
          <span>
            One Easy solve: <b>#{afterEasy}</b>
          </span>
        </p>
      )}
    </Panel>
  );
};

export default LadderSpot;
