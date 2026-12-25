import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import {
  collection,
  LearnerProfile,
  LearnerStats,
  PracticeAttempt,
  QuestionBankRow,
  nextId,
  withTransaction,
} from "@workspace/db";
import {
  GetActivityCalendarResponse,
  GetProgressResponse,
  GetDashboardResponse,
  GetQuestionParams,
  GetQuestionResponse,
  GetLeaderboardResponse,
  JoinContestParams,
  JoinContestResponse,
  ListContestsResponse,
  ListQuestionSetsQueryParams,
  ListQuestionSetsResponse,
  ListTracksResponse,
  SubmitAttemptBody,
  SubmitAttemptResponse,
} from "@workspace/api-zod";
import { ensureLearnerProfile, ensureLearnerStats, getAuthenticatedUserId } from "../lib/learner";
import { getProgress, hasSolvedBefore } from "../lib/progress";

const router: IRouter = Router();

router.use((req, res, next) => {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
});

// ---- Questions now come from the `question_bank` table (MCQ rows only) ----

const TRACK_META = [
  { id: 1, name: "General Aptitude", shortName: "APT", description: "Quant, reasoning, and exam-speed fundamentals", color: "amber" },
  { id: 2, name: "Core Engineering", shortName: "CORE", description: "Engineering concepts across high-weightage subjects", color: "cyan" },
  { id: 3, name: "GATE Computer Science", shortName: "GATE CS", description: "Algorithms, OS, DBMS, and systems thinking", color: "violet" },
  { id: 4, name: "SSC CGL", shortName: "SSC", description: "A focused path for Tier I and Tier II preparation", color: "rose" },
];

// Which track each subject in the CSV belongs to. Unlisted subjects default to Core Engineering.
const TRACK_BY_SUBJECT: Record<string, string> = {
  "Programming in C": "GATE Computer Science",
  "Python & DSA": "GATE Computer Science",
  "Data & Computer Engineering": "GATE Computer Science",
};
const trackFor = (subject: string) => TRACK_BY_SUBJECT[subject] ?? "Core Engineering";
const colorFor = (track: string) => TRACK_META.find((t) => t.name === track)?.color ?? "cyan";

type BankRow = QuestionBankRow;

async function loadMcqRows(): Promise<BankRow[]> {
  return collection<BankRow>("question_bank").find({ type: "MCQ" }).sort({ id: 1 }).toArray();
}

const titleCase = (s: string) => s.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// setId = id of the first question of that subject, so "Enter set" opens the first question
// and "Next question" (id + 1) walks through the subject.
function toQuestion(row: BankRow, setId: number) {
  const answer = row.answerIndex ?? 0;
  const letter = String.fromCharCode(65 + answer);
  return {
    id: row.id,
    setId,
    title: row.subject,
    prompt: row.question,
    options: row.options,
    answer,
    explanation: `The correct answer is ${letter}) ${row.options[answer] ?? ""}.`,
    topic: titleCase(row.tags[0] ?? row.subject),
    difficulty: row.difficulty,
  };
}

function groupBySubject(rows: BankRow[]) {
  const groups = new Map<string, BankRow[]>();
  for (const row of rows) {
    const list = groups.get(row.subject) ?? [];
    list.push(row);
    groups.set(row.subject, list);
  }
  return groups;
}

