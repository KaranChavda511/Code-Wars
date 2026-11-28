/** True on macOS / iOS, where shortcuts use ⌘ instead of Ctrl. */
export const isMacPlatform = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(/** @type {any} */ (navigator).userAgentData?.platform ?? navigator.platform ?? '');

/** The label of the shortcut modifier key: '⌘' on Apple platforms, 'Ctrl' elsewhere. */
export const modKeyLabel = () => (isMacPlatform() ? '⌘' : 'Ctrl');
