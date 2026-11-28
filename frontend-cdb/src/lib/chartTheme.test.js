import { describe, expect, it } from 'vitest';
import { CHART_TOKENS, buildChartTheme, chartPalette, chartThemeName } from './chartTheme.js';

// A token reader over fixed values (the dark Arena values for the chart roles).
const TOKENS = {
  '--text': '#f1f2ee',
  '--muted': '#b6bbc2',
  '--subtle': '#9097a0',
  '--surface': '#15171a',
  '--surface-2': '#1c1f23',
  '--bg': '#0d0e10',
  '--border': '#2c3037',
  '--border-strong': '#3b4049',
  '--drop': 'rgb(0 0 0 / 0.6)',
  '--font-ui': "'Geist', sans-serif",
  '--font-display': "'Unbounded', sans-serif",
  '--chart-accent': '#b8f04a',
  '--chart-live': '#a08bff',
  '--chart-easy': '#5ed3c5',
  '--chart-warn': '#f2b84b',
  '--chart-danger': '#ff8676',
  '--chart-neutral': '#646b76',
  '--chart-band': 'rgb(255 255 255 / 0.03)',
  '--chart-heat-0': '#1c1f23',
  '--chart-cal-1': '#33461a',
  '--chart-cal-2': '#5c8424',
  '--chart-cal-3': '#8dbe33',
  '--chart-cal-4': '#b8f04a',
};
const read = (name) => TOKENS[name] ?? '';

describe('chart theme from tokens', () => {
  it('reads every token it lists', () => {
    expect(CHART_TOKENS.every((t) => t in TOKENS)).toBe(true);
  });

  it('uses the series roles in order: lime, violet, teal, amber, red, neutral', () => {
    expect(buildChartTheme(read).color).toEqual(['#b8f04a', '#a08bff', '#5ed3c5', '#f2b84b', '#ff8676', '#646b76']);
  });

  it('styles text, axes and tooltips from the surface and text tokens', () => {
    const theme = buildChartTheme(read);
    expect(theme.backgroundColor).toBe('transparent');
    expect(theme.textStyle).toEqual({ fontFamily: "'Geist', sans-serif", color: '#b6bbc2' });
    expect(theme.categoryAxis.axisLabel.color).toBe('#9097a0');
    expect(theme.valueAxis.splitLine.lineStyle.color).toBe('#2c3037');
    expect(theme.tooltip.backgroundColor).toBe('#1c1f23');
    expect(theme.tooltip.extraCssText).toContain('rgb(0 0 0 / 0.6)');
  });

  it('exposes the calendar ramp and roles for explicit series colours', () => {
    const p = chartPalette(read);
    expect(p.calendar).toEqual(['#33461a', '#5c8424', '#8dbe33', '#b8f04a']);
    expect(p.accent).toBe('#b8f04a');
    expect(p.heat0).toBe('#1c1f23');
  });

  it('names the theme after the app theme', () => {
    expect(chartThemeName('dark')).toBe('cdb-dark');
    expect(chartThemeName('light')).toBe('cdb-light');
  });
});