const contests = [
  {
    id: 1,
    title: "Sunday Core Clash",
    subtitle: "25 questions across core engineering",
    startsAt: "Sun, 27 Sep · 10:00 AM",
    duration: 45,
    participants: 1284,
    status: "Starts in 18h",
    accent: "cyan",
  },
  {
    id: 2,
    title: "GATE CS Night Shift",
    subtitle: "Algorithms, DBMS, and operating systems",
    startsAt: "Tue, 29 Sep · 9:30 PM",
    duration: 60,
    participants: 906,
    status: "Registration open",
    accent: "violet",
  },
  {
    id: 3,
    title: "Aptitude Blitz #12",
    subtitle: "A 15-minute speed round",
    startsAt: "Live now",
    duration: 15,
    participants: 432,
    status: "Live",
    accent: "amber",
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const toDateKey = (d: Date) => d.toISOString().slice(0, 10);

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

async function getRecentActivity(userId: string) {
  const rows = await collection<PracticeAttempt>("practice_attempts")
    .find({ userId }).sort({ createdAt: -1 }).limit(5).toArray();
  const questions = await collection<QuestionBankRow>("question_bank")
    .find({ id: { $in: rows.map((row) => row.questionId) } }, { projection: { id: 1, subject: 1 } }).toArray();
  const subjectById = new Map(questions.map((question) => [question.id, question.subject]));
  return rows.map((row) => ({
    title: subjectById.get(row.questionId) ?? "Practice",
    meta: `${row.correct ? "Correct" : "Missed"} · ${formatRelativeTime(row.createdAt)}`,
    points: row.points,
    kind: "practice",
  }));
}

router.get("/activity-calendar", async (req, res, next) => {
  try {
    const profile = await ensureLearnerProfile(req);
    const since = new Date(Date.now() - 364 * DAY_MS);
    since.setUTCHours(0, 0, 0, 0);

    const rows = await collection<PracticeAttempt>("practice_attempts")
      .find({ userId: profile.userId, createdAt: { $gte: since } }, { projection: { createdAt: 1 } })
      .toArray();
    const countByDate = new Map<string, number>();
    for (const row of rows) {
      const key = toDateKey(row.createdAt);
      countByDate.set(key, (countByDate.get(key) ?? 0) + 1);
    }

    // Fill every day in the 365-day window, even days with 0 attempts, so the heatmap grid is complete.
    const days: { date: string; count: number }[] = [];
    for (let t = since.getTime(); t <= Date.now(); t += DAY_MS) {
      const key = toDateKey(new Date(t));
      days.push({ date: key, count: countByDate.get(key) ?? 0 });
    }

    let currentStreak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i]!.count > 0) currentStreak++;
      else if (i !== days.length - 1) break; // allow "today" to be empty without breaking the streak
    }
    let longestStreak = 0;
    let running = 0;
    for (const day of days) {
      running = day.count > 0 ? running + 1 : 0;
      longestStreak = Math.max(longestStreak, running);
    }

    res.json(GetActivityCalendarResponse.parse({ days, currentStreak, longestStreak }));
  } catch (error) {
    next(error);
  }
});

router.get("/progress", async (req, res, next) => {
  try {
    const profile = await ensureLearnerProfile(req);
    res.json(GetProgressResponse.parse(await getProgress(profile.userId)));
  } catch (error) {
    next(error);
  }
});

router.get("/dashboard", async (req, res, next) => {
  try {
    const profile = await ensureLearnerProfile(req);
    const stats = await ensureLearnerStats(profile.userId);
    const rankings = await collection<LearnerStats>("learner_stats")
      .find({}, { projection: { userId: 1, rating: 1 } })
      .sort({ rating: -1, updatedAt: 1 })
      .toArray();
    const progress = await getProgress(profile.userId);
    const rank = Math.max(1, rankings.findIndex((entry) => entry.userId === profile.userId) + 1);
    const totalUsers = Math.max(1, rankings.length);
    const focus = profile.interests.length > 0
      ? profile.interests.slice(0, 3).map((name, index) => ({
          name,
          subtitle: "From your learning interests",
          progress: Math.min(100, stats.solved * 5 + (index * 7)),
          color: ["violet", "amber", "cyan"][index] ?? "violet",
        }))
      : [
          { name: "Complete your profile", subtitle: "Unlock better recommendations", progress: 0, color: "violet" },
          { name: "Start a practice set", subtitle: "Build your first signal", progress: 0, color: "amber" },
          { name: "Choose a career goal", subtitle: "Shape your training room", progress: 0, color: "cyan" },
        ];
    res.json(
      GetDashboardResponse.parse({
        user: {
          name: profile.fullName || "Learner",
          initials: initialsFor(profile.fullName || "Learner"),
          target: profile.careerGoal || profile.preferredJobRole || profile.branch || "Choose a target",
          streak: stats.streak,
          rank,
          percentile: Math.round((1 - (rank - 1) / totalUsers) * 1000) / 10,
        },
        stats: {
          solved: progress.solved,
          attempted: progress.attempted,
          accuracy: stats.totalAttempts ? Math.round((stats.correctAttempts / stats.totalAttempts) * 100) : 0,
          rating: stats.rating,
          hours: Math.round((stats.focusMinutes / 60) * 10) / 10,
          solvedDelta: 0,
          accuracyDelta: 0,
          ratingDelta: 0,
          hoursDelta: 0,
        },
        focus,
        recentActivity: await getRecentActivity(profile.userId),
      }),
    );
  } catch (error) {
    next(error);
  }
});

