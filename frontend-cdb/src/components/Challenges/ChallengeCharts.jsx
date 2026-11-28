import { useMemo } from 'react';
import useECharts from '../../hooks/useECharts.js';

/**
 * Acceptance donut: accepted submissions vs the other attempts, the % in the middle.
 * @param {{ accepted: number, attempts: number, acceptance: number, size?: number }} props
 */
export const AcceptanceDonut = ({ accepted, attempts, acceptance, size = 112 }) => {
  const option = useMemo(
    () => (c) => {
      const empty = !attempts;
      return {
        tooltip: empty ? { show: false } : { trigger: 'item', formatter: (x) => `${x.name}: <b>${x.value}</b>` },
        title: {
          text: empty ? '–' : `${acceptance}%`,
          subtext: 'acceptance',
          left: 'center',
          top: '32%',
          itemGap: 3,
          textStyle: { fontSize: 18, fontWeight: 700, color: c.text },
          subtextStyle: { fontSize: 10.5, color: c.subtle },
        },
        series: [
          {
            type: 'pie',
            radius: ['70%', '94%'],
            silent: empty,
            avoidLabelOverlap: false,
            label: { show: false },
            itemStyle: { borderColor: c.surface, borderWidth: 2, borderRadius: 4 },
            data: empty
              ? [{ name: 'No attempts', value: 1, itemStyle: { color: c.border } }]
              : [
                  { name: 'Accepted', value: accepted, itemStyle: { color: c.accent } },
                  { name: 'Other attempts', value: Math.max(0, attempts - accepted), itemStyle: { color: c.neutral } },
                ],
          },
        ],
      };
    },
    [accepted, attempts, acceptance]
  );
  const ref = useECharts(option);
  return <div ref={ref} className="cb-chart" style={{ width: size, height: size }} role="img" aria-label={`Acceptance ${acceptance}%: ${accepted} of ${attempts} attempts accepted`} />;
};

/**
 * Attempts and accepted for this challenge next to the average challenge of its difficulty.
 * @param {{ attempts: number, accepted: number, avg: { attempts: number, accepted: number }, difficulty: string, height?: number }} props
 */
export const AttemptsVsAverage = ({ attempts, accepted, avg, difficulty, height = 150 }) => {
  const option = useMemo(
    () => (c) => ({
      grid: { left: 34, right: 6, top: 28, bottom: 22 },
      legend: { top: 0, right: 0, textStyle: { fontSize: 11 } },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'category', data: ['This one', `${difficulty} avg`] },
      yAxis: { type: 'value', splitNumber: 3, minInterval: 1 },
      series: [
        { name: 'Attempts', type: 'bar', barWidth: 18, barGap: '30%', data: [attempts, avg.attempts], itemStyle: { color: c.neutral } },
        { name: 'Accepted', type: 'bar', barWidth: 18, data: [accepted, avg.accepted], itemStyle: { color: c.accent } },
      ],
    }),
    [attempts, accepted, avg.attempts, avg.accepted, difficulty]
  );
  const ref = useECharts(option);
  return (
    <div
      ref={ref}
      className="cb-chart"
      style={{ height }}
      role="img"
      aria-label={`This challenge: ${attempts} attempts, ${accepted} accepted. ${difficulty} average: ${avg.attempts} attempts, ${avg.accepted} accepted.`}
    />
  );
};
