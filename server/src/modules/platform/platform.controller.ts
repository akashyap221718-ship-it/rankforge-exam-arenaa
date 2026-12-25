import type { RequestHandler } from "express";
import {
  ListEngineeringMaterialsQueryParams,
  ListEngineeringMaterialsResponse,
  ListInterviewQuestionsQueryParams,
  ListInterviewQuestionsResponse,
  ListInterviewRolesResponse,
} from "@workspace/api-zod";
import {
  listEngineeringMaterials as getEngineeringMaterials,
  listInterviewQuestions as getInterviewQuestions,
  listInterviewRoles as getInterviewRoles,
} from "./platform.service";

export const listEngineeringMaterials: RequestHandler = (req, res) => {
  const parsed = ListEngineeringMaterialsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json(ListEngineeringMaterialsResponse.parse(getEngineeringMaterials(parsed.data.branch)));
};

export const listInterviewRoles: RequestHandler = (_req, res) => {
  res.json(ListInterviewRolesResponse.parse(getInterviewRoles()));
};

export const listInterviewQuestions: RequestHandler = (req, res) => {
  const parsed = ListInterviewQuestionsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json(ListInterviewQuestionsResponse.parse(getInterviewQuestions(parsed.data.role)));
};