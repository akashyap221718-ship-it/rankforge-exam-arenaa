import { Router } from "express";
import { getCurrentUser, googleCallback, logout, startGoogleAuth } from "../controllers/authController.js";
import { requireAuth, requireCsrf } from "../middlewares/auth.js";
import { authRateLimit } from "../middlewares/rateLimit.js";

const router = Router();
router.get("/google", authRateLimit({ limit: 15, windowMs: 15 * 60 * 1000 }), startGoogleAuth);
router.get("/google/callback", authRateLimit({ limit: 30, windowMs: 15 * 60 * 1000 }), googleCallback);
router.get("/me", getCurrentUser);
router.post("/logout", requireAuth, requireCsrf, logout);
export default router;
