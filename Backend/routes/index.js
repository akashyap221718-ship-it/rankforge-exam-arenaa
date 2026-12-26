import { Router } from "express";
import profileRoutes from "./profileRoutes.js";
import questionRoutes from "./questionRoutes.js";
import practiceRoutes from "./practiceRoutes.js";
import materialRoutes from "./materialRoutes.js";
import feedbackRoutes from "./feedbackRoutes.js";
import authRoutes from "./authRoutes.js";
import codingRoutes from "./codingRoutes.js";

const router = Router();
router.use("/auth", authRoutes);
router.use("/profile", profileRoutes);
router.use("/questions", questionRoutes);
router.use("/practice", practiceRoutes);
router.use("/materials", materialRoutes);
router.use("/feedback", feedbackRoutes);
router.use("/coding", codingRoutes);
export default router;
