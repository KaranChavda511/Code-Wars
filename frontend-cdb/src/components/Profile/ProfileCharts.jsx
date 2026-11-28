import { useMemo } from 'react';
import useECharts from '../../hooks/useECharts.js';
import { calendarStats, daysBefore, extendSeries, isoDay, shortDay } from '../../utils/ladder.js';
import { Panel, PanelHeader } from '../ui/card.jsx';
import Skeleton from '../ui/skeleton.jsx';

const CAL_DAYS = 182;

/** A chart area that fills the rest of its panel, with a skeleton until the option exists. */
const ChartBox = ({ option, label, minHeight = 220 }) => {
  const ref = useECharts(option);
  return (
    <div className="pr-chart" style={{ minHeight }}>
      {!option && <Skeleton className="pr-fill" height="100%" radius={12} />}
      <div ref={ref} className="pr-fill" role="img" aria-label={label} />
    </div>
  );
};

/** Share of each category solved, as a radar. */
export const SkillRadar = ({ history }) => {
  const option = useMemo(() => {
    const cats = history?.byCategory ?? [];
    if (!cats.length) return null;
    return (c) => ({
      tooltip: {
        trigger: 'item',
        formatter: () => cats.map((x) => `${x.name}: <b>${x.solved}/${x.total}</b>`).join('<br>'),
      },
      radar: {
        indicator: cats.map((x) => ({ name: x.name, max: 100 })),
        radius: '66%',
        center: ['50%', '54%'],
        splitNumber: 4,
        axisName: { color: c.muted, fontSize: 11, formatter: (v) => (v.length > 12 ? v.replace(' ', '\n') : v) },
      },
      series: [
        {
          type: 'radar',
          data: [
            {
              name: 'Solved %',
              value: cats.map((x) => (x.total ? Math.round((x.solved / x.total) * 100) : 0)),
              areaStyle: { color: c.live, opacity: 0.2 },
              lineStyle: { color: c.live, width: 2 },
              itemStyle: { color: c.live },
              symbolSize: 5,
            },
          ],
        },
      ],
    });
  }, [history]);
  return (
    <Panel className="pr-panel" id="skills" aria-labelledby="pr-skills-title">
      <PanelHeader id="pr-skills-title" title="Skill radar" subtitle="% of each category solved" />
      <ChartBox option={option} label="Share of challenges solved in each category" minHeight={260} />
    </Panel>
  );
};

/** One difficulty as a gauge: solved out of total. */
const gaugeOption = (d) => (c) => {
  const col = { Easy: c.easy, Medium: c.warn, Hard: c.danger }[d.difficulty] ?? c.accent;
  return {
    tooltip: { formatter: () => `${d.difficulty}: ${d.solved}/${d.total} solved` },
    series: [
      {
        type: 'gauge',
        center: ['50%', '56%'],
        radius: '88%',
        startAngle: 220,
        endAngle: -40,
        min: 0,
        max: 100,
        progress: { show: true, width: 9, roundCap: true, itemStyle: { color: col } },
        axisLine: { roundCap: true, lineStyle: { width: 9, color: [[1, c.border]] } },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        anchor: { show: false },
        title: { show: true, offsetCenter: [0, '78%'], color: c.muted, fontSize: 12, fontWeight: 600 },
        detail: {
          offsetCenter: [0, '2%'],
          formatter: () => `{a|${d.solved}}{b|/${d.total}}`,
          rich: { a: { fontWeight: 700, fontSize: 20, color: c.text }, b: { fontSize: 12, color: c.subtle, padding: [4, 0, 0, 2] } },
        },
        data: [{ value: d.total ? Math.round((d.solved / d.total) * 100) : 0, name: d.difficulty }],
      },
    ],
  };
};

const Gauge = ({ row }) => {
  const option = useMemo(() => gaugeOption(row), [row]);
  return <ChartBox option={option} label={`${row.difficulty}: ${row.solved} of ${row.total} solved`} minHeight={180} />;
};

/** Solved out of total per difficulty: three gauges side by side. */
export const DifficultyGauges = ({ history }) => {
  const rows = history?.byDifficulty ?? null;
  return (
    <Panel className="pr-panel" id="difficulty" aria-labelledby="pr-diff-title">
      <PanelHeader id="pr-diff-title" title="By difficulty" subtitle="Solved of total" />
      <div className="pr-gauges">
        {rows ? rows.map((r) => <Gauge key={r.difficulty} row={r} />) : <ChartBox option={null} label="Loading" minHeight={180} />}
      </div>
    </Panel>
  );
};

