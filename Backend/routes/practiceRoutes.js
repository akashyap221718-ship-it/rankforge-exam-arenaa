import { Router } from "express";
import { getActivityCalendar, getLeaderboard, getProgress, getRecentActivity, submitAttempt } from "../controllers/practiceController.js";
import { requireAuth, requireCsrf } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { attemptSchema } from "../configuration/validation.js";

const router = Router();
router.use(requireAuth);
router.use(requireCsrf);
router.post("/attempts", validate(attemptSchema), submitAttempt);
router.get("/progress", getProgress);
router.get("/recent-activity", getRecentActivity);
router.get("/activity-calendar", getActivityCalendar);
router.get("/leaderboard", getLeaderboard);
export default router;
