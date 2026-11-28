// src/services/tiers.js
// Score bands shown across the Arena UI (HUD badge, ladder, profile, the Accepted result).
export const TIERS = [
  { name: "Apex", level: 4, min: 300, max: null },
  { name: "Elite", level: 3, min: 150, max: 299 },
  { name: "Challenger", level: 2, min: 75, max: 149 },
  { name: "Rookie", level: 1, min: 1, max: 74 },
  { name: "Unranked", level: 0, min: 0, max: 0 },
];

/** Tier for a score, plus the next tier and the points still needed to reach it. */
export const tierFor = (score = 0) => {
  const s = Math.max(0, Number(score) || 0);
  const index = TIERS.findIndex((t) => s >= t.min);
  const tier = TIERS[index === -1 ? TIERS.length - 1 : index];
  const next = index > 0 ? TIERS[index - 1] : null;
  return {
    name: tier.name,
    level: tier.level,
    min: tier.min,
    next: next ? { name: next.name, min: next.min } : null,
    toNext: next ? next.min - s : 0,
  };
};
