import { useRecommendedQuery } from '../../hooks/queries.js';
import { SOLVE_POINTS } from '../../utils/ladder.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Icon from '../Shared/Icon.jsx';
import { DifficultyChip } from '../ui/badge.jsx';
import { InteractiveCard, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';

/** The API reason ("Two Pointers: you've solved 0 of 4") as a short line: "Two Pointers · 0/4". */
const shortReason = (reason, category) => {
  const m = /^(.*?):\s*you've solved (\d+) of (\d+)/i.exec(String(reason ?? ''));
  if (m) return `${m[1]} · you ${m[2]}/${m[3]}`;
  return reason || category || '';
};

/**
 * "Recommended next": up to four unsolved challenges from your weakest categories, as a rail of
 * cards that open the workspace.
 * @param {{ userId: string }} props
 */
const RecommendedRail = ({ userId }) => {
  const rec = useRecommendedQuery(userId);
  const items = rec.data ?? [];
  if (!rec.isPending && items.length === 0) return null;

  return (
    <section className="hub-rec" aria-labelledby="hub-rec-title">
      <PanelHeader id="hub-rec-title" title="Recommended next" actions={<PanelAction to="/challenges">All challenges</PanelAction>} />
      <div className="hub-rec-grid">
        {rec.isPending && !rec.data
          ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={168} radius={16} />)
          : items.map(({ challenge: c, reason }) => {
              const difficulty = c.difficulty ?? 'Easy';
              const why = shortReason(reason, c.category);
              return (
                <InteractiveCard
                  key={c._id}
                  as="link"
                  to={`/challenges/${c._id}`}
                  className="hub-ccard"
                  aria-label={`${c.title}, ${difficulty}, ${why}`}
                >
                  <div className="hub-ccard-top">
                    <DifficultyChip difficulty={difficulty} size="sm" />
                    <span className="hub-pts tabular">
                      +{SOLVE_POINTS[difficulty] ?? 10}
                      <small>pts</small>
                    </span>
                  </div>
                  <h3 className="hub-ccard-title">{c.title}</h3>
                  {c.functionName && <span className="hub-fn">{c.functionName}()</span>}
                  <span className="hub-why" title={reason}>
                    <Icon name="target" />
                    {why}
                  </span>
                  <div className="hub-ccard-stats">
                    <span>
                      <b className="tabular">{c.acceptance ?? 0}%</b> accepted
                    </span>
                    <span>
                      <b className="tabular">{c.solvedBy ?? 0}</b> solved
                    </span>
                  </div>
                </InteractiveCard>
              );
            })}
      </div>
    </section>
  );
};

export default RecommendedRail;
