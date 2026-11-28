// src/middlewares/validate.js
import { body, param, query, validationResult } from "express-validator";
import { DIFFICULTIES, FUNCTION_NAME_RE } from "../models/challenge.models.js";
import { MAX_CODE_LENGTH } from "../services/codeExecutor.js";

/** Ends the chain with 400 { success, message, errors } when any validator failed. */
export const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array();
  return res.status(400).json({ success: false, message: errors[0].msg, errors });
};

const rules = (...chain) => [...chain, validate];

// Every value is type-checked, so an object such as { "$ne": null } can never reach a query.
export const objectIdParam = (...names) =>
  rules(...names.map((name) => param(name).isMongoId().withMessage(`Invalid ${name}`)));

// Only trim + lowercase: provider-specific rewriting (dropping +tags, googlemail -> gmail) would
// lock out existing accounts whose stored address still contains those parts.
const normalizeEmail = (value) => String(value).trim().toLowerCase();
const username = () =>
  body("username").isString().trim().isLength({ min: 3, max: 30 }).withMessage("Username must be 3-30 characters");
const email = () =>
  body("email").isString().trim().isEmail().withMessage("Invalid email").customSanitizer(normalizeEmail);
const password = () =>
  body("password").isString().isLength({ min: 8, max: 128 }).withMessage("Password must be 8-128 characters");

export const signupRules = rules(username(), email(), password());
export const loginRules = rules(
  body("email").isString().trim().notEmpty().withMessage("email is required").customSanitizer(normalizeEmail),
  body("password").isString().notEmpty().withMessage("password is required")
);
export const profileRules = rules(username().optional(), email().optional(), password().optional());

// validator's isJSON() rejects numbers/strings even with allow_primitives, but expected outputs are
// often exactly that ("3", "\"abc\""), so accept anything JSON.parse accepts.
const isAnyJson = (value) => {
  JSON.parse(value);
  return true;
};

const challengeFields = (optional) => {
  const req = (chain) => (optional ? chain.optional() : chain);
  return [
    req(body("title").isString().trim().isLength({ min: 1, max: 200 }).withMessage("Title is required (max 200)")),
    body("description").optional().isString().isLength({ max: 20_000 }),
    body("difficulty")
      .optional()
      .isIn(DIFFICULTIES)
      .withMessage(`difficulty must be one of ${DIFFICULTIES.join(", ")}`),
    body("category").optional().isString().trim().isLength({ max: 50 }),
    req(body("functionName").isString().matches(FUNCTION_NAME_RE).withMessage("functionName must be a valid JS identifier")),
    req(body("testCases").isArray({ max: 50 }).withMessage("testCases must be an array (max 50)")),
    body("testCases.*.input").isString().custom(isAnyJson).withMessage("Each test input must be a JSON string"),
    body("testCases.*.output").isString().custom(isAnyJson).withMessage("Each test output must be a JSON string"),
    body("testCases.*.hidden").optional().isBoolean().toBoolean(),
    body("expectedOutput").optional().isString(),
    body("hints").optional().isArray({ max: 10 }),
    body("hints.*").isString().isLength({ max: 1000 }),
    body("timeLimit").optional().isInt({ min: 1, max: 10 }).toInt(),
  ];
};
export const createChallengeRules = rules(...challengeFields(false));
export const updateChallengeRules = rules(param("id").isMongoId().withMessage("Invalid id"), ...challengeFields(true));

const code = () =>
  body("code").isString().isLength({ min: 1, max: MAX_CODE_LENGTH }).withMessage("Code is required");
export const runCodeRules = rules(code(), body("challengeId").isString().isMongoId().withMessage("Invalid challengeId"));

export const createRoomRules = rules(
  body("roomName").isString().trim().isLength({ min: 1, max: 60 }).withMessage("Room name is required (max 60)"),
  body("challenges").isArray({ min: 1, max: 3 }).withMessage("Pick 1-3 challenges"),
  body("challenges.*").isMongoId().withMessage("Invalid challenge id")
);
export const submitRoomRules = rules(
  body("roomId").isString().isLength({ min: 1, max: 100 }).withMessage("roomId is required"),
  code()
);
export const searchRules = rules(
  query("q").isString().trim().isLength({ min: 1, max: 50 }).withMessage("Search needs 1-50 characters")
);

export const roleRules = rules(
  param("id").isMongoId().withMessage("Invalid id"),
  body("role").isIn(["user", "admin"]).withMessage("Invalid role")
);
export const hintRules = rules(
  param("challengeId").isMongoId().withMessage("Invalid challengeId"),
  param("hintIndex").isInt({ min: 0, max: 100 }).withMessage("Invalid hint index").toInt()
);
export const powerUpRules = rules(
  body("type").isIn(["extraTime", "skipChallenge"]).withMessage("Invalid power-up type"),
  body("challengeId").optional().isString().isMongoId().withMessage("Invalid challengeId")
);

const GEMINI_LIMITS = { text: 2000, messages: 20, systemInstruction: 1000 };
const geminiOptions = [
  body("systemInstruction").optional().isString().isLength({ max: GEMINI_LIMITS.systemInstruction }),
  body("temperature").optional().isFloat({ min: 0, max: 2 }).toFloat(),
  body("maxOutputTokens").optional().isInt({ min: 1, max: 2048 }).toInt(),
];
export const geminiGenerateRules = rules(
  body("text")
    .isString()
    .trim()
    .isLength({ min: 1, max: GEMINI_LIMITS.text })
    .withMessage(`text is required (max ${GEMINI_LIMITS.text} chars)`),
  ...geminiOptions
);
export const geminiChatRules = rules(
  body("messages")
    .isArray({ min: 1, max: GEMINI_LIMITS.messages })
    .withMessage(`messages must be a non-empty array (max ${GEMINI_LIMITS.messages})`),
  body("messages.*.role").isIn(["user", "assistant"]).withMessage("message role must be 'user' or 'assistant'"),
  body("messages.*.content").isString().isLength({ min: 1, max: GEMINI_LIMITS.text }),
  ...geminiOptions
);
