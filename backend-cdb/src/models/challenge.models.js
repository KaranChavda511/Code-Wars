// src/models/challenge.models.js
import mongoose from "mongoose";

export const DIFFICULTIES = ["Easy", "Medium", "Hard"];
// The solution's entry point is called by name inside the sandbox, so it must be a plain identifier.
export const FUNCTION_NAME_RE = /^[A-Za-z_$][\w$]{0,63}$/;

const testCaseSchema = new mongoose.Schema(
  {
    input: { type: String, required: true }, // JSON-stringified array of arguments
    output: { type: String, required: true }, // JSON-stringified expected return value
    hidden: { type: Boolean, default: false }, // hidden cases are never sent to clients
  },
  { _id: false }
);

const challengeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 20_000 },
    difficulty: { type: String, enum: DIFFICULTIES, default: "Easy" },
    category: { type: String, trim: true, maxlength: 50 },
    functionName: { type: String, required: true, match: FUNCTION_NAME_RE },
    testCases: { type: [testCaseSchema], default: [] },
    expectedOutput: { type: String }, // expected output of the first test case (display only)
    hints: { type: [String], default: [] },
    timeLimit: { type: Number, default: 2, min: 1, max: 10 }, // seconds per test case
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  },
  { timestamps: true }
);

challengeSchema.index({ title: "text", description: "text" });
challengeSchema.index({ createdAt: -1 });

/** Plain object safe to send to players: hidden test cases removed. */
export const toPublicChallenge = (challenge) => {
  const obj = typeof challenge.toObject === "function" ? challenge.toObject() : { ...challenge };
  obj.testCases = (obj.testCases ?? []).filter((tc) => !tc.hidden);
  return obj;
};

export default mongoose.model("Challenge", challengeSchema);
