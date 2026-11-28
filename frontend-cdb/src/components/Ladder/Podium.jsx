import { useMemo } from 'react';
import useECharts from '../../hooks/useECharts.js';
import { useLeaderboardHistoryQuery } from '../../hooks/queries.js';
import { isoDay, shortDay } from '../../utils/ladder.js';
import Avatar from '../ui/avatar.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { Segmented } from '../ui/tabs.jsx';

/** Top-6 race: cumulative points as step lines, the leader drawn heavier. */
const raceOption = (history, end) => (c) => ({
  color: [c.accent, c.live, c.easy, c.warn, c.danger, c.neutral],
  legend: { top: 0, left: 0, itemGap: 12, textStyle: { fontSize: 11.5 } },
  grid: { left: 36, right: 12, top: 34, bottom: 24 },
  tooltip: { trigger: 'axis', valueFormatter: (v) => `${v} pts` },
  xAxis: { type: 'time', axisLabel: { formatter: (v) => shortDay(v), hideOverlap: true } },
  yAxis: { type: 'value', splitNumber: 4 },
  series: history.map((h, i) => {
    const pts = h.points ?? [];
    const last = pts[pts.length - 1];
    const data = last && last[0] < end ? [...pts, [end, last[1]]] : pts;
    return { name: h.username, type: 'line', step: 'end', symbol: 'none', data, lineStyle: { width: i === 0 ? 2.5 : 1.6 } };
  }),
});

/** The race chart (its own component, so the chart is created when the Race view mounts). */
const RaceChart = () => {
  const race = useLeaderboardHistoryQuery(6);
  const option = useMemo(() => (race.data ? raceOption(race.data, isoDay()) : null), [race.data]);
  const ref = useECharts(option);
  return (
    <>
      {!race.data && <Skeleton className="lad-fill" height="100%" radius={12} />}
      <div ref={ref} className="lad-fill" role="img" aria-label="Top 6 players, cumulative points over time" />
    </>
  );
};

/**
 * Podium for the top three (2 · 1 · 3), or the race chart of the top six (?view=race).
 * A plinth opens that player in the compare pane.
 * @param {{ rows: any[], total: number, view: 'podium' | 'race', onView: (v: 'podium' | 'race') => void, onPick: (row: any) => void, myId?: string | null, loading?: boolean }} props
 */
const Podium = ({ rows, total, view, onView, onPick, myId = null, loading = false }) => {
  const top = rows.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  return (
    <Panel className="lad-podium" aria-labelledby="lad-title">
      <PanelHeader
        id="lad-title"
        level="h1"
        title="Top of the ladder"
        subtitle={total ? `${total} players` : null}
        actions={
          <Segmented
            size="sm"
            ariaLabel="Podium view"
            value={view}
            onValueChange={(v) => onView(/** @type {any} */ (v))}
            items={[
              { value: 'podium', label: 'Podium' },
              { value: 'race', label: 'Race' },
            ]}
          />
        }
      />
      <div className="lad-pod-body">
        {view === 'race' ? (
          <RaceChart />
        ) : loading ? (
          <Skeleton className="lad-fill" height="100%" radius={12} />
        ) : (
          <div className="lad-plinths">
            {order.map((r) => (
              <button
                key={r._id}
                type="button"
                className="lad-pl"
                data-place={r.rank}
                onClick={() => onPick(r)}
                aria-label={`${r.username}, rank ${r.rank}, ${r.score} points. Compare`}
              >
                <Avatar name={r.username} size={r.rank === 1 ? 56 : 48} me={String(r._id) === String(myId)} />
                <span className="lad-pl-name">{r.username}</span>
                <span className="lad-pl-score tabular">
                  {r.score}
                  <small>pts</small>
                </span>
                <span className="lad-pl-meta tabular">
                  {r.solved} solved · {r.accuracy}%
                </span>
                <span className="lad-pl-block tabular">{r.rank}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
};

export default Podium;
