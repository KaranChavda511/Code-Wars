// Monaco bundled from npm instead of the default jsDelivr CDN, so no third-party script runs
// at runtime and its version is pinned by package-lock. Loaded lazily by ChallengeEditor,
// so the editor's weight only lands on pages that show one.
import { useEffect, useRef, useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { openCommandPalette } from '../CommandPalette/paletteBus.js';

self.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'typescript' || label === 'javascript') return new TsWorker();
    return new EditorWorker();
  },
};

loader.config({ monaco });

/** Monaco theme name per app theme; both are built from the --editor-* tokens. */
const themeName = (theme) => (theme === 'dark' ? 'cdb-dark' : 'cdb-light');

/** A CSS custom property's value, as written in index.css (for the theme on <html>). */
const readToken = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The theme currently on <html> (ThemeProvider writes it before effects run). */
const currentTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/**
 * Any CSS colour (hex, rgb, color-mix(), oklab…) as #rrggbb or #rrggbbaa, which is all Monaco
 * accepts, or null when the token is not set. The browser does the parsing: paint one pixel
 * with the colour and read the pixel back.
 */
const toHex = (cssColor) => {
  if (!cssColor) return null;
  try {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = cssColor;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const hex = [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    return a === 255 ? `#${hex}` : `#${hex}${a.toString(16).padStart(2, '0')}`;
  } catch {
    return null;
  }
};

// Monaco token / colour id → design token. Anything unset falls back to Monaco's vs / vs-dark.
const TOKEN_RULES = [
  ['', '--editor-fg'],
  ['identifier', '--editor-fg'],
  ['keyword', '--editor-keyword'],
  ['string', '--editor-string'],
  ['string.escape', '--editor-string'],
  ['number', '--editor-number'],
  ['comment', '--editor-comment'],
  ['type', '--editor-function'],
  ['type.identifier', '--editor-function'],
  ['delimiter', '--editor-muted'],
];
const THEME_COLORS = [
  ['editor.background', '--editor-bg'],
  ['editor.foreground', '--editor-fg'],
  ['editorGutter.background', '--editor-bg'],
  ['editorLineNumber.foreground', '--editor-gutter'],
  ['editorLineNumber.activeForeground', '--editor-fg'],
  ['editor.lineHighlightBackground', '--editor-line'],
  ['editor.lineHighlightBorder', '--editor-line'],
  ['editor.selectionBackground', '--editor-selection'],
  ['editorCursor.foreground', '--editor-keyword'],
  ['editorIndentGuide.background1', '--editor-border'],
  ['editorWidget.background', '--editor-chrome'],
  ['editorWidget.border', '--editor-border'],
  ['editorSuggestWidget.background', '--editor-chrome'],
  ['editorSuggestWidget.border', '--editor-border'],
  ['editorSuggestWidget.selectedBackground', '--editor-selection'],
  ['editorHoverWidget.background', '--editor-chrome'],
  ['editorHoverWidget.border', '--editor-border'],
];

/**
 * Defines the Monaco theme for `theme` from the --editor-* tokens (read from <html>, which
 * already carries that data-theme). Light uses base 'vs', dark 'vs-dark'. Returns its name.
 */
const defineThemeFromTokens = (monacoApi, theme) => {
  const rules = TOKEN_RULES.map(([token, name]) => {
    const hex = toHex(readToken(name));
    return hex && { token, foreground: hex.slice(1, 7), ...(token === 'comment' && { fontStyle: 'italic' }) };
  }).filter(Boolean);
  const colors = Object.fromEntries(
    THEME_COLORS.map(([id, name]) => [id, toHex(readToken(name))]).filter(([, hex]) => hex)
  );
  const name = themeName(theme);
  monacoApi.editor.defineTheme(name, { base: theme === 'dark' ? 'vs-dark' : 'vs', inherit: true, rules, colors });
  return name;
};

/**
 * Monaco with the app's light / dark editor theme (switches with the app theme) and the code
 * font from the tokens. Ctrl/⌘+K inside the editor opens the command palette (Monaco would
 * otherwise swallow it as a chord prefix).
 * @param {any} props Monaco <Editor> props.
 */
const CodeEditor = ({ options = {}, beforeMount = undefined, onMount = undefined, ...props }) => {
  const { theme } = useTheme();
  const monacoRef = useRef(null);
  // The <Editor> theme prop is set once; later switches go through monaco.editor.setTheme after
  // the theme is defined from the new tokens, so Monaco never sees an undefined theme.
  const [initialTheme] = useState(() => themeName(theme));

  useEffect(() => {
    const monacoApi = monacoRef.current;
    if (!monacoApi) return;
    monacoApi.editor.setTheme(defineThemeFromTokens(monacoApi, theme));
  }, [theme]);

  return (
    <Editor
      {...props}
      theme={initialTheme}
      options={{ ...options, fontFamily: readToken('--font-mono') || undefined }}
      beforeMount={(monacoApi) => {
        monacoRef.current = monacoApi;
        defineThemeFromTokens(monacoApi, currentTheme());
        beforeMount?.(monacoApi);
      }}
      onMount={(editor, monacoApi) => {
        editor.addCommand(monacoApi.KeyMod.CtrlCmd | monacoApi.KeyCode.KeyK, openCommandPalette);
        // The theme may have switched while Monaco loaded: apply the current one.
        monacoApi.editor.setTheme(defineThemeFromTokens(monacoApi, currentTheme()));
        onMount?.(editor, monacoApi);
      }}
    />
  );
};

export default CodeEditor;
