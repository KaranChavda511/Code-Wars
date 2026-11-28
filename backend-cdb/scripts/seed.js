// scripts/seed.js — realistic demo data for local review: `npm run seed` (add `-- --dry-run` to preview).
//
// Safe to re-run: demo users are matched by their @demo.codewars.dev email and updated in place,
// demo challenges by title, and every demo user's submissions/rooms are rebuilt. Accounts and
// challenges that are not demo data are never deleted or overwritten (existing challenges only get
// a difficulty, category and hints where those are missing). Generation is deterministic (seeded
// PRNG), and every scoring rule matches the API: points only for a first correct solve, 5 points
// per hint, no points for your own challenges.
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../src/config/db.js";
import Challenge from "../src/models/challenge.models.js";
import MultiplayerSession from "../src/models/multiplayerSession.models.js";
import Submission from "../src/models/submission.models.js";
import User from "../src/models/user.models.js";
import { executeSolution } from "../src/services/codeExecutor.js";
import { EXISTING_CHALLENGES, NEW_CHALLENGES } from "./seed-data/challenges.js";

const DRY_RUN = process.argv.includes("--dry-run");
const DEMO_DOMAIN = "demo.codewars.dev";
const DEMO_PASSWORD = "CodeWars@2026";
const BASE_SCORE = { Easy: 10, Medium: 20, Hard: 30 };
const HINT_COST = 5;
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();

const print = (...parts) => process.stdout.write(`${parts.join(" ")}\n`);

