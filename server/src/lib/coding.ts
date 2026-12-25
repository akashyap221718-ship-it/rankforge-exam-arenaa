import {
  CodingProblem,
  CodingSubmission,
  CodingTestCase,
  collection,
  nextId,
} from "@workspace/db";
import { isSupportedLanguage, judge, JudgeUnavailableError, runOnce, type CaseResult, type Language, type TestCase } from "./judge";

export type ProblemStatus = "solved" | "attempted" | "todo";

export class CodingError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function statusByProblem(userId: string): Promise<Map<number, ProblemStatus>> {
  const rows = await collection<CodingSubmission>("coding_submissions")
    .find({ userId }, { projection: { problemId: 1, verdict: 1 } })
    .toArray();
  const statuses = new Map<number, ProblemStatus>();
  for (const row of rows) {
    const previous = statuses.get(row.problemId);
    statuses.set(row.problemId, previous === "solved" || row.verdict === "Accepted" ? "solved" : "attempted");
  }
  return statuses;
}

export async function listProblems(userId: string, filters: { difficulty?: string; topic?: string }) {
  const query: Record<string, unknown> = {};
  if (filters.difficulty) query.difficulty = new RegExp(`^${escapeRegExp(filters.difficulty)}$`, "i");
  if (filters.topic) query.topic = new RegExp(escapeRegExp(filters.topic), "i");

  const [problems, submissions, mine] = await Promise.all([
    collection<CodingProblem>("coding_problems").find(query).sort({ id: 1 }).toArray(),
    collection<CodingSubmission>("coding_submissions").find({}, { projection: { problemId: 1, verdict: 1 } }).toArray(),
    statusByProblem(userId),
  ]);
  const totalsById = new Map<number, { total: number; accepted: number }>();
  for (const submission of submissions) {
    const totals = totalsById.get(submission.problemId) ?? { total: 0, accepted: 0 };
    totals.total++;
    if (submission.verdict === "Accepted") totals.accepted++;
    totalsById.set(submission.problemId, totals);
  }

  return problems.map((problem) => {
    const totals = totalsById.get(problem.id);
    return {
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty,
      topic: problem.topic,
      acceptance: totals && totals.total > 0 ? Math.round((totals.accepted / totals.total) * 100) : -1,
      status: mine.get(problem.id) ?? "todo" as ProblemStatus,
    };
  });
}

export async function getProblem(userId: string, slug: string) {
  const problem = await collection<CodingProblem>("coding_problems").findOne({ slug });
  if (!problem) return null;
  const [samples, mine] = await Promise.all([
    collection<CodingTestCase>("coding_test_cases")
      .find({ problemId: problem.id, isSample: true })
      .sort({ position: 1 })
      .toArray(),
    statusByProblem(userId),
  ]);

  let starterCode: Record<string, string> = {};
  try {
    starterCode = JSON.parse(problem.starterCode) as Record<string, string>;
  } catch {
    starterCode = {};
  }

  return {
    id: problem.id,
    slug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    topic: problem.topic,
    statement: problem.statement,
    inputFormat: problem.inputFormat,
    outputFormat: problem.outputFormat,
    constraints: problem.constraints,
    timeLimitMs: problem.timeLimitMs,
    kind: problem.kind,
    languages: problem.supportedLanguages,
    starterCode,
    samples: samples.map((sample) => ({ input: sample.input, output: sample.expectedOutput })),
    status: mine.get(problem.id) ?? "todo",
  };
}

async function loadProblemAndTests(problemId: number, language: string) {
  if (!isSupportedLanguage(language)) throw new CodingError(400, `Language "${language}" is not supported.`);
  const problem = await collection<CodingProblem>("coding_problems").findOne({ id: problemId });
  if (!problem) throw new CodingError(404, "Problem not found");
  if (!problem.supportedLanguages.includes(language)) {
    throw new CodingError(400, `This problem cannot be solved in "${language}". Available: ${problem.supportedLanguages.join(", ")}.`);
  }
  const tests = await collection<CodingTestCase>("coding_test_cases")
    .find({ problemId })
    .sort({ position: 1 })
    .toArray();
  if (tests.length === 0) throw new CodingError(409, "This problem has no test cases yet");
  const cases: TestCase[] = tests.map((test) => ({ input: test.input, expectedOutput: test.expectedOutput, isSample: test.isSample }));
  return { problem, cases, language: language as Language };
}

async function guardRunner<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof JudgeUnavailableError) throw new CodingError(503, error.message);
    throw error;
  }
}

export async function runCode(input: { problemId: number; language: string; sourceCode: string; customInput?: string }) {
  const { problem, cases, language } = await loadProblemAndTests(input.problemId, input.language);
  if (input.customInput !== undefined && input.customInput.trim() !== "") {
    if (problem.kind === "sql") throw new CodingError(400, "Custom input is not available for SQL problems.");
    const one: CaseResult = await guardRunner(() => runOnce(language, input.sourceCode, input.customInput!, problem.timeLimitMs));
    return {
      verdict: one.passed ? "Finished" : one.verdict,
      passed: one.passed ? 1 : 0,
      total: 1,
      runtimeMs: one.runtimeMs,
      custom: true,
      results: [one],
    };
  }
  const samples = cases.filter((test) => test.isSample);
  const result = await guardRunner(() => judge(language, input.sourceCode, samples, problem.timeLimitMs, { stopOnFail: false, sqlOrdered: problem.orderedResult }));
  return { verdict: result.verdict, passed: result.passed, total: result.total, runtimeMs: result.runtimeMs, custom: false, results: result.results };
}

export async function submitCode(userId: string, input: { problemId: number; language: string; sourceCode: string }) {
  const { problem, cases, language } = await loadProblemAndTests(input.problemId, input.language);
  const result = await guardRunner(() => judge(language, input.sourceCode, cases, problem.timeLimitMs, { stopOnFail: true, sqlOrdered: problem.orderedResult }));
  const id = await nextId("coding_submissions");
  await collection<CodingSubmission>("coding_submissions").insertOne({
    id,
    userId,
    problemId: problem.id,
    language: input.language,
    sourceCode: input.sourceCode,
    status: result.verdict,
    verdict: result.verdict,
    passedCount: result.passed,
    totalCount: result.total,
    runtimeMs: result.runtimeMs,
    errorMessage: result.errorMessage,
    createdAt: new Date(),
  });
  const failedCase = result.results.find((item) => !item.passed);
  return {
    id,
    verdict: result.verdict,
    passed: result.passed,
    total: result.total,
    runtimeMs: result.runtimeMs,
    errorMessage: result.errorMessage,
    ...(failedCase ? { failedCase } : {}),
  };
}

export async function listSubmissions(userId: string, problemId?: number) {
  const query = problemId === undefined ? { userId } : { userId, problemId };
  const rows = await collection<CodingSubmission>("coding_submissions")
    .find(query)
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();
  const problemIds = [...new Set(rows.map((row) => row.problemId))];
  const problems = await collection<CodingProblem>("coding_problems")
    .find({ id: { $in: problemIds } }, { projection: { id: 1, title: 1, slug: 1 } })
    .toArray();
  const problemById = new Map(problems.map((problem) => [problem.id, problem]));
  return rows.flatMap((row) => {
    const problem = problemById.get(row.problemId);
    if (!problem) return [];
    return [{
      id: row.id,
      problemId: row.problemId,
      problemTitle: problem.title,
      problemSlug: problem.slug,
      language: row.language,
      verdict: row.verdict,
      passed: row.passedCount,
      total: row.totalCount,
      runtimeMs: row.runtimeMs,
      errorMessage: row.errorMessage,
      sourceCode: row.sourceCode,
      createdAt: row.createdAt.toISOString(),
    }];
  });
}
