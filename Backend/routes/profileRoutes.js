import { Router } from "express";
import { getProfile, updateProfile } from "../controllers/profileController.js";
import { requireAuth, requireCsrf } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { profileUpdateSchema } from "../configuration/validation.js";

const router = Router();
router.use(requireAuth);
router.use(requireCsrf);
router.get("/", getProfile);
router.patch("/", validate(profileUpdateSchema), updateProfile);
export default router;