// ── Deterministic randomness ─────────────────────────────────────────────
let state = 20261109;
const rand = () => {
  state = (state + 0x6d2b79f5) | 0;
  let x = Math.imul(state ^ (state >>> 15), 1 | state);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (list) => list[Math.floor(rand() * list.length)];
const chance = (p) => rand() < p;
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const daysAgo = (min, max) => new Date(NOW - int(min * 24, max * 24) * 60 * 60 * 1000 - int(0, 59) * 60 * 1000);

// ── People ───────────────────────────────────────────────────────────────
// persona → [min solved, max solved, accuracy-ish skill, joined days ago range]
const PERSONAS = {
  power: { solved: [24, 36], skill: 0.85, joined: [90, 180] },
  regular: { solved: [10, 22], skill: 0.65, joined: [45, 150] },
  casual: { solved: [3, 9], skill: 0.45, joined: [15, 90] },
  new: { solved: [0, 2], skill: 0.35, joined: [1, 10] },
};

const PEOPLE = [
  ["Aarav Mehta", "aarav.codes", "power"],
  ["Priya Sharma", "priya_dev", "power", "admin"],
  ["Rohan Kapoor", "rohan_k", "regular"],
  ["Meera Iyer", "meera.js", "regular"],
  ["Kabir Singh", "kabir_builds", "power"],
  ["Ananya Rao", "ananya.s", "regular"],
  ["Vikram Desai", "vikram_dsa", "power"],
  ["Isha Patel", "isha_patel", "casual"],
  ["Arjun Nair", "arjun.dev", "regular"],
  ["Sneha Reddy", "sneha.r", "casual"],
  ["Nikhil Joshi", "dev_nikhil", "regular"],
  ["Tanvi Kulkarni", "tanvi.codes", "casual"],
  ["Yash Agarwal", "yash_algo", "power"],
  ["Riya Malhotra", "riya_m", "casual"],
  ["Aditya Kumar", "aditya.k", "regular"],
  ["Neha Gupta", "neha_writes_code", "casual"],
  ["Harsh Vardhan", "harsh_v", "new"],
  ["Pooja Bhat", "pooja.dev", "regular"],
  ["Siddharth Menon", "siddharth.io", "regular"],
  ["Kavya Nair", "kavya_n", "casual"],
  ["Omkar Bhosale", "omkar.b", "new"],
  ["Zoya Khan", "zoya_k", "casual"],
  ["Rahul Verma", "rahul_byte", "regular"],
  ["Diya Shah", "diya.s", "new"],
  ["Manav Pandey", "manav.p", "casual"],
  ["Ira Chatterjee", "ira_codes", "regular"],
  ["Kunal Thakur", "kunal.t", "casual"],
  ["Sara Lee", "sara_lee", "regular"],
  ["Leo Martin", "leo.martin", "casual"],
  ["Emma Fischer", "emma.dev", "regular"],
  ["Noah Kim", "noah_k", "new"],
  ["Mia Chen", "mia.chen", "power"],
  ["CDB Admin", "cdb_admin", "regular", "admin", "admin"],
  ["Demo Player", "demo_player", "regular", "user", "demo"],
];

const emailFor = (name, override) =>
  `${override ?? name.toLowerCase().replace(/[^a-z ]/g, "").trim().replace(/\s+/g, ".")}@${DEMO_DOMAIN}`;

const ROOM_NAMES = [
  "Lunch break sprint", "DP practice duel", "Strings speedrun", "Weekend warmup", "Interview prep #3",
  "Team Alpha vs Beta", "Late night grind", "Hackathon warmup", "Two pointers only", "Friday DSA club",
  "Recursion rumble", "Quick 1v1",
];
const WAITING_ROOMS = ["Evening arrays scrim", "Mock interview round", "Newbies welcome: Easy only"];

const FAIL_ERRORS = [
  null,
  null,
  "TypeError: Cannot read properties of undefined (reading 'length')",
  "RangeError: Maximum call stack size exceeded",
  "Time limit exceeded",
];

// ── Challenge validation (runs every reference solution in the real sandbox) ──
const validate = async (challenges) => {
  const failures = [];
  for (const ch of challenges) {
    const result = await executeSolution(ch.solution, ch);
    if (!result.success) {
      const bad = result.testResults.map((r, i) => (r.passed ? null : `#${i + 1} got ${JSON.stringify(r.output)} want ${JSON.stringify(r.expected)} ${r.error ?? ""}`)).filter(Boolean);
      failures.push(`${ch.title}: ${bad.join("; ")}`);
    }
  }
  return failures;
};

// ── Activity generation ──────────────────────────────────────────────────
const testResultsFor = (challenge, passed) =>
  challenge.testCases.map((tc, i) => {
    const ok = passed === "all" || i < passed;
    let input;
    let expected;
    try {
      input = JSON.parse(tc.input);
      expected = JSON.parse(tc.output);
    } catch {
      input = tc.input;
      expected = tc.output;
    }
    return ok
      ? { passed: true, input, output: expected, expected, runtime: Number((rand() * 2.5 + 0.2).toFixed(2)) }
      : { passed: false, input, output: null, expected, error: pick(FAIL_ERRORS) ?? undefined, runtime: Number((rand() * 3).toFixed(2)) };
  });

const buggyVersion = (code) => code.replace(/return /, "return /* first attempt */ ");

const buildActivity = (user, persona, challenges, ownChallengeIds) => {
  const p = PERSONAS[persona];
  const target = int(...p.solved);
  // Easier challenges first for weaker personas; strong players spread across everything.
  const weight = { Easy: 0, Medium: persona === "power" ? 0.3 : 0.8, Hard: persona === "power" ? 0.5 : 1.6 };
  const ordered = shuffle(challenges)
    .filter((c) => !ownChallengeIds.has(String(c._id)))
    .sort((a, b) => weight[a.difficulty] + rand() * 1.2 - (weight[b.difficulty] + rand() * 1.2));
  const solved = ordered.slice(0, target);
  const attemptedOnly = ordered.slice(target, target + int(0, persona === "new" ? 1 : 3));

  const start = user.createdAt.getTime() + DAY;
  const span = Math.max(NOW - 2 * 60 * 60 * 1000 - start, DAY);
  const times = solved.map(() => start + rand() * span).sort((a, b) => a - b);

  const submissions = [];
  const solvedChallenges = [];
  const hintsUsed = [];
  let score = 0;

  solved.forEach((challenge, idx) => {
    const solvedAt = new Date(times[idx]);
    const failedTries = challenge.difficulty === "Hard" ? int(1, 3) : challenge.difficulty === "Medium" ? int(0, 2) : chance(1 - p.skill) ? 1 : 0;
    for (let k = failedTries; k >= 1; k--) {
      const at = new Date(solvedAt.getTime() - k * int(3, 25) * 60 * 1000);
      const passedCount = int(0, Math.max(0, challenge.testCases.length - 1));
      submissions.push({
        user: user._id,
        challenge: challenge._id,
        code: buggyVersion(challenge.solution),
        language: "javascript",
        testResults: testResultsFor(challenge, passedCount),
        isCorrect: false,
        score: Math.floor(BASE_SCORE[challenge.difficulty] * (passedCount / challenge.testCases.length)),
        runtime: Number((rand() * 2).toFixed(2)),
        createdAt: at,
      });
    }
    const base = BASE_SCORE[challenge.difficulty];
    submissions.push({
      user: user._id,
      challenge: challenge._id,
      code: challenge.solution,
      language: "javascript",
      testResults: testResultsFor(challenge, "all"),
      isCorrect: true,
      score: base,
      runtime: Number((rand() * 1.8 + 0.2).toFixed(2)),
      createdAt: solvedAt,
    });

    const usedHints = [];
    if (challenge.hints?.length && chance(challenge.difficulty === "Hard" ? 0.4 : 0.15)) {
      usedHints.push(0);
      hintsUsed.push({ challenge: challenge._id, index: 0 });
      score -= HINT_COST;
    }
    score += base;
    solvedChallenges.push({
      challengeId: challenge._id,
      timestamp: solvedAt,
      attempts: failedTries + 1,
      timeTaken: challenge.difficulty === "Hard" ? int(900, 3600) : challenge.difficulty === "Medium" ? int(300, 1500) : int(60, 600),
      usedHints,
    });
  });

  attemptedOnly.forEach((challenge) => {
    for (let k = 0; k < int(1, 2); k++) {
      const passedCount = int(0, Math.max(0, challenge.testCases.length - 1));
      submissions.push({
        user: user._id,
        challenge: challenge._id,
        code: buggyVersion(challenge.solution),
        language: "javascript",
        testResults: testResultsFor(challenge, passedCount),
        isCorrect: false,
        score: Math.floor(BASE_SCORE[challenge.difficulty] * (passedCount / challenge.testCases.length)),
        runtime: Number((rand() * 2).toFixed(2)),
        createdAt: new Date(NOW - int(1, 72) * 60 * 60 * 1000),
      });
    }
  });

  const totalAttempts = solvedChallenges.reduce((sum, s) => sum + s.attempts, 0);
  const lastActivity = submissions.reduce((max, s) => Math.max(max, s.createdAt.getTime()), user.createdAt.getTime());
  return {
    submissions,
    solvedChallenges,
    hintsUsed,
    score: Math.max(0, score),
    accuracy: totalAttempts ? Math.round((solvedChallenges.length / totalAttempts) * 100) : 0,
    lastActive: new Date(lastActivity),
    hardSolved: solved.some((c) => c.difficulty === "Hard"),
    firstTry: solvedChallenges.filter((s) => s.attempts === 1).length,
  };
};

const buildGames = (players, challenges) => {
  const pool = challenges.filter((c) => c.difficulty !== "Hard");
  const veterans = players.filter((p) => p.persona !== "new");
  const winners = new Set();
  const games = ROOM_NAMES.map((roomName, g) => {
    const startedAt = daysAgo(1 + g * 3, 3 + g * 3);
    const eligible = veterans.filter((p) => p.doc.createdAt < startedAt);
    const seats = shuffle(eligible).slice(0, int(2, 5));
    const rounds = shuffle(pool).slice(0, int(1, 3));
    const timerDuration = pick([120, 180]);
    const playerDocs = seats.map((p) => ({ user: p.doc._id, socketId: null, submissions: [] }));
    const results = rounds.map((challenge, r) => {
      const roundStart = startedAt.getTime() + r * (timerDuration + 20) * 1000;
      const rankings = [];
      seats.forEach((p, i) => {
        if (!chance(0.85)) return;
        const correct = chance(PERSONAS[p.persona].skill);
        const submissionTime = new Date(roundStart + int(25, timerDuration - 5) * 1000);
        playerDocs[i].submissions.push({ challengeId: challenge._id, code: correct ? challenge.solution : buggyVersion(challenge.solution), correct, submissionTime });
        if (correct) rankings.push({ user: p.doc._id, submissionTime });
      });
      rankings.sort((a, b) => a.submissionTime.getTime() - b.submissionTime.getTime());
      if (rankings[0]) winners.add(String(rankings[0].user));
      return { challengeId: challenge._id, rankings };
    });
    return {
      roomId: `room-${randomUUID()}`,
      roomName,
      owner: seats[0].doc._id,
      challenges: rounds.map((c) => c._id),
      currentChallengeIndex: rounds.length - 1,
      players: playerDocs,
      status: "completed",
      challengeStartTime: new Date(startedAt.getTime() + (rounds.length - 1) * (timerDuration + 20) * 1000),
      timerDuration,
      results,
      createdAt: new Date(startedAt.getTime() - int(2, 15) * 60 * 1000),
    };
  });

  const waiting = WAITING_ROOMS.map((roomName, i) => {
    const seats = shuffle(veterans).slice(0, int(1, 3));
    const rounds = shuffle(i === 2 ? pool.filter((c) => c.difficulty === "Easy") : pool).slice(0, int(1, 3));
    return {
      roomId: `room-${randomUUID()}`,
      roomName,
      owner: seats[0].doc._id,
      challenges: rounds.map((c) => c._id),
      currentChallengeIndex: 0,
      players: seats.map((p) => ({ user: p.doc._id, socketId: null, submissions: [] })),
      status: "waiting",
      timerDuration: 120,
      results: [],
      createdAt: new Date(NOW - int(2, 40) * 60 * 1000),
    };
  });
  return { games: [...games, ...waiting], winners };
};

const badgesFor = (a, wonBattle) => {
  const badges = [];
  const n = a.solvedChallenges.length;
  if (n >= 1) badges.push("First Solve");
  if (n >= 10) badges.push("Problem Solver");
  if (n >= 25) badges.push("Algorithm Ace");
  if (a.hardSolved) badges.push("Hard Hitter");
  if (a.firstTry >= 5) badges.push("Clean Coder");
  if (wonBattle) badges.push("Battle Winner");
  return badges;
};

// ── Main ─────────────────────────────────────────────────────────────────
const main = async () => {
  print(`Validating ${NEW_CHALLENGES.length} new challenges against their reference solutions...`);
  const failures = await validate(NEW_CHALLENGES);
  if (failures.length) {
    print("Seed aborted, these challenges have wrong tests or solutions:");
    failures.forEach((f) => print(`  - ${f}`));
    process.exitCode = 1;
    return;
  }
  print("  all new challenges pass their own tests");

  await connectDB();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // Users first (challenges need an author).
  const userDocs = PEOPLE.map(([name, username, persona, role = "user", emailOverride]) => {
    const joined = daysAgo(...PERSONAS[persona].joined);
    return {
      persona,
      doc: {
        _id: new mongoose.Types.ObjectId(),
        username,
        email: emailFor(name, emailOverride),
        password: passwordHash,
        role,
        powerUps: username === "demo_player" ? 2 : int(0, 3), // demo account can try the Skip flow
        createdAt: joined,
      },
    };
  });
  const existingDemo = await User.find({ email: { $in: userDocs.map((u) => u.doc.email) } }).select("_id email").lean();
  const idByEmail = new Map(existingDemo.map((u) => [u.email, u._id]));
  userDocs.forEach((u) => {
    if (idByEmail.has(u.doc.email)) u.doc._id = idByEmail.get(u.doc.email);
  });
  const author = userDocs.find((u) => u.doc.username === "cdb_admin").doc;

  // Challenges: new ones upserted by title, existing ones only enriched where fields are missing.
  const existing = await Challenge.find({ title: { $in: Object.keys(EXISTING_CHALLENGES) } }).lean();
  const newTitles = NEW_CHALLENGES.map((c) => c.title);
  const alreadyThere = new Set((await Challenge.find({ title: { $in: newTitles } }).select("title").lean()).map((c) => c.title));

  if (!DRY_RUN) {
    await Challenge.bulkWrite(
      NEW_CHALLENGES.map((c, i) => ({
        updateOne: {
          filter: { title: c.title },
          update: {
            $set: {
              description: c.description,
              difficulty: c.difficulty,
              category: c.category,
              functionName: c.functionName,
              testCases: c.testCases,
              expectedOutput: c.testCases[0].output,
              hints: c.hints,
              timeLimit: c.timeLimit ?? 2,
              createdBy: author._id,
            },
            $setOnInsert: { title: c.title, createdAt: new Date(NOW - (170 - i * 5) * DAY), updatedAt: new Date(NOW - (170 - i * 5) * DAY) },
          },
          upsert: true,
        },
      })),
      { timestamps: false }
    );
    for (const ch of existing) {
      const meta = EXISTING_CHALLENGES[ch.title];
      const $set = {};
      if (!ch.difficulty) $set.difficulty = meta.difficulty;
      if (!ch.category) $set.category = meta.category;
      if (!ch.hints?.length && meta.hints.length) $set.hints = meta.hints;
      if (Object.keys($set).length) await Challenge.updateOne({ _id: ch._id }, { $set }, { timestamps: false });
    }
  }

  // Working set of challenges with a known-good solution for submission code.
  const fresh = DRY_RUN ? [] : await Challenge.find({ title: { $in: newTitles } }).lean();
  const solutionByTitle = new Map(NEW_CHALLENGES.map((c) => [c.title, c.solution]));
  const pool = fresh.map((c) => ({ ...c, solution: solutionByTitle.get(c.title) }));
  if (!DRY_RUN) {
    const enriched = await Challenge.find({ title: { $in: Object.keys(EXISTING_CHALLENGES) } }).lean();
    for (const c of enriched) {
      const solution = EXISTING_CHALLENGES[c.title].solution;
      const check = await executeSolution(solution, c);
      if (check.success) pool.push({ ...c, solution });
      else print(`  note: "${c.title}" is used without demo submissions (its stored tests don't match a standard solution)`);
    }
  }

  // Activity.
  const ownByUser = new Map([[String(author._id), new Set(pool.filter((c) => String(c.createdBy) === String(author._id)).map((c) => String(c._id)))]]);
  const activity = userDocs.map((u) => buildActivity(u.doc, u.persona, pool, ownByUser.get(String(u.doc._id)) ?? new Set()));
  const { games, winners } = DRY_RUN ? { games: [], winners: new Set() } : buildGames(userDocs, pool);

  const finalUsers = userDocs.map((u, i) => {
    const a = activity[i];
    return {
      ...u.doc,
      score: a.score,
      solvedChallenges: a.solvedChallenges,
      hintsUsed: a.hintsUsed,
      accuracy: a.accuracy,
      badges: badgesFor(a, winners.has(String(u.doc._id))),
      lastActive: a.lastActive,
      updatedAt: a.lastActive,
    };
  });
  const submissions = activity.flatMap((a) => a.submissions);

  if (DRY_RUN) {
    print(`Dry run: would upsert ${finalUsers.length} demo users and ${NEW_CHALLENGES.length} challenges (${alreadyThere.size} already present), and enrich ${existing.length} existing challenges.`);
    return;
  }

  const demoIds = finalUsers.map((u) => u._id);
  const removedSubs = await Submission.deleteMany({ user: { $in: demoIds } });
  const removedRooms = await MultiplayerSession.deleteMany({ owner: { $in: demoIds } });
  await User.bulkWrite(
    finalUsers.map(({ _id, email, ...rest }) => ({
      updateOne: { filter: { email }, update: { $set: rest, $setOnInsert: { _id } }, upsert: true },
    })),
    { timestamps: false }
  );
  await Submission.insertMany(submissions, { ordered: false });
  await MultiplayerSession.insertMany(games, { ordered: false });

  const totals = {
    users: await User.countDocuments(),
    challenges: await Challenge.countDocuments(),
    submissions: await Submission.countDocuments(),
    rooms: await MultiplayerSession.countDocuments(),
  };
  print(
    `Seeded ${finalUsers.length} demo users, ${NEW_CHALLENGES.length} challenges (${NEW_CHALLENGES.length - alreadyThere.size} new), ` +
      `${submissions.length} submissions (replaced ${removedSubs.deletedCount}), ${games.length} rooms (replaced ${removedRooms.deletedCount}).`
  );
  print(`Database now: ${totals.users} users, ${totals.challenges} challenges, ${totals.submissions} submissions, ${totals.rooms} rooms.`);
  print(`Demo logins (password for all: ${DEMO_PASSWORD}):`);
  print(`  admin   admin@${DEMO_DOMAIN}   (cdb_admin)`);
  print(`  admin   priya.sharma@${DEMO_DOMAIN}   (priya_dev, top player)`);
  print(`  player  demo@${DEMO_DOMAIN}   (demo_player)`);
};

try {
  await main();
} catch (error) {
  process.stderr.write(`Seed failed: ${error.stack ?? error.message}\n`);
  process.exitCode = 1;
} finally {
  await disconnectDB().catch(() => {});
}
