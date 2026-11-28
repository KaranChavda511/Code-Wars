import { useMemo } from 'react';
import useECharts from '../../hooks/useECharts.js';
import { useTiersQuery } from '../../hooks/queries.js';
import { scoreHistogram, tierBands } from '../../utils/ladder.js';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';

/**
 * Histogram of every player's score in 25-point bins, tier bands shaded behind it, your bin in violet.
 * @param {{ rows: any[], myScore?: number | null, loading?: boolean }} props
 */
const ScoreSpread = ({ rows, myScore = null, loading = false }) => {
  const tiers = useTiersQuery();
  const option = useMemo(() => {
    if (!rows.length) return null;
    const { bins, binOf } = scoreHistogram(rows.map((r) => r.score ?? 0));
    const bands = tierBands(tiers.data ?? [], binOf, bins.length);
    const startOf = new Map(bands.map((b) => [b.start, b.name]));
    const mine = myScore === null ? -1 : binOf(myScore);
    const labels = bins.map((b) => b.label);
    return (c) => ({
      grid: { left: 28, right: 8, top: 22, bottom: 40 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (ps) => {
          const i = ps[0].dataIndex;
          const band = bands.find((b) => i >= b.start && i <= b.end);
          return `<b>${bins[i].label} pts</b><br>${bins[i].count} ${bins[i].count === 1 ? 'player' : 'players'}<br>${band ? `${band.name} tier` : 'Unranked'}`;
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: {
          interval: (i) => i === 0 || startOf.has(i),
          formatter: (v, i) => `${i === 0 ? '0' : bins[i].from}\n{t|${startOf.get(i) ?? ''}}`,
          rich: { t: { color: c.muted, fontSize: 11, fontWeight: 600, padding: [3, 0, 0, 0] } },
        },
      },
      yAxis: { type: 'value', minInterval: 1, splitNumber: 3 },
      series: [
        {
          type: 'bar',
          barWidth: '64%',
          data: bins.map((b, i) => ({
            value: b.count,
            itemStyle: { color: i === mine ? c.live : c.neutral },
            label: i === mine ? { show: true, position: 'top', formatter: 'You', color: c.live, fontWeight: 700, fontSize: 12 } : undefined,
          })),
          markArea: {
            silent: true,
            z: -1,
            label: { show: false },
            data: bands.map((b, i) => [
              { xAxis: labels[b.start], itemStyle: { color: i % 2 ? 'transparent' : c.band } },
              { xAxis: labels[b.end] },
            ]),
          },
        },
      ],
    });
  }, [rows, tiers.data, myScore]);
  const ref = useECharts(option);

  return (
    <Panel className="lad-dist" aria-labelledby="lad-dist-title">
      <PanelHeader id="lad-dist-title" title="Score spread" subtitle="25-point bins · tier bands shaded" />
      <div className="lad-chart">
        {loading && <Skeleton className="lad-fill" height="100%" radius={12} />}
        <div ref={ref} className="lad-fill" role="img" aria-label="How many players have each score, with tier bands" />
      </div>
    </Panel>
  );
};

export default ScoreSpread;
