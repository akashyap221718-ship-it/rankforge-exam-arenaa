import { Router } from "express";
import { createFeedback } from "../controllers/feedbackController.js";
import { requireAuth, requireCsrf } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { feedbackSchema } from "../configuration/validation.js";

const router = Router();
router.post("/", requireAuth, requireCsrf, validate(feedbackSchema), createFeedback);
export default router;
