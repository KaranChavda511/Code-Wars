import { useMemo } from 'react';
import useECharts from '../../hooks/useECharts.js';
import { useUserHistoryQuery } from '../../hooks/queries.js';
import { compareSeries, isoDay, shortDay } from '../../utils/ladder.js';
import PanelAction from '../Arena/PanelAction.jsx';
import Avatar from '../ui/avatar.jsx';
import { TierBadge, TierEmblem } from '../ui/badge.jsx';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { ErrorState } from '../ui/states.jsx';

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/** Their cumulative points against yours (or theirs alone), as step lines to today. */
const useCompareOption = (target, me, theirHistory, myHistory) =>
  useMemo(() => {
    if (!theirHistory) return null;
    const solo = !me || String(me.id ?? me._id) === String(target._id);
    if (!solo && !myHistory) return null;
    const { mine, theirs } = compareSeries(solo ? [] : myHistory.scoreHistory, theirHistory.scoreHistory, {
      end: isoDay(),
      myScore: me?.score ?? 0,
      theirScore: target.score ?? 0,
    });
    return (c) => ({
      legend: { top: 0, left: 0, itemGap: 12, textStyle: { fontSize: 11.5 } },
      grid: { left: 34, right: 10, top: 30, bottom: 22 },
      tooltip: { trigger: 'axis', valueFormatter: (v) => `${v} pts` },
      xAxis: { type: 'time', axisLabel: { formatter: (v) => shortDay(v), hideOverlap: true } },
      yAxis: { type: 'value', min: 0, splitNumber: 3 },
      series: [
        {
          name: target.username,
          type: 'line',
          step: 'end',
          symbol: 'none',
          data: theirs,
          lineStyle: { width: 2, color: solo ? c.live : c.accent },
          itemStyle: { color: solo ? c.live : c.accent },
          areaStyle: solo ? { color: c.live, opacity: 0.08 } : undefined,
        },
        ...(solo
          ? []
          : [{ name: 'You', type: 'line', step: 'end', symbol: 'none', data: mine, lineStyle: { width: 2, color: c.live }, itemStyle: { color: c.live } }]),
      ],
    });
  }, [target, me, theirHistory, myHistory]);

const Delta = ({ value, unit = '' }) =>
  value === null ? null : (
    <span className="lad-delta tabular" data-sign={value > 0 ? 'up' : value < 0 ? 'down' : 'even'}>
      {value === 0 ? 'even' : `${signed(value)}${unit} vs you`}
    </span>
  );

/** The two score lines (mounted with the selected player, so the chart is created then). */
const CompareChart = ({ target, me, solo }) => {
  const myId = me ? String(me.id ?? me._id) : null;
  const theirs = useUserHistoryQuery(target._id);
  const mine = useUserHistoryQuery(!solo ? myId : null);
  const option = useCompareOption(target, me, theirs.data, mine.data);
  const ref = useECharts(option);
  if (theirs.isError && !theirs.data) {
    return <ErrorState compact title="History did not load" description={null} onRetry={() => theirs.refetch()} />;
  }
  return (
    <>
      {!option && <Skeleton className="lad-fill" height="100%" radius={12} />}
      <div
        ref={ref}
        className="lad-fill"
        role="img"
        aria-label={solo ? `${target.username}: points over time` : `${target.username} and you: points over time`}
      />
    </>
  );
};

/**
 * Detail for the selected player: their numbers against yours and both score histories. With no
 * player selected it lists the tiers (band and how many players are in each).
 * @param {{ target: any | null, me: any | null, myRow: any | null, rows: any[], tiers: any[], onClose: () => void }} props
 */
const ComparePane = ({ target, me, myRow, rows, tiers, onClose }) => {
  const myId = me ? String(me.id ?? me._id) : null;
  const solo = !target || !me || myId === String(target._id);

  if (!target) {
    return (
      <Panel className="lad-compare" aria-labelledby="lad-tiers-title">
        <PanelHeader id="lad-tiers-title" title="Tiers" subtitle="Pick a player to compare" />
        <ul className="lad-tiers">
          {tiers.map((t) => {
            const count = rows.filter((r) => r.tier === t.name).length;
            const isMine = me?.tier?.name === t.name;
            return (
              <li key={t.name} data-me={isMine || undefined}>
                <TierEmblem level={t.level} size={26} />
                <span className="lad-tier-name">
                  <b>{t.name}</b>
                  <span className="tabular">{t.max === null ? `${t.min}+` : t.min === t.max ? `${t.min}` : `${t.min}–${t.max}`} pts</span>
                </span>
                <span className="lad-tier-count tabular">
                  {count}
                  <small>{count === 1 ? 'player' : 'players'}</small>
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    );
  }

  const isMe = myId === String(target._id);
  const diff = (a, b) => (solo || myRow === null ? null : (a ?? 0) - (b ?? 0));
  const tierLevel = tiers.find((t) => t.name === target.tier)?.level ?? 0;

  return (
    <Panel className="lad-compare" aria-labelledby="lad-compare-title" aria-live="polite">
      <PanelHeader
        id="lad-compare-title"
        title={
          <span className="lad-compare-who">
            <Avatar name={target.username} size={36} me={isMe} />
            <span>{isMe ? 'You' : target.username}</span>
          </span>
        }
        actions={
          <PanelAction onClick={onClose} icon="x">
            Close
          </PanelAction>
        }
      />
      <div className="lad-compare-tags">
        <TierBadge tier={{ name: target.tier, level: tierLevel }} rank={target.rank} variant="chip" />
        <span className="lad-compare-rank tabular">Rank #{target.rank}</span>
      </div>
      <dl className="lad-compare-stats">
        <div>
          <dt>Score</dt>
          <dd className="tabular">{target.score ?? 0}</dd>
          <Delta value={diff(target.score, myRow?.score)} />
        </div>
        <div>
          <dt>Solved</dt>
          <dd className="tabular">{target.solved ?? 0}</dd>
          <Delta value={diff(target.solved, myRow?.solved)} />
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd className="tabular">{target.accuracy ?? 0}%</dd>
          <Delta value={diff(target.accuracy, myRow?.accuracy)} unit="%" />
        </div>
      </dl>
      <div className="lad-compare-chart">
        <CompareChart key={String(target._id)} target={target} me={me} solo={solo} />
      </div>
    </Panel>
  );
};

export default ComparePane;
