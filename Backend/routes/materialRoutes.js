import { Router } from "express";
import { listEngineeringMaterials, listInterviewQuestions, listInterviewRoles } from "../controllers/materialController.js";

const router = Router();
router.get("/engineering", listEngineeringMaterials);
router.get("/interview/roles", listInterviewRoles);
router.get("/interview/questions", listInterviewQuestions);
export default router;
