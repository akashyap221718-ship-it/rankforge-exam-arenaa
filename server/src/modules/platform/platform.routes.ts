import { Router } from "express";
import {
  listEngineeringMaterials,
  listInterviewQuestions,
  listInterviewRoles,
} from "./platform.controller";

const router = Router();

router.get("/engineering/materials", listEngineeringMaterials);
router.get("/interview/roles", listInterviewRoles);
router.get("/interview/questions", listInterviewQuestions);

export default router;