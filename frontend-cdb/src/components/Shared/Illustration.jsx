// Small hand-drawn spot illustrations for empty, error and 404 states. They reuse the editor
// motif (a code window) in the app palette, so they read as part of the product, not stock art.
const Window = ({ children, accent = 'var(--accent-bright)' }) => (
  <>
    <rect x="12" y="14" width="136" height="92" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
    <path d="M12 24a10 10 0 0 1 10-10h116a10 10 0 0 1 10 10v8H12z" fill="var(--surface-3)" />
    <circle cx="24" cy="23" r="2.5" fill={accent} />
    <circle cx="33" cy="23" r="2.5" fill="var(--border-strong)" />
    <circle cx="42" cy="23" r="2.5" fill="var(--border-strong)" />
    {children}
  </>
);

const SCENES = {
  // Nothing here yet: an editor with placeholder lines and a blinking-style caret.
  empty: (
    <Window>
      <rect x="26" y="46" width="44" height="6" rx="3" fill="var(--accent-border)" />
      <rect x="26" y="60" width="72" height="6" rx="3" fill="var(--border)" />
      <rect x="38" y="74" width="54" height="6" rx="3" fill="var(--border)" />
      <rect x="26" y="88" width="3" height="10" rx="1.5" fill="var(--accent-bright)" />
      <circle cx="128" cy="98" r="18" fill="var(--accent-soft)" stroke="var(--accent-border-strong)" strokeWidth="1.5" />
      <path d="M128 90v16M120 98h16" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    </Window>
  ),
  // Couldn't load: a window whose content is a broken connection.
  error: (
    <Window accent="var(--danger)">
      <path d="M40 70h22l6-10 8 20 6-10h10" fill="none" stroke="var(--border-strong)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M100 70h22" stroke="var(--border-strong)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 5" />
      <circle cx="128" cy="98" r="18" fill="var(--danger-soft)" stroke="var(--danger-border)" strokeWidth="1.5" />
      <path d="m122 92 12 12m0-12-12 12" stroke="var(--danger)" strokeWidth="2.5" strokeLinecap="round" />
    </Window>
  ),
  // 404: braces around nothing.
  notFound: (
    <Window>
      <path d="M58 48c-8 0-8 6-8 12s-4 8-8 8c4 0 8 2 8 8s0 12 8 12" fill="none" stroke="var(--accent-bright)" strokeWidth="3" strokeLinecap="round" />
      <path d="M102 48c8 0 8 6 8 12s4 8 8 8c-4 0-8 2-8 8s0 12-8 12" fill="none" stroke="var(--accent-bright)" strokeWidth="3" strokeLinecap="round" />
      <path d="M70 68h20" stroke="var(--border-strong)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 6" />
    </Window>
  ),
  // No rooms / no players: an empty podium.
  podium: (
    <>
      <rect x="20" y="70" width="40" height="36" rx="4" fill="var(--surface-3)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <rect x="60" y="52" width="40" height="54" rx="4" fill="var(--accent-soft)" stroke="var(--accent-border-strong)" strokeWidth="1.5" />
      <rect x="100" y="80" width="40" height="26" rx="4" fill="var(--surface-3)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <path d="M72 34h16v6a8 8 0 0 1-16 0z" fill="none" stroke="var(--accent-bright)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M80 48v4" stroke="var(--accent-bright)" strokeWidth="2" strokeLinecap="round" />
      <path d="M14 106h132" stroke="var(--border-strong)" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
};

/** @param {{ name: 'empty' | 'error' | 'notFound' | 'podium', size?: number }} props */
const Illustration = ({ name, size = 128 }) => (
  <svg
    className="illustration"
    viewBox="0 0 160 120"
    width={size}
    height={(size * 120) / 160}
    aria-hidden="true"
    focusable="false"
  >
    {SCENES[name] ?? SCENES.empty}
  </svg>
);

export default Illustration;
