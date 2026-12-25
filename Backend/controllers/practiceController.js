import mongoose from "mongoose";
import { LearnerProfile } from "../models/LearnerProfile.js";
import { LearnerStats } from "../models/LearnerStats.js";
import { PracticeAttempt } from "../models/PracticeAttempt.js";
import { Question } from "../models/Question.js";

const DAY_MS = 86_400_000;
const dateKey = (date) => date.toISOString().slice(0, 10);

export async function submitAttempt(req, res) {
  const question = await Question.findOne({ _id: req.validated.questionId, published: true }).lean();
  if (!question) return res.status(404).json({ error: "Question not found" });
  if (req.validated.selectedOption >= question.options.length) {
    return res.status(400).json({ error: "selectedOption must point to an existing option" });
  }

  const correct = req.validated.selectedOption === question.answerIndex;
  const points = correct ? Math.max(40, 100 - Math.floor(req.validated.secondsSpent / 8)) : 0;
  const now = new Date();
  const session = await mongoose.startSession();
  let newRating = 1200;
  try {
    await session.withTransaction(async () => {
      const stats = await LearnerStats.findOneAndUpdate(
        { userId: req.userId },
        { $setOnInsert: { userId: req.userId } },
        { new: true, upsert: true, session, setDefaultsOnInsert: true },
      );
      const hadSolved = correct && await PracticeAttempt.exists({ userId: req.userId, questionId: question._id, correct: true }).session(session);
      const previousDay = stats.lastPracticeAt ? dateKey(stats.lastPracticeAt) : null;
      const today = dateKey(now);
      const yesterday = dateKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - DAY_MS));
      const streak = previousDay === today ? stats.streak : previousDay === yesterday ? stats.streak + 1 : 1;

      await PracticeAttempt.create([{
        userId: req.userId,
        questionId: question._id,
        selectedOption: req.validated.selectedOption,
        secondsSpent: req.validated.secondsSpent,
        correct,
        points,
      }], { session });
      const updated = await LearnerStats.findOneAndUpdate(
        { userId: req.userId },
        { $inc: {
          rating: correct ? 8 : -3,
          points,
          solved: correct && !hadSolved ? 1 : 0,
          correctAttempts: correct ? 1 : 0,
          totalAttempts: 1,
          focusMinutes: Math.max(1, Math.ceil(req.validated.secondsSpent / 60)),
        }, $set: { streak, lastPracticeAt: now } },
        { new: true, session },
      );
      newRating = updated.rating;
    });
  } finally {
    await session.endSession();
  }

  res.status(201).json({
    correct,
    points,
    newRating,
    explanation: question.explanation,
    correctOption: question.answerIndex,
  });
}

export async function getProgress(req, res) {
  const [questions, attempts, stats] = await Promise.all([
    Question.find({ published: true }).select("_id subject").lean(),
    PracticeAttempt.find({ userId: req.userId }).select("questionId correct").lean(),
    LearnerStats.findOne({ userId: req.userId }).lean(),
  ]);
  const subjectById = new Map(questions.map((question) => [String(question._id), question.subject]));
  const totals = new Map();
  const attempted = new Map();
  const solved = new Map();
  for (const question of questions) totals.set(question.subject, (totals.get(question.subject) || 0) + 1);
  for (const attempt of attempts) {
    const subject = subjectById.get(String(attempt.questionId));
    if (!subject) continue;
    const attemptedIds = attempted.get(subject) || new Set();
    attemptedIds.add(String(attempt.questionId));
    attempted.set(subject, attemptedIds);
    if (attempt.correct) {
      const solvedIds = solved.get(subject) || new Set();
      solvedIds.add(String(attempt.questionId));
      solved.set(subject, solvedIds);
    }
  }
  const subjects = [...totals].map(([subject, total]) => ({
    subject,
    total,
    attempted: attempted.get(subject)?.size || 0,
    solved: solved.get(subject)?.size || 0,
  }));
  res.json({
    attempted: subjects.reduce((sum, row) => sum + row.attempted, 0),
    solved: subjects.reduce((sum, row) => sum + row.solved, 0),
    rating: stats?.rating ?? 1200,
    points: stats?.points ?? 0,
    streak: stats?.streak ?? 0,
    accuracy: stats?.totalAttempts ? Math.round((stats.correctAttempts / stats.totalAttempts) * 100) : 0,
    focusMinutes: stats?.focusMinutes ?? 0,
    subjects,
  });
}

export async function getRecentActivity(req, res) {
  const rows = await PracticeAttempt.find({ userId: req.userId })
    .sort({ createdAt: -1 }).limit(20).populate("questionId", "subject topic prompt").lean();
  res.json(rows.map((row) => ({
    id: row._id,
    questionId: row.questionId?._id,
    subject: row.questionId?.subject || "Deleted question",
    topic: row.questionId?.topic || null,
    prompt: row.questionId?.prompt || "Question no longer available",
    correct: row.correct,
    points: row.points,
    secondsSpent: row.secondsSpent,
    createdAt: row.createdAt,
  })));
}

export async function getActivityCalendar(req, res) {
  const today = new Date();
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const start = end - 364 * DAY_MS;
  const rows = await PracticeAttempt.find({ userId: req.userId, createdAt: { $gte: new Date(start), $lt: new Date(end + DAY_MS) } })
    .select("createdAt").lean();
  const counts = new Map();
  for (const row of rows) {
    const key = dateKey(row.createdAt);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const days = Array.from({ length: 365 }, (_, index) => {
    const date = new Date(start + index * DAY_MS);
    return { date: dateKey(date), count: counts.get(dateKey(date)) || 0 };
  });
  let currentStreak = 0;
  for (let index = days.length - 1; index >= 0; index -= 1) {
    if (days[index].count > 0) currentStreak += 1;
    else if (index !== days.length - 1) break;
  }
  let longestStreak = 0;
  let running = 0;
  for (const day of days) {
    running = day.count ? running + 1 : 0;
    longestStreak = Math.max(longestStreak, running);
  }
  res.json({ days, currentStreak, longestStreak });
}

export async function getLeaderboard(req, res) {
  const stats = await LearnerStats.find().sort({ rating: -1, solved: -1, updatedAt: 1 }).limit(100).lean();
  const profiles = await LearnerProfile.find({ userId: { $in: stats.map((row) => row.userId) } })
    .select("userId fullName branch careerGoal preferredJobRole").lean();
  const profileById = new Map(profiles.map((profile) => [profile.userId, profile]));
  const entries = stats.flatMap((row, index) => {
    const profile = profileById.get(row.userId);
    if (!profile) return [];
    const name = profile.fullName || "Learner";
    return [{
      rank: index + 1,
      name,
      initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join(""),
      target: profile.careerGoal || profile.preferredJobRole || profile.branch || "Learner",
      rating: row.rating,
      solved: row.solved,
      isCurrentUser: row.userId === req.userId,
    }];
  });
  res.json({ userRank: entries.find((row) => row.isCurrentUser)?.rank ?? null, totalUsers: entries.length, entries });
}