/** Cumulative points over time, ending today at the real score. */
export const ScoreProgression = ({ history, score }) => {
  const option = useMemo(() => {
    if (!history) return null;
    const today = isoDay();
    const data = extendSeries(history.scoreHistory ?? [], { end: today, final: score });
    return (c) => ({
      grid: { left: 38, right: 14, top: 26, bottom: 24 },
      tooltip: { trigger: 'axis', formatter: (ps) => `<b>${shortDay(ps[0].value[0])}</b><br>${ps[0].value[1]} pts` },
      xAxis: { type: 'time', axisLabel: { formatter: (v) => shortDay(v), hideOverlap: true } },
      yAxis: { type: 'value', min: 0, splitNumber: 4 },
      series: [
        {
          name: 'Points',
          type: 'line',
          step: 'end',
          data,
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { width: 2, color: c.accent },
          itemStyle: { color: c.accent },
          areaStyle: { color: c.accent, opacity: 0.08 },
          markLine: {
            symbol: 'none',
            silent: true,
            lineStyle: { color: c.live, type: 'dashed', width: 1.5 },
            label: { formatter: `Now ${score}`, color: c.text, position: 'insideStartTop', fontSize: 11, fontWeight: 600 },
            data: [{ yAxis: score }],
          },
        },
      ],
    });
  }, [history, score]);
  return (
    <Panel className="pr-panel" id="progress" aria-labelledby="pr-score-title">
      <PanelHeader id="pr-score-title" title="Score progression" subtitle="Points over time, hint spend included" />
      <ChartBox option={option} label={`Points over time, now ${score}`} />
    </Panel>
  );
};

/** Submissions per day over the last 26 weeks, with streak numbers. */
export const ActivityCalendar = ({ history }) => {
  const stats = useMemo(() => calendarStats(history?.calendar ?? {}), [history]);
  const option = useMemo(() => {
    if (!history) return null;
    const end = isoDay();
    const start = daysBefore(CAL_DAYS);
    const data = Object.entries(history.calendar ?? {}).filter(([d]) => d >= start && d <= end);
    return (c) => ({
      tooltip: { formatter: (x) => `${shortDay(x.value[0])}: <b>${x.value[1]}</b> ${x.value[1] === 1 ? 'submission' : 'submissions'}` },
      visualMap: {
        show: false,
        type: 'piecewise',
        pieces: [
          { min: 1, max: 1, color: c.calendar[0] },
          { min: 2, max: 2, color: c.calendar[1] },
          { min: 3, max: 4, color: c.calendar[2] },
          { min: 5, color: c.calendar[3] },
        ],
      },
      calendar: {
        range: [start, end],
        top: 22,
        left: 24,
        right: 6,
        bottom: 4,
        cellSize: ['auto', 'auto'],
        orient: 'horizontal',
        splitLine: { show: false },
        itemStyle: { color: c.heat0, borderColor: c.surface, borderWidth: 3 },
        dayLabel: { firstDay: 1, nameMap: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], color: c.subtle, fontSize: 10.5 },
        monthLabel: { color: c.subtle, fontSize: 11 },
        yearLabel: { show: false },
      },
      series: [{ type: 'heatmap', coordinateSystem: 'calendar', data }],
    });
  }, [history]);
  return (
    <Panel className="pr-panel" id="activity" aria-labelledby="pr-cal-title">
      <PanelHeader id="pr-cal-title" title="Activity" subtitle="Submissions per day, 26 weeks" />
      <dl className="pr-cal-stats">
        <div>
          <dt>Active days</dt>
          <dd className="tabular">{stats.activeDays}</dd>
        </div>
        <div>
          <dt>Best streak</dt>
          <dd className="tabular">
            {stats.bestStreak}
            <small>{stats.bestStreak === 1 ? 'day' : 'days'}</small>
          </dd>
        </div>
        <div>
          <dt>Busiest day</dt>
          <dd className="tabular">
            {stats.busiest?.count ?? 0}
            {stats.busiest && <small>{shortDay(stats.busiest.date)}</small>}
          </dd>
        </div>
      </dl>
      <ChartBox option={option} label={`Activity calendar: ${stats.activeDays} active days`} minHeight={150} />
    </Panel>
  );
};
