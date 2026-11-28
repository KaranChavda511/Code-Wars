import { Link } from 'react-router-dom';
import { rankAfterGain, SOLVE_POINTS } from '../../utils/ladder.js';
import { formatToNext, tierProgress } from '../../utils/tiers.js';
import { TierBadge } from '../ui/badge.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import { EmptyState } from '../ui/states.jsx';

/**
 * Your rank, score, progress to the next tier, who is just ahead, and where one more solve of
 * each difficulty would put you. Signed out: a sign-up prompt.
 * @param {{ user: any | null, rows: any[] }} props
 */
const MyPosition = ({ user, rows }) => {
  if (!user) {
    return (
      <Panel className="lad-mypos" aria-label="Your position">
        <EmptyState
          compact
          icon="trophy"
          title="Join the ladder"
          action={
            <Button as={Link} to="/signup" variant="primary" size="md">
              Sign up
            </Button>
          }
        />
      </Panel>
    );
  }
  const userId = user.id ?? user._id;
  const score = user.score ?? 0;
  const tier = user.tier ?? null;
  const pct = Math.round(tierProgress(tier, score) * 100);
  const ahead = [...rows].reverse().find((r) => (r.score ?? 0) > score) ?? null;

  return (
    <Panel className="lad-mypos" aria-labelledby="lad-mypos-title">
      <PanelHeader id="lad-mypos-title" title="Your position" subtitle="Rank, tier and next moves" />
      <div className="lad-mypos-main">
        <div className="lad-big-rank tabular">
          {user.rank ? `#${user.rank}` : '–'}
          <small>of {rows.length}</small>
        </div>
        <div className="lad-score-col">
          <b className="lad-score tabular">
            {score}
            <small>pts</small>
          </b>
          <TierBadge tier={tier} />
        </div>
      </div>
      {tier && (
        <div className="lad-tp">
          <div className="lad-tp-bar" role="progressbar" aria-label="Progress to the next tier" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i style={{ transform: `scaleX(${pct / 100})` }} />
          </div>
          <div className="lad-tp-lbl">
            <span>{ahead ? `Next: ${ahead.username} at ${ahead.score}` : 'You lead'}</span>
            <b>{formatToNext(tier)}</b>
          </div>
        </div>
      )}
      <ul className="lad-moves" aria-label="Rank after one more solve">
        {/** @type {const} */ (['Easy', 'Medium', 'Hard']).map((d) => (
          <li key={d}>
            <span>
              {d} solve <span className="lad-moves-pts">+{SOLVE_POINTS[d]}</span>
            </span>
            <b className="tabular">#{rankAfterGain(rows, userId, score, SOLVE_POINTS[d])}</b>
          </li>
        ))}
      </ul>
    </Panel>
  );
};

export default MyPosition;
