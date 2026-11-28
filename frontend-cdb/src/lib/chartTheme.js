// ECharts themes built from the CSS tokens at runtime, so charts follow index.css in both
// themes. buildChartTheme is pure (takes a token reader); readCssToken reads the live values.

/** The token names a chart theme uses. */
export const CHART_TOKENS = [
  '--text',
  '--muted',
  '--subtle',
  '--surface',
  '--surface-2',
  '--bg',
  '--border',
  '--border-strong',
  '--drop',
  '--font-ui',
  '--font-display',
  '--chart-accent',
  '--chart-live',
  '--chart-easy',
  '--chart-warn',
  '--chart-danger',
  '--chart-neutral',
  '--chart-band',
  '--chart-heat-0',
  '--chart-cal-1',
  '--chart-cal-2',
  '--chart-cal-3',
  '--chart-cal-4',
];

/** Reads a token from <html> (data-theme lives there). */
export const readCssToken = (name) =>
  typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/**
 * Series colours by role, for options that colour series explicitly:
 * accent (lime: accepted, you solved), live (violet: you, acceptance line), easy / warn / danger
 * (difficulty), neutral (attempts, others), band (tier bands), heat0 (empty heatmap cell),
 * calendar (4-step ramp).
 * @param {(name: string) => string} read
 */
export const chartPalette = (read) => ({
  accent: read('--chart-accent'),
  live: read('--chart-live'),
  easy: read('--chart-easy'),
  warn: read('--chart-warn'),
  danger: read('--chart-danger'),
  neutral: read('--chart-neutral'),
  band: read('--chart-band'),
  heat0: read('--chart-heat-0'),
  calendar: [read('--chart-cal-1'), read('--chart-cal-2'), read('--chart-cal-3'), read('--chart-cal-4')],
  text: read('--text'),
  muted: read('--muted'),
  subtle: read('--subtle'),
  surface: read('--surface'),
  bg: read('--bg'),
  border: read('--border'),
  borderStrong: read('--border-strong'),
});

/**
 * The ECharts theme object (same structure as the design's arena-light / arena-dark).
 * @param {(name: string) => string} read token reader, e.g. readCssToken
 */
export const buildChartTheme = (read) => {
  const p = chartPalette(read);
  const font = read('--font-ui') || 'system-ui, sans-serif';
  const fontDisplay = read('--font-display') || font;
  const axis = {
    axisLine: { show: true, lineStyle: { color: p.borderStrong } },
    axisTick: { show: false },
    axisLabel: { color: p.subtle, fontFamily: font, fontSize: 11 },
    splitLine: { show: false },
    splitArea: { show: false },
    nameTextStyle: { color: p.subtle },
  };
  return {
    color: [p.accent, p.live, p.easy, p.warn, p.danger, p.neutral],
    backgroundColor: 'transparent',
    textStyle: { fontFamily: font, color: p.muted },
    title: { textStyle: { color: p.text, fontFamily: fontDisplay } },
    legend: {
      textStyle: { color: p.muted, fontFamily: font, fontSize: 12 },
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 14,
      inactiveColor: p.borderStrong,
    },
    tooltip: {
      backgroundColor: read('--surface-2'),
      borderColor: p.borderStrong,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: p.text, fontFamily: font, fontSize: 12.5 },
      extraCssText: `border-radius:12px;box-shadow:0 14px 28px -14px ${read('--drop')};`,
      axisPointer: {
        lineStyle: { color: p.borderStrong },
        crossStyle: { color: p.borderStrong },
        shadowStyle: { color: p.band },
      },
    },
    categoryAxis: axis,
    timeAxis: axis,
    valueAxis: { ...axis, axisLine: { show: false }, splitLine: { show: true, lineStyle: { color: p.border, type: [3, 4] } } },
    line: { symbol: 'circle', symbolSize: 6, lineStyle: { width: 2 } },
    bar: { itemStyle: { borderRadius: [4, 4, 0, 0] } },
    radar: {
      axisName: { color: p.muted, fontFamily: font },
      splitLine: { lineStyle: { color: p.border } },
      splitArea: { show: false },
      axisLine: { lineStyle: { color: p.border } },
    },
    gauge: {
      axisLine: { lineStyle: { color: [[1, p.border]] } },
      axisLabel: { color: p.subtle },
      detail: { color: p.text, fontFamily: fontDisplay },
      title: { color: p.muted },
    },
    calendar: {
      itemStyle: { color: p.heat0, borderColor: p.surface, borderWidth: 2 },
      splitLine: { show: false },
      dayLabel: { color: p.subtle, fontFamily: font },
      monthLabel: { color: p.subtle, fontFamily: font },
      yearLabel: { show: false },
    },
    visualMap: { textStyle: { color: p.muted, fontFamily: font } },
  };
};

/** Theme name for the app theme: 'cdb-light' / 'cdb-dark'. */
export const chartThemeName = (theme) => `cdb-${theme === 'dark' ? 'dark' : 'light'}`;
