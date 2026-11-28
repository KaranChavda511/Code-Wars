/** Two-letter initials: "priya_dev" → "PD", "ravi" → "RA", "" → "?". */
export const initialsOf = (name) => {
  const s = String(name ?? '').trim();
  if (!s) return '?';
  const parts = s.split(/[._\s-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : s.slice(0, 2)).toUpperCase();
};
