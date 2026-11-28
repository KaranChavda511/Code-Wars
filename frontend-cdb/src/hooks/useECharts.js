import { useEffect, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext.jsx';
import { echarts } from '../lib/echarts.js';
import { buildChartTheme, chartPalette, chartThemeName, readCssToken } from '../lib/chartTheme.js';

/** An option object, or a function of the live chart palette. */
const resolveOption = (opt) => (typeof opt === 'function' ? opt(chartPalette(readCssToken)) : opt);

/**
 * Renders an ECharts option into a div and keeps it in step with the app:
 * - init on the ref with the cdb-light / cdb-dark theme (built from the CSS tokens),
 * - re-init when the theme switches (ECharts themes are fixed at init),
 * - setOption when `option` changes (pass a memoised option; notMerge by default),
 * - resize with the element (ResizeObserver), dispose on unmount.
 *
 * const ref = useECharts(option, { onEvents: { click: (p) => … } });
 * return <div ref={ref} className="chart" style={{ height: 240 }} role="img" aria-label="…" />;
 *
 * An option may be a function of the palette, so explicit series colours follow the theme too:
 * useECharts((c) => ({ series: [{ type: 'bar', itemStyle: { color: c.accent } }] }))
 * (c = chartPalette: accent, live, easy, warn, danger, neutral, band, heat0, calendar[], text, …).
 *
 * @param {object | ((palette: ReturnType<typeof import('../lib/chartTheme.js').chartPalette>) => object) | null} option
 * @param {{ onEvents?: Record<string, (params: any) => void>, notMerge?: boolean, renderer?: 'canvas' }} [options]
 * @returns {import('react').RefObject<HTMLDivElement>}
 */
const useECharts = (option, { onEvents = undefined, notMerge = true } = {}) => {
  const ref = useRef(/** @type {HTMLDivElement | null} */ (null));
  const chartRef = useRef(/** @type {any} */ (null));
  const optionRef = useRef(option);
  const eventsRef = useRef(onEvents);
  const { theme } = useTheme();

  useEffect(() => {
    optionRef.current = option;
    eventsRef.current = onEvents;
  });

  // (Re)create the chart for the current theme.
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const name = chartThemeName(theme);
    echarts.registerTheme(name, buildChartTheme(readCssToken));
    const chart = echarts.init(el, name, { renderer: 'canvas' });
    chartRef.current = chart;
    const opt = resolveOption(optionRef.current);
    if (opt) chart.setOption(opt, { notMerge: true });

    const handlers = Object.keys(eventsRef.current ?? {}).map((evt) => {
      const fn = (params) => eventsRef.current?.[evt]?.(params);
      chart.on(evt, fn);
      return /** @type {[string, (params: any) => void]} */ ([evt, fn]);
    });

    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => chart.resize());
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      handlers.forEach(([evt, fn]) => chart.off(evt, fn));
      chart.dispose();
      chartRef.current = null;
    };
  }, [theme]);

  // New option on an existing chart.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const opt = resolveOption(option);
    if (opt) chart.setOption(opt, { notMerge });
    else chart.clear();
  }, [option, notMerge]);

  return ref;
};

export default useECharts;
