// src/middlewares/adminMiddleware.js
import User from "../models/user.models.js";
import logger from "../utils/logger.js";

// Checks the CURRENT role in the database, not the one baked into the JWT, so a demoted
// admin loses access immediately instead of when their token expires.
const isAdmin = async (req, res, next) => {
  const user = await User.findById(req.user.id).select("role").lean();
  if (user?.role !== "admin") {
    logger.warn(`Admin access denied for user ${req.user.id}`);
    return res.status(403).json({ success: false, message: "Access denied. Admin privileges required." });
  }
  return next();
};

export default isAdmin;
