// src/routes/index.js
// All API routes. Each router validates its input before the controller runs; controllers are
// async and simply throw (Express 5 forwards rejections to the error handler).
import { Router } from "express";
import * as admin from "../controllers/adminController.js";
import * as challenge from "../controllers/challengeController.js";
import { runCode } from "../controllers/codeController.js";
import { chat, generate } from "../controllers/geminiController.js";
import { getHint } from "../controllers/HintController.js";
import * as insights from "../controllers/insightsController.js";
import { getLeaderboard, getUserStats } from "../controllers/LeaderboardController.js";
import * as multiplayer from "../controllers/multiplayerGameController.js";
import { usePowerUp } from "../controllers/PowerupController.js";
import { submitSolution } from "../controllers/submissionController.js";
import * as user from "../controllers/userController.js";
import isAdmin from "../middlewares/adminMiddleware.js";
import isLoggedIn, { optionalAuth } from "../middlewares/authMiddleware.js";
import { aiLimiter, authLimiter, codeLimiter } from "../middlewares/rateLimiter.js";
import * as v from "../middlewares/validate.js";

const users = Router()
  .post("/signup", authLimiter, v.signupRules, user.signup)
  .post("/login", authLimiter, v.loginRules, user.login)
  .post("/logout", user.logout)
  .get("/me", isLoggedIn, user.getCurrentUser)
  .put("/profile", isLoggedIn, v.profileRules, user.updateProfile);

const challenges = Router()
  .get("/", optionalAuth, challenge.getAllChallenges)
  .get("/recommended", isLoggedIn, insights.getRecommended) // before /:id
  .get("/:id", v.objectIdParam("id"), challenge.getChallengeById)
  .get("/:id/stats", optionalAuth, v.objectIdParam("id"), insights.getChallengeStats)
  .post("/", isLoggedIn, v.createChallengeRules, challenge.createChallenge)
  .put("/:id", isLoggedIn, v.updateChallengeRules, challenge.updateChallenge)
  .delete("/:id", isLoggedIn, v.objectIdParam("id"), challenge.deleteChallenge);

const code = Router().post("/run", isLoggedIn, codeLimiter, v.runCodeRules, runCode);

const submissions = Router().post("/submit", isLoggedIn, codeLimiter, v.runCodeRules, submitSolution);

const leaderboard = Router()
  .get("/", getLeaderboard)
  .get("/history", insights.getTopHistory)
  .get("/user/:userId", v.objectIdParam("userId"), getUserStats)
  .get("/user/:userId/history", v.objectIdParam("userId"), insights.getUserHistory);

const multiplayerRoutes = Router()
  .use(isLoggedIn)
  .get("/rooms", multiplayer.listRooms)
  .get("/rooms/recent", multiplayer.recentRooms)
  .get("/mine", multiplayer.myRooms)
  .post("/quick-match", multiplayer.quickMatch)
  .post(["/room", "/rooms"], v.createRoomRules, multiplayer.createMultiplayerRoom) // frontend uses /rooms
  .get("/room/:roomId", multiplayer.getRoom)
  .post("/room/:roomId/join", multiplayer.joinMultiplayerRoom)
  .post("/room/:roomId/start", multiplayer.startMultiplayerGame)
  .post("/room/:roomId/leave", multiplayer.leaveRoom)
  .post("/submit", codeLimiter, v.submitRoomRules, multiplayer.submitMultiplayerSolution);

const hints = Router().get("/:challengeId/:hintIndex", isLoggedIn, v.hintRules, getHint);

const powerups = Router().post("/", isLoggedIn, v.powerUpRules, usePowerUp);

const adminRoutes = Router()
  .use(isLoggedIn, isAdmin)
  .get("/users", admin.getAllUsers)
  .delete("/users/:id", v.objectIdParam("id"), admin.deleteUser)
  .put("/users/:id/role", v.roleRules, admin.updateUserRole)
  .get("/stats", admin.getSystemStats);

const gemini = Router()
  .use(isLoggedIn, aiLimiter)
  .post("/generate", v.geminiGenerateRules, generate)
  .post("/chat", v.geminiChatRules, chat);

const stats = Router().get("/platform", insights.getPlatformStats);

export default Router()
  .get("/tiers", insights.getTiers)
  .get("/search", optionalAuth, v.searchRules, insights.searchAll)
  .use("/stats", stats)
  .use("/users", users)
  .use("/challenges", challenges)
  .use("/code", code)
  .use("/submissions", submissions)
  .use("/leaderboard", leaderboard)
  .use("/multiplayer", multiplayerRoutes)
  .use("/hints", hints)
  .use("/powerups", powerups)
  .use("/admin", adminRoutes)
  .use("/gemini", gemini);
