import { Link } from 'react-router-dom';
import useLeaderboard from '../../hooks/useLeaderboard.js';
import { usePlatformStatsQuery } from '../../hooks/queries.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Avatar from '../ui/avatar.jsx';
import Button from '../ui/button.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import Stat from '../ui/stat.jsx';
import ActivityPanel from './ActivityPanel.jsx';

const fmt = new Intl.NumberFormat('en');

/** Signed out: one hero line, the sign-up CTA, real platform numbers, activity and the top five. */
const SignedOutHub = () => {
  const stats = usePlatformStatsQuery();
  const board = useLeaderboard();
  const totals = stats.data?.totals;
  const numbers = [
    { key: 'users', label: 'Players' },
    { key: 'challenges', label: 'Challenges' },
    { key: 'submissions', label: 'Submissions' },
    { key: 'accepted', label: 'Accepted' },
  ];

  return (
    <div className="hub hub-out">
      <Panel className="hub-hero" aria-labelledby="hub-hero-title">
        <div className="hub-hero-copy">
          <span className="ui-kicker">Code Debugging Battle</span>
          <h1 className="hub-display hub-hero-title" id="hub-hero-title">
            Fix the bug. Climb the ladder.
          </h1>
          <div className="hub-hero-cta">
            <Button as={Link} to="/signup" variant="primary" size="lg" icon="bolt">
              Create free account
            </Button>
            <Button as={Link} to="/challenges" variant="secondary" size="lg">
              Browse challenges
            </Button>
          </div>
        </div>
        <dl className="hub-hero-stats">
          {numbers.map((n) => (
            <div key={n.key} className="hub-hero-stat">
              {totals ? (
                <Stat value={fmt.format(totals[n.key] ?? 0)} label={n.label} size="lg" />
              ) : (
                <Skeleton height={52} width={110} />
              )}
            </div>
          ))}
        </dl>
      </Panel>

      <div className="hub-out-row">
        <ActivityPanel className="hub-out-activity" />
        <Panel className="hub-top" aria-labelledby="hub-top-title">
          <PanelHeader id="hub-top-title" title="Top players" actions={<PanelAction to="/leaderboard">Ladder</PanelAction>} />
          <ol className="hub-nb">
            {board.isLoading
              ? [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} height={38} radius={10} />)
              : board.rows.slice(0, 5).map((r) => (
                  <li key={r._id}>
                    <Link to={`/leaderboard?player=${encodeURIComponent(r.username)}`} className="hub-nb-row">
                      <span className="hub-nb-rank tabular">{r.rank}</span>
                      <Avatar name={r.username} size={28} />
                      <span className="hub-nb-name">{r.username}</span>
                      <span className="hub-nb-score tabular">{r.score}</span>
                      <span className="hub-nb-diff">{r.tier}</span>
                    </Link>
                  </li>
                ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
};

export default SignedOutHub;
