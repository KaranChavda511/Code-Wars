import { describe, expect, it } from "vitest";
import { TIERS, tierFor } from "../src/services/tiers.js";

describe("tierFor", () => {
  it.each([
    [0, "Unranked", "Rookie", 1],
    [1, "Rookie", "Challenger", 74],
    [74, "Rookie", "Challenger", 1],
    [75, "Challenger", "Elite", 75],
    [145, "Challenger", "Elite", 5],
    [150, "Elite", "Apex", 150],
    [299, "Elite", "Apex", 1],
    [300, "Apex", null, 0],
    [460, "Apex", null, 0],
  ])("score %i is %s (next %s, %i to go)", (score, name, next, toNext) => {
    const tier = tierFor(score);
    expect(tier.name).toBe(name);
    expect(tier.next?.name ?? null).toBe(next);
    expect(tier.toNext).toBe(toNext);
  });

  it("treats bad input as zero", () => {
    expect(tierFor(-20).name).toBe("Unranked");
    expect(tierFor(undefined).name).toBe("Unranked");
  });

  it("covers every score with exactly one band", () => {
    const sorted = [...TIERS].sort((a, b) => a.min - b.min);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].min).toBe(sorted[i - 1].max + 1);
  });
});
