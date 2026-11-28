import { Link } from 'react-router-dom';
import { timeAgo } from '../../utils/time.js';
import { formatToNext } from '../../utils/tiers.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Icon from '../Shared/Icon.jsx';
import Avatar from '../ui/avatar.jsx';
import { Chip, TierBadge, VerdictChip } from '../ui/badge.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import Tooltip from '../ui/tooltip.jsx';

const RECENT = 5;

/**
 * The player card: initials avatar, name, rank and tier, the four numbers, badges as pills and
 * the latest submissions. "Edit" jumps to the account form (?section=account).
 * @param {{ user: any, stats: any | null, history: any | null, totalChallenges: number, onEdit: () => void }} props
 */
const PlayerCard = ({ user, stats, history, totalChallenges, onEdit }) => {
  const badges = [...new Set((user.badges ?? []).map((b) => (typeof b === 'string' ? b : b?.name)).filter(Boolean))];
  const solved = stats?.totalSolved ?? null;
  const recent = (history?.recent ?? []).slice(0, RECENT);

  return (
    <Panel as="aside" className="pr-card" aria-labelledby="pr-name">
      <PanelHeader
        title="Player card"
        actions={
          <PanelAction onClick={onEdit} icon="edit">
            Edit
          </PanelAction>
        }
      />
      <div className="pr-card-top">
        <Avatar name={user.username} size={80} me className="pr-avatar" />
        <div className="pr-id">
          <h1 id="pr-name" title={user.username}>
            {user.username}
          </h1>
          <p title={user.email}>{user.email}</p>
          <div className="pr-tags">
            <Tooltip content={formatToNext(user.tier)}>
              <TierBadge tier={user.tier} rank={user.rank} variant="badge" tabIndex={0} aria-label={`Rank ${user.rank}, ${user.tier?.name ?? 'Unranked'}`} />
            </Tooltip>
            <TierBadge tier={user.tier} variant="chip" />
            {user.role === 'admin' && (
              <Chip tone="neutral" size="sm" icon="shield">
                Admin
              </Chip>
            )}
          </div>
        </div>
      </div>

      <dl className="pr-stats">
        <div>
          <dt>Score</dt>
          <dd className="tabular">
            {user.score ?? 0}
            <small>pts</small>
          </dd>
        </div>
        <div>
          <dt>Solved</dt>
          <dd className="tabular">
            {solved ?? '–'}
            {totalChallenges > 0 && <small>/ {totalChallenges}</small>}
          </dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd className="tabular">
            {typeof stats?.accuracy === 'number' ? stats.accuracy : '–'}
            <small>%</small>
          </dd>
        </div>
        <div>
          <dt>Power-ups</dt>
          <dd className="tabular">
            {user.powerUps ?? 0}
            <small>left</small>
          </dd>
        </div>
      </dl>

      <section aria-labelledby="pr-badges-title">
        <h2 className="ui-kicker pr-kicker" id="pr-badges-title">
          Badges · {badges.length}
        </h2>
        {badges.length ? (
          <ul className="pr-badges">
            {badges.map((b) => (
              <li key={b}>
                <Chip tone="live" icon="award">
                  {b}
                </Chip>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pr-none">Solve a challenge to earn one.</p>
        )}
      </section>

      <section className="pr-recent" aria-labelledby="pr-recent-title">
        <h2 className="ui-kicker pr-kicker" id="pr-recent-title">
          Recent submissions
        </h2>
        {!history ? (
          <div className="pr-subs">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={40} radius={10} />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <p className="pr-none">No submissions yet.</p>
        ) : (
          <ul className="pr-subs">
            {recent.map((r, i) => (
              <li key={`${r.challengeId}-${r.at}-${i}`}>
                <Link to={`/challenges/${r.challengeId}`} className="pr-sub">
                  <span className="pr-sub-title">{r.title}</span>
                  <span className="pr-sub-meta">
                    {r.difficulty} · {timeAgo(r.at)}
                    {typeof r.runtime === 'number' && ` · ${r.runtime.toFixed(1)} ms`}
                  </span>
                  <VerdictChip verdict={r.verdict} label={r.verdict === 'Accepted' ? 'Accepted' : 'Wrong'} />
                  <Icon name="chevronRight" className="pr-sub-go" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Panel>
  );
};

export default PlayerCard;
