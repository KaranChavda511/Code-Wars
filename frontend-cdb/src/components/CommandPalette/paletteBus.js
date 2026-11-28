// Opens the palette from code that is not under the React provider (e.g. Monaco's Ctrl/⌘+K
// command, registered in CodeEditor). PaletteProvider listens for the event.
export const PALETTE_OPEN_EVENT = 'cdb:palette-open';

export const openCommandPalette = () => {
  window.dispatchEvent(new Event(PALETTE_OPEN_EVENT));
};

/** True for Ctrl+K / ⌘+K without Shift or Alt. */
export const isPaletteHotkey = (e) =>
  (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k';