router.get("/tracks", async (_req, res, next) => {
  try {
    const rows = await loadMcqRows();
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(trackFor(row.subject), (counts.get(trackFor(row.subject)) ?? 0) + 1);
    const result = TRACK_META
      .filter((t) => (counts.get(t.name) ?? 0) > 0)
      .map((t) => ({ ...t, questionCount: counts.get(t.name) ?? 0 }));
    res.json(ListTracksResponse.parse(result));
  } catch (error) {
    next(error);
  }
});

router.get("/question-sets", async (req, res, next) => {
  const parsed = ListQuestionSetsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const rows = await loadMcqRows();
    const userId = getAuthenticatedUserId(req);
    const progress = userId ? await getProgress(userId) : null;
    const solvedBySubject = new Map((progress?.subjects ?? []).map((p) => [p.subject, p.solved]));
    const sets = [...groupBySubject(rows).entries()].map(([subject, list]) => {
      const track = trackFor(subject);
      const byDifficulty = new Map<string, number>();
      for (const r of list) byDifficulty.set(r.difficulty, (byDifficulty.get(r.difficulty) ?? 0) + 1);
      const difficulty = [...byDifficulty.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Easy";
      const topics = [...new Set(list.flatMap((r) => r.tags))].slice(0, 3).map(titleCase).join(", ");
      return {
        id: list[0]!.id,
        title: subject,
        subtitle: topics || `${list.length} questions`,
        track,
        difficulty,
        questions: list.length,
        duration: Math.ceil(list.length * 1.5),
        completion: Math.round(((solvedBySubject.get(subject) ?? 0) / list.length) * 100),
        accent: colorFor(track),
      };
    });
    const filtered = parsed.data.track
      ? sets.filter((set) => set.track.toLowerCase().includes(parsed.data.track!.toLowerCase()))
      : sets;
    res.json(ListQuestionSetsResponse.parse(filtered));
  } catch (error) {
    next(error);
  }
});

router.get("/questions/:id", async (req, res, next) => {
  const parsed = GetQuestionParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const rows = await loadMcqRows();
    const row = rows.find((item) => item.id === parsed.data.id);
    if (!row) {
      res.status(404).json({ error: "Question not found" });
      return;
    }
    const setId = rows.find((r) => r.subject === row.subject)!.id;
    res.json(GetQuestionResponse.parse(toQuestion(row, setId)));
  } catch (error) {
    next(error);
  }
});

