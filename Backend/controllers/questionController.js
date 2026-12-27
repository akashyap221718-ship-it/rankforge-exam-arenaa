import mongoose from "mongoose";
import { PracticeAttempt } from "../models/PracticeAttempt.js";
import { Question } from "../models/Question.js";

function readFilters(query) {
  const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = {};
  if (query.search) {
    const expression = new RegExp(escaped(query.search), "i");
    filter.$or = [{ prompt: expression }, { subject: expression }, { topic: expression }, { tags: expression }];
    if (mongoose.isValidObjectId(query.search)) filter.$or.push({ _id: query.search });
  }
  for (const field of ["subject", "topic", "exam"]) {
    if (query[field]) filter[field] = new RegExp(escaped(query[field]), "i");
  }
  if (query.type) filter.type = query.type;
  if (query.difficulty) filter.difficulty = query.difficulty;
  if (query.tag) filter.tags = new RegExp(escaped(query.tag), "i");
  if (query.year !== undefined) filter.year = query.year;
  if (query.published !== undefined) filter.published = query.published;
  return filter;
}

async function list(req, res, publishedOnly) {
  const filter = readFilters(req.validated);
  if (publishedOnly) filter.published = true;
  const { page, limit, sortBy, order } = req.validated;
  const [items, total] = await Promise.all([
    Question.find(filter)
      .select(publishedOnly ? "-answerIndex -explanation -createdBy -updatedBy" : undefined)
      .sort({ [sortBy]: order === "asc" ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    Question.countDocuments(filter),
  ]);
  if (publishedOnly && items.length) {
    const attempts = await PracticeAttempt.find({
      userId: req.userId,
      questionId: { $in: items.map((item) => item._id) },
    }).select("questionId correct").lean();
    const statusByQuestion = new Map();
    for (const attempt of attempts) {
      const id = String(attempt.questionId);
      const current = statusByQuestion.get(id);
      if (attempt.correct) statusByQuestion.set(id, "solved");
      else if (!current) statusByQuestion.set(id, "attempted");
    }
    for (const item of items) item.practiceStatus = statusByQuestion.get(String(item._id)) || "unattempted";
  }
  res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export function listPracticeQuestions(req, res) {
  return list(req, res, true);
}

export async function getPracticeQuestion(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid question ID" });
  const question = await Question.findOne({ _id: req.params.id, published: true })
    .select("-answerIndex -explanation -createdBy -updatedBy").lean();
  if (!question) return res.status(404).json({ error: "Question not found" });
  res.json(question);
}

export function listAdminQuestions(req, res) {
  return list(req, res, false);
}

export async function createQuestion(req, res) {
  const question = await Question.create({ ...req.validated, createdBy: req.userId, updatedBy: req.userId });
  res.status(201).json(question);
}

export async function getAdminQuestion(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid question ID" });
  const question = await Question.findById(req.params.id).lean();
  if (!question) return res.status(404).json({ error: "Question not found" });
  res.json(question);
}

export async function updateQuestion(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid question ID" });
  const question = await Question.findById(req.params.id);
  if (!question) return res.status(404).json({ error: "Question not found" });
  Object.assign(question, req.validated, { updatedBy: req.userId });
  await question.save();
  res.json(question);
}

export async function deleteQuestion(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid question ID" });
  const question = await Question.findByIdAndDelete(req.params.id);
  if (!question) return res.status(404).json({ error: "Question not found" });
  res.json({ deleted: true, id: question.id });
}
