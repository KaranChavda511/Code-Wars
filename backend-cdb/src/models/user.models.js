// src/models/user.models.js
import mongoose from "mongoose";

const solvedChallengeSchema = new mongoose.Schema({
  challengeId: { type: mongoose.Schema.Types.ObjectId, ref: "Challenge" },
  timestamp: { type: Date, default: Date.now },
  attempts: { type: Number, default: 1 },
  timeTaken: Number, // in seconds
  usedHints: [Number],
});

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, maxlength: 30 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Please fill a valid email address"],
    },
    // Never returned by queries unless asked for explicitly with .select("+password").
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    score: { type: Number, default: 0, index: -1 },
    solvedChallenges: [solvedChallengeSchema],
    badges: [{ type: String }],
    powerUps: { type: Number, default: 3, min: 0 },
    // Hints already paid for, so opening the same hint again is free.
    hintsUsed: {
      type: [{ challenge: { type: mongoose.Schema.Types.ObjectId, ref: "Challenge" }, index: Number, _id: false }],
      default: [],
      select: false,
    },
    accuracy: { type: Number, default: 0 },
    lastActive: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

userSchema.virtual("accuracyPercentage").get(function () {
  const solved = this.solvedChallenges ?? [];
  let totalAttempts = 0;
  for (const c of solved) totalAttempts += c.attempts;
  return totalAttempts > 0 ? Math.round((solved.length / totalAttempts) * 100) : 0;
});

// Mongoose 9: pre hooks no longer receive `next`; return (or throw) instead.
userSchema.pre("save", function () {
  this.accuracy = this.get("accuracyPercentage");
});

export default mongoose.model("User", userSchema);
