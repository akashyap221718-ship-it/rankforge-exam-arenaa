import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { collection, Feedback, Job, nextId } from "@workspace/db";
import {
  CreateFeedbackBody,
  CreateFeedbackResponse,
  GetCodingProblemParams,
  GetCodingProblemResponse,
  ListCodingProblemsQueryParams,
  ListCodingProblemsResponse,
  ListCodingSubmissionsQueryParams,
  RunCodingSolutionBody,
  RunCodingSolutionResponse,
  ListJobsQueryParams,
  ListJobsResponse,
  SubmitCodingSolutionBody,
  ListCodingSubmissionsResponse,
  SubmitCodingSolutionResponse,
} from "@workspace/api-zod";
import { getAuthenticatedUserId } from "../lib/learner";
import { CodingError, getProblem, listProblems, listSubmissions, runCode, submitCode } from "../lib/coding";
import { allowRun } from "../lib/judge";
import platformStaticRoutes from "../modules/platform/platform.routes";

const router: IRouter = Router();

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

router.use((req, res, next) => {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
});

router.use(platformStaticRoutes);

router.get("/jobs", async (req, res, next) => {
  try {
    const parsed = ListJobsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const filters: Record<string, unknown> = { active: 1 };
    if (parsed.data.search) {
      const search = new RegExp(escapeRegExp(parsed.data.search), "i");
      filters.$or = [{ title: search }, { company: search }];
    }
    if (parsed.data.workType) filters.workType = parsed.data.workType;
    if (parsed.data.location) filters.location = new RegExp(escapeRegExp(parsed.data.location), "i");
    const jobs = await collection<Job>("jobs").find(filters).sort({ updatedAt: 1 }).toArray();
    res.json(ListJobsResponse.parse(jobs.map((job) => ({
      ...job,
      salary: job.salary ?? null,
      applicationDeadline: job.applicationDeadline ?? null,
      updatedAt: job.updatedAt.toISOString(),
    }))));
  } catch (error) {
    next(error);
  }
});

function requireUser(req: Parameters<typeof getAuthenticatedUserId>[0], res: import("express").Response): string | null {
  const userId = getAuthenticatedUserId(req);
  if (!userId) res.status(401).json({ error: "Unauthorized" });
  return userId;
}

function handleCodingError(error: unknown, res: import("express").Response, next: import("express").NextFunction) {
  if (error instanceof CodingError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  next(error);
}

router.get("/coding/problems", async (req, res, next) => {
  const parsed = ListCodingProblemsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json(ListCodingProblemsResponse.parse(await listProblems(userId, parsed.data)));
  } catch (error) {
    next(error);
  }
});

router.get("/coding/problems/:slug", async (req, res, next) => {
  const parsed = GetCodingProblemParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const userId = requireUser(req, res);
    if (!userId) return;
    const problem = await getProblem(userId, parsed.data.slug);
    if (!problem) {
      res.status(404).json({ error: "Problem not found" });
      return;
    }
    res.json(GetCodingProblemResponse.parse(problem));
  } catch (error) {
    next(error);
  }
});

router.post("/coding/run", async (req, res, next) => {
  const parsed = RunCodingSolutionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const userId = requireUser(req, res);
    if (!userId) return;
    if (!allowRun(userId)) {
      res.status(429).json({ error: "Too many runs. Please wait a minute and try again." });
      return;
    }
    res.json(RunCodingSolutionResponse.parse(await runCode(parsed.data)));
  } catch (error) {
    handleCodingError(error, res, next);
  }
});

router.get("/coding/submissions", async (req, res, next) => {
  const parsed = ListCodingSubmissionsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const userId = requireUser(req, res);
    if (!userId) return;
    res.json(ListCodingSubmissionsResponse.parse(await listSubmissions(userId, parsed.data.problemId)));
  } catch (error) {
    next(error);
  }
});

router.post("/coding/submissions", async (req, res, next) => {
  const parsed = SubmitCodingSolutionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const userId = requireUser(req, res);
    if (!userId) return;
    if (!allowRun(userId)) {
      res.status(429).json({ error: "Too many submissions. Please wait a minute and try again." });
      return;
    }
    res.status(201).json(SubmitCodingSolutionResponse.parse(await submitCode(userId, parsed.data)));
  } catch (error) {
    handleCodingError(error, res, next);
  }
});

router.post("/feedback", async (req, res, next) => {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const parsed = CreateFeedbackBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const feedback: Feedback = {
      id: await nextId("feedback"),
      userId,
      ...parsed.data,
      attachmentUrl: parsed.data.attachmentUrl ?? null,
      status: "New",
      internalNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await collection<Feedback>("feedback").insertOne(feedback);
    if (!feedback) {
      res.status(500).json({ error: "Unable to save feedback" });
      return;
    }
    res.status(201).json(CreateFeedbackResponse.parse({
      id: feedback.id,
      category: feedback.category,
      subject: feedback.subject,
      description: feedback.description,
      status: feedback.status,
      createdAt: feedback.createdAt.toISOString(),
    }));
  } catch (error) {
    next(error);
  }
});

export default router;