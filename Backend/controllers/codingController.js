import mongoose from "mongoose";
import { CodingProblem } from "../models/CodingProblem.js";
import { CodingAttempt } from "../models/CodingAttempt.js";
const findProblem = (id, publishedOnly = false) => {
  const filter = publishedOnly ? { published: true } : {};
  return CodingProblem.findOne({ ...filter, ...(mongoose.isValidObjectId(id) ? { _id: id } : { slug: id }) });
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function validateCasePayload(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => ({ ...item, input: String(item.input), output: String(item.output) }));
}

const clean = (value) => String(value || "").replace(/\r/g, "").trim();
let languageCache = { expiresAt: 0, items: [] };
const pistonBaseUrl = () => (process.env.PISTON_URL?.trim() || "http://127.0.0.1:2000").replace(/\/+$/, "");

export async function listCodingLanguages(_req, res) {
  if (languageCache.expiresAt > Date.now()) return res.json({ items: languageCache.items });
  let response;
  try { response = await fetch(`${pistonBaseUrl()}/api/v2/runtimes`, { signal: AbortSignal.timeout(8000) }); }
  catch { return res.status(503).json({ error: "Piston is unreachable. Check PISTON_URL and confirm its service is running." }); }
  if (!response.ok) return res.status(502).json({ error: `Piston runtimes request failed (${response.status})` });
  const raw = await response.json();
  if (!Array.isArray(raw)) return res.status(502).json({ error: "Piston returned an invalid runtime list" });
  languageCache = {
    expiresAt: Date.now() + 5 * 60_000,
    items: raw.filter((item) => typeof item.language === "string" && typeof item.version === "string")
      .map(({ language, version }) => ({ language, version, name: `${language} (${version})` })),
  };
  res.json({ items: languageCache.items });
}

function pistonConfig(config) {
  if (config.language && config.version) return config;
  const label = String(config.name || "").toLowerCase();
  const language = label.includes("python") ? "python"
    : label.includes("javascript") || label.includes("node") ? "javascript"
      : label.includes("java") ? "java"
        : label.includes("c++") || label.includes("cpp") ? "c++"
          : label.includes("c#") || label.includes("csharp") ? "csharp"
            : label.startsWith("c ") || label === "c" ? "c"
              : label.includes("golang") || label.startsWith("go ") ? "go"
                : label.includes("rust") ? "rust" : "";
  return language ? { ...config, language, version: "*" } : null;
}

const sourceFile = (language) => ({ python: "main.py", python2: "main.py", java: "Main.java", javascript: "main.js", typescript: "main.ts", "c++": "main.cpp", c: "main.c", csharp: "main.cs", go: "main.go", rust: "main.rs", ruby: "main.rb", php: "main.php" }[language] || "main.txt");

async function execute(source, input, languageConfig) {
  let response;
  try {
    response = await fetch(`${pistonBaseUrl()}/api/v2/execute`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        language: languageConfig.language, version: languageConfig.version,
        files: [{ name: sourceFile(languageConfig.language), content: source }], stdin: input, args: [],
        compile_timeout: 10_000, run_timeout: 3_000, compile_cpu_time: 10_000, run_cpu_time: 3_000,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw Object.assign(new Error("Piston is unreachable. Check PISTON_URL and confirm its service is running."), { status: 503 });
  }
  if (!response.ok) {
    let detail = "";
    try { detail = (await response.json()).message || ""; } catch { /* provider returned no JSON */ }
    throw Object.assign(new Error(`Piston rejected execution (${response.status})${detail ? `: ${detail}` : ""}`), { status: 502 });
  }
  const result = await response.json();
  const compile = result.compile;
  const run = result.run || {};
  return {
    passed: (!compile || (compile.code === 0 && !compile.status)) && run.code === 0 && !run.status,
    stdout: run.stdout || "", stderr: run.stderr || "", compileOutput: compile?.stderr || compile?.stdout || "",
    error: run.message || compile?.message || run.status || compile?.status || "",
    time: run.cpu_time ?? run.wall_time ?? null, memory: run.memory ?? null,
  };
}

async function runCases(problem, code, cases, languageConfig) {
  const results = [];
  for (const item of cases) {
    try {
      const result = await execute(`${code}\n\n${languageConfig.harness}`, item.input, languageConfig);
      const actual = clean(result.stdout);
      const passed = result.passed && actual === clean(item.output);
      results.push({ name: item.name, label: item.label || item.name, passed, expected: item.output, actual, error: result.compileOutput || result.stderr || result.error || "", time: result.time, memory: result.memory });
    } catch (error) {
      if (error.status) throw error;
      throw Object.assign(new Error("Piston could not execute this submission. Check its logs and configured runtime."), { status: 502 });
    }
  }
  return results;
}

export async function listCodingProblems(req, res) {
  const search = String(req.query.search || "").trim().toLowerCase();
  const difficulty = String(req.query.difficulty || "");
  const topic = String(req.query.topic || "").toLowerCase();
  const status = String(req.query.status || "");
  const rows = await CodingAttempt.find({ userId: req.userId }).sort({ createdAt: -1 }).lean();
  const bySlug = new Map();
  for (const row of rows) {
    const previous = bySlug.get(row.problemSlug);
    bySlug.set(row.problemSlug, previous === "accepted" || row.status === "accepted" ? "accepted" : "failed");
  }
  const problems = await CodingProblem.find({ published: true }).select("number slug title subject topics difficulty acceptance description examples constraints starterCode complexityHint solutionGuide published").sort({ number: 1 }).lean();
  let items = problems.map((problem) => ({ ...problem, id: String(problem._id), status: bySlug.has(problem.slug) ? bySlug.get(problem.slug) === "accepted" ? "Solved" : "Attempted" : "Todo" }));
  items = items.filter((problem) => (!search || `${problem.number} ${problem.title} ${problem.topics.join(" ")}`.toLowerCase().includes(search)) && (!difficulty || problem.difficulty === difficulty) && (!topic || problem.topics.some((item) => item.toLowerCase().includes(topic))) && (!status || problem.status.toLowerCase() === status.toLowerCase()));
  const all = problems.length;
  return res.json({ items, totals: { solved: [...bySlug.values()].filter((value) => value === "accepted").length, attempted: bySlug.size, total: all }, pagination: { page: 1, pages: 1, total: items.length } });
}

export async function getCodingProblem(req, res) {
  const problem = await findProblem(req.params.id, true).lean();
  if (!problem) return res.status(404).json({ error: "Coding problem not found" });
  const latest = await CodingAttempt.findOne({ userId: req.userId, problemSlug: problem.slug }).sort({ createdAt: -1 }).lean();
  const { harness, hiddenTests, languageConfigs, createdBy, updatedBy, ...publicProblem } = problem;
  const configured = (languageConfigs || []).map(pistonConfig).filter(Boolean);
  const languageOptions = configured.length
    ? configured.map(({ language, version, name, starterCode }) => ({ language, version, name, starterCode }))
    : [{ language: "python", version: "*", name: "Python (latest installed)", starterCode: problem.starterCode || "" }];
  return res.json({ ...publicProblem, id: String(problem._id), languageOptions, status: latest?.status === "accepted" ? "Solved" : latest ? "Attempted" : "Todo", savedCode: latest?.code || null, savedLanguageKey: latest ? `${latest.language}@${latest.languageVersion}` : null });
}

async function run(req, res, submit) {
  const problem = await findProblem(req.params.id, true).lean();
  if (!problem) return res.status(404).json({ error: "Coding problem not found" });
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  if (!code.trim() || code.length > 50000) return res.status(400).json({ error: "Code must contain between 1 and 50,000 characters." });
  const configured = (problem.languageConfigs?.length ? problem.languageConfigs : [{ name: "Python", version: "*", starterCode: problem.starterCode, harness: problem.harness }]).map(pistonConfig).filter(Boolean);
  const requestedLanguage = String(req.body?.language || configured[0]?.language || "");
  const requestedVersion = String(req.body?.version || configured.find((item) => item.language === requestedLanguage)?.version || "*");
  const languageConfig = configured.find((item) => item.language === requestedLanguage && item.version === requestedVersion);
  if (!languageConfig) return res.status(400).json({ error: "This problem does not support the selected language." });
  if (!languageConfig.harness) return res.status(422).json({ error: "The selected language has no configured test harness for this problem." });
  const cases = submit ? [...problem.sampleTests, ...problem.hiddenTests] : problem.sampleTests;
  const results = await runCases(problem, code, cases, languageConfig);
  const passedTests = results.filter((item) => item.passed).length;
  const accepted = submit && passedTests === results.length;
  if (submit) await CodingAttempt.create({ userId: req.userId, problemSlug: problem.slug, code, language: languageConfig.language, languageVersion: languageConfig.version, languageName: languageConfig.name || languageConfig.language, status: accepted ? "accepted" : "failed", passedTests, totalTests: results.length });
  return res.json({ accepted, passedTests, totalTests: results.length, results: submit ? results.map((item, index) => index < problem.sampleTests.length ? item : ({ name: item.name, passed: item.passed })) : results });
}
export const runCodingSamples = (req, res) => run(req, res, false);
export const submitCodingSolution = (req, res) => run(req, res, true);

export async function listAdminCodingProblems(req, res) {
  const { page = 1, limit = 20 } = req.validated || {};
  const filter = {};
  if (req.query.search) {
    const expression = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
    filter.$or = [{ title: expression }, { slug: expression }, { topics: expression }, { subject: expression }];
    const number = Number(req.query.search);
    if (Number.isInteger(number)) filter.$or.push({ number });
  }
  if (["Easy", "Medium", "Hard"].includes(req.query.difficulty)) filter.difficulty = req.query.difficulty;
  if (["true", "false"].includes(req.query.published)) filter.published = req.query.published === "true";
  const [items, total] = await Promise.all([
    CodingProblem.find(filter).select("number slug title subject topics difficulty acceptance published updatedAt").sort({ number: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    CodingProblem.countDocuments(filter),
  ]);
  res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function getAdminCodingProblem(req, res) {
  const problem = await findProblem(req.params.id);
  if (!problem) return res.status(404).json({ error: "Coding problem not found" });
  const value = problem.toObject();
  value.languageConfigs = (value.languageConfigs || []).map(pistonConfig).filter(Boolean);
  if (!value.languageConfigs.length && value.starterCode && value.harness) value.languageConfigs = [pistonConfig({ name: "Python", version: "*", starterCode: value.starterCode, harness: value.harness })];
  res.json(value);
}

export async function createCodingProblem(req, res) {
  try {
    const problem = await CodingProblem.create({ ...req.validated, sampleTests: validateCasePayload(req.validated.sampleTests), hiddenTests: validateCasePayload(req.validated.hiddenTests), createdBy: req.userId, updatedBy: req.userId });
    res.status(201).json(problem);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "A coding problem with this number or slug already exists" });
    throw error;
  }
}

export async function updateCodingProblem(req, res) {
  const problem = await findProblem(req.params.id);
  if (!problem) return res.status(404).json({ error: "Coding problem not found" });
  Object.assign(problem, req.validated, { updatedBy: req.userId });
  try { await problem.save(); }
  catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "A coding problem with this number or slug already exists" });
    throw error;
  }
  res.json(problem);
}

export async function deleteCodingProblem(req, res) {
  const problem = await findProblem(req.params.id);
  if (!problem) return res.status(404).json({ error: "Coding problem not found" });
  await problem.deleteOne();
  res.json({ deleted: true, id: problem.id });
}
