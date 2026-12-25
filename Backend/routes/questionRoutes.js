import { Router } from "express";
import {
  createQuestion,
  deleteQuestion,
  getAdminQuestion,
  getPracticeQuestion,
  listAdminQuestions,
  listPracticeQuestions,
  updateQuestion,
} from "../controllers/questionController.js";
import { requireAdmin, requireAuth, requireCsrf } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { paginationSchema, questionCreateSchema, questionUpdateSchema } from "../configuration/validation.js";

const router = Router();
router.use(requireAuth);
router.use(requireCsrf);
router.get("/practice", validate(paginationSchema, "query"), listPracticeQuestions);
router.get("/practice/:id", getPracticeQuestion);

router.get("/admin", requireAdmin, validate(paginationSchema, "query"), listAdminQuestions);
router.post("/admin", requireAdmin, validate(questionCreateSchema), createQuestion);
router.get("/admin/:id", requireAdmin, getAdminQuestion);
router.patch("/admin/:id", requireAdmin, validate(questionUpdateSchema), updateQuestion);
router.delete("/admin/:id", requireAdmin, deleteQuestion);
export default router;