router.post("/attempts", async (req, res, next) => {
  const parsed = SubmitAttemptBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const row = await collection<QuestionBankRow>("question_bank")
    .findOne({ id: parsed.data.questionId, type: "MCQ" });
  if (!row) {
    res.status(404).json({ error: "Question not found" });
    return;
  }
  const question = toQuestion(row, row.id);
  const userId = getAuthenticatedUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    await ensureLearnerProfile(req);
    const correct = parsed.data.selectedOption === question.answer;
    const points = correct ? Math.max(40, 100 - Math.floor(parsed.data.secondsSpent / 8)) : 0;
    const newRating = await withTransaction(async (session) => {
      const now = new Date();
      const current = await collection<LearnerStats>("learner_stats").findOneAndUpdate(
        { userId },
        { $setOnInsert: {
          userId,
          rating: 1200,
          points: 0,
          solved: 0,
          correctAttempts: 0,
          totalAttempts: 0,
          focusMinutes: 0,
          streak: 0,
          lastPracticeAt: null,
          createdAt: now,
          updatedAt: now,
        } },
        { upsert: true, returnDocument: "after", session },
      );
      if (!current) throw new Error("Learner stats not found");
      const sameDay = current.lastPracticeAt
        && current.lastPracticeAt.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
      const firstSolve = correct && !(await hasSolvedBefore(userId, parsed.data.questionId, session));
      const nextRating = Math.max(0, current.rating + (correct ? 8 : -3));
      await collection<PracticeAttempt>("practice_attempts").insertOne({
        id: await nextId("practice_attempts"),
        userId,
        questionId: parsed.data.questionId,
        selectedOption: parsed.data.selectedOption,
        secondsSpent: parsed.data.secondsSpent,
        correct,
        points,
        createdAt: now,
      }, { session });
      await collection<LearnerStats>("learner_stats").updateOne(
        { userId },
        { $set: {
          rating: nextRating,
          points: current.points + points,
          solved: current.solved + (firstSolve ? 1 : 0),
          correctAttempts: current.correctAttempts + (correct ? 1 : 0),
          totalAttempts: current.totalAttempts + 1,
          focusMinutes: current.focusMinutes + Math.max(1, Math.ceil(parsed.data.secondsSpent / 60)),
          streak: sameDay ? current.streak : current.streak + 1,
          lastPracticeAt: now,
          updatedAt: now,
        } },
        { session },
      );
      return nextRating;
    });
    res.status(201).json(
      SubmitAttemptResponse.parse({
        correct,
        points,
        explanation: question.explanation,
        newRating,
      }),
    );
  } catch (error) {
    next(error);
  }
});

router.get("/contests", (_req, res) => {
  res.json(ListContestsResponse.parse(contests));
});

router.post("/contests/:id/join", (req, res) => {
  const parsed = JoinContestParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const contest = contests.find((item) => item.id === parsed.data.id);
  if (!contest) {
    res.status(404).json({ error: "Contest not found" });
    return;
  }
  contest.participants += 1;
  res.json(JoinContestResponse.parse(contest));
});

router.get("/leaderboard", async (req, res, next) => {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const profile = await ensureLearnerProfile(req);
    await ensureLearnerStats(userId);
    const statsRows = await collection<LearnerStats>("learner_stats")
      .find().sort({ rating: -1, solved: -1 }).toArray();
    const profiles = await collection<LearnerProfile>("learner_profiles")
      .find({ userId: { $in: statsRows.map((stats) => stats.userId) } })
      .toArray();
    const profileByUserId = new Map(profiles.map((learner) => [learner.userId, learner]));
    const rows = statsRows.flatMap((stats) => {
      const learner = profileByUserId.get(stats.userId);
      if (!learner) return [];
      return [{
        userId: stats.userId,
        name: learner.fullName,
        branch: learner.branch,
        careerGoal: learner.careerGoal,
        preferredJobRole: learner.preferredJobRole,
        rating: stats.rating,
        solved: stats.solved,
      }];
    });
    const entries = rows.map((entry, index) => ({
      rank: index + 1,
      name: entry.name || "Learner",
      initials: initialsFor(entry.name || "Learner"),
      target: entry.careerGoal || entry.preferredJobRole || entry.branch || "Learner",
      rating: entry.rating,
      solved: entry.solved,
      isCurrentUser: entry.userId === profile.userId,
    }));
    const current = entries.find((entry) => entry.isCurrentUser);
    res.json(GetLeaderboardResponse.parse({
      userRank: current?.rank ?? 1,
      totalUsers: entries.length,
      entries,
    }));
  } catch (error) {
    next(error);
  }
});

function initialsFor(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "L";
}

export default router;