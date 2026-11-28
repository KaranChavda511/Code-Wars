// Formatting for the tier object the API returns (GET /users/me, /leaderboard/user/:id):
// { name, level, min, next: { name, min } | null, toNext }. The bands live on the server
// (GET /tiers); these helpers only turn the object into copy and progress.

/** @typedef {{ name: string, level: number, min: number, next: { name: string, min: number } | null, toNext: number }} Tier */

const pts = (n) => `${n} ${n === 1 ? 'pt' : 'pts'}`;

/**
 * "30 pts to Apex", or "Top tier" at the highest band. Empty string without a tier.
 * @param {Tier | null | undefined} tier
 */
export const formatToNext = (tier) => {
  if (!tier) return '';
  if (!tier.next) return 'Top tier';
  return `${pts(Math.max(0, tier.toNext ?? 0))} to ${tier.next.name}`;
};

/**
 * One line for the HUD rank badge tooltip: "Elite tier · rank 4 · 30 pts to Apex".
 * Missing parts are left out.
 * @param {Tier | null | undefined} tier
 * @param {number | null | undefined} rank
 */
export const describeTier = (tier, rank) =>
  [tier?.name && `${tier.name} tier`, Number.isFinite(rank) && `rank ${rank}`, formatToNext(tier)]
    .filter(Boolean)
    .join(' · ');

/**
 * Progress through the current band, 0..1 (1 at the top tier).
 * @param {Tier | null | undefined} tier
 * @param {number} score
 */
export const tierProgress = (tier, score) => {
  if (!tier) return 0;
  if (!tier.next) return 1;
  const span = tier.next.min - tier.min;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, ((score ?? 0) - tier.min) / span));
};
