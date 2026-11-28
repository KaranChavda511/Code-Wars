import { useMemo } from 'react';
import useECharts from '../../hooks/useECharts.js';
import { usePlatformStatsQuery } from '../../hooks/queries.js';
import useUrlState from '../../hooks/useUrlState.js';
import { shortDay, sumDaily } from '../../utils/ladder.js';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';
import { ErrorState } from '../ui/states.jsx';
import { Segmented } from '../ui/tabs.jsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MODES = /** @type {const} */ (['daily', 'hourly']);
const pad = (n) => String(n).padStart(2, '0');

/** 90 days: submissions as bars, accepted as a lime line. */
const dailyOption = (daily) => (c) => ({
  grid: { left: 34, right: 10, top: 12, bottom: 24 },
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter: (ps) => {
      const d = daily[ps[0].dataIndex];
      return `<b>${shortDay(d.date)}</b><br>${d.submissions} submissions<br>${d.accepted} accepted`;
    },
  },
  xAxis: {
    type: 'category',
    data: daily.map((d) => d.date),
    axisLabel: { formatter: (v) => shortDay(v), interval: 14 },
  },
  yAxis: { type: 'value', splitNumber: 3, minInterval: 1 },
  series: [
    {
      name: 'Submissions',
      type: 'bar',
      data: daily.map((d) => d.submissions),
      barWidth: '62%',
      itemStyle: { color: c.neutral, borderRadius: [2, 2, 0, 0] },
      emphasis: { itemStyle: { color: c.live } },
    },
    {
      name: 'Accepted',
      type: 'line',
      data: daily.map((d) => d.accepted),
      symbol: 'none',
      lineStyle: { width: 2, color: c.accent },
      itemStyle: { color: c.accent },
    },
  ],
});

/** Weekday × hour heatmap (Mon first, local hours). */
const hourlyOption = (hourly) => (c) => {
  const data = [];
  let max = 1;
  hourly.forEach((row, d) =>
    row.forEach((v, h) => {
      data.push([h, d, v]);
      max = Math.max(max, v);
    })
  );
  return {
    grid: { left: 40, right: 8, top: 6, bottom: 24 },
    tooltip: { formatter: (x) => `<b>${DAYS[x.value[1]]} ${pad(x.value[0])}:00</b><br>${x.value[2]} submissions` },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, h) => pad(h)),
      axisLabel: { interval: 2 },
      axisLine: { show: false },
    },
    yAxis: { type: 'category', data: DAYS, inverse: true, axisLine: { show: false } },
    visualMap: { show: false, min: 0, max, inRange: { color: [c.heat0, c.live] } },
    series: [
      {
        type: 'heatmap',
        data,
        itemStyle: { borderColor: c.surface, borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { borderColor: c.text, borderWidth: 1 } },
      },
    ],
  };
};

/**
 * Arena activity from GET /stats/platform: the 90-day trend or a weekday-by-hour heatmap
 * (?activity=hourly). `compact` drops the toggle's labels to fit narrower panels.
 * @param {{ className?: string }} props
 */
const ActivityPanel = ({ className = '' }) => {
  const stats = usePlatformStatsQuery();
  const [mode, setMode] = useUrlState('activity', 'daily', { allowed: MODES });
  const daily = useMemo(() => stats.data?.daily ?? [], [stats.data]);
  const hourly = useMemo(() => stats.data?.hourly ?? [], [stats.data]);
  const totals = useMemo(() => sumDaily(daily), [daily]);
  const option = useMemo(() => {
    if (!stats.data) return null;
    return mode === 'hourly' ? hourlyOption(hourly) : dailyOption(daily);
  }, [stats.data, mode, daily, hourly]);
  const ref = useECharts(option);

  return (
    <Panel className={`hub-activity ${className}`.trim()} aria-labelledby="hub-act-title">
      <PanelHeader
        id="hub-act-title"
        title="Arena activity"
        subtitle={stats.data ? `${totals.submissions} submissions · ${totals.accepted} accepted · 90 days` : null}
        actions={
          <Segmented
            size="sm"
            ariaLabel="Activity view"
            value={mode}
            onValueChange={(v) => setMode(/** @type {any} */ (v))}
            items={[
              { value: 'daily', label: '90 days' },
              { value: 'hourly', label: 'By hour' },
            ]}
          />
        }
      />
      {stats.isError && !stats.data ? (
        <ErrorState compact title="Activity did not load" description={null} onRetry={() => stats.refetch()} />
      ) : (
        <div className="hub-chart-wrap">
          {!stats.data && <Skeleton className="hub-chart-skeleton" height="100%" radius={12} />}
          <div
            ref={ref}
            className="hub-chart"
            role="img"
            aria-label={
              mode === 'hourly'
                ? 'Submissions by weekday and hour'
                : `Submissions and accepted solutions per day, last 90 days: ${totals.submissions} submissions, ${totals.accepted} accepted`
            }
          />
        </div>
      )}
    </Panel>
  );
};

export default ActivityPanel;
