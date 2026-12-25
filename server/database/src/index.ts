import { Collection, ClientSession, Db, MongoClient } from "mongodb";

export type LearnerProfile = {
  userId: string;
  fullName: string;
  username: string;
  phoneNumber: string | null;
  college: string | null;
  course: string | null;
  branch: string | null;
  year: string | null;
  graduationYear: number | null;
  skills: string[];
  programmingLanguages: string[];
  interests: string[];
  careerGoal: string | null;
  preferredJobRole: string | null;
  learningGoals: string | null;
  skillLevel: string | null;
  targetCompanies: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type LearnerStats = {
  userId: string;
  rating: number;
  points: number;
  solved: number;
  correctAttempts: number;
  totalAttempts: number;
  focusMinutes: number;
  streak: number;
  lastPracticeAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PracticeAttempt = {
  id: number;
  userId: string;
  questionId: number;
  selectedOption: number;
  secondsSpent: number;
  correct: boolean;
  points: number;
  createdAt: Date;
};

export type QuestionBankRow = {
  id: number;
  code: string;
  year: number;
  subject: string;
  type: string;
  question: string;
  options: string[];
  answerIndex: number | null;
  sampleIo: string | null;
  difficulty: string;
  tags: string[];
  createdAt: Date;
};

export type CodingProblem = {
  id: number;
  slug: string;
  title: string;
  statement: string;
  difficulty: string;
  topic: string;
  supportedLanguages: string[];
  examples: string | null;
  constraints: string | null;
  expectedApproach: string | null;
  questionCode: string | null;
  inputFormat: string;
  outputFormat: string;
  starterCode: string;
  timeLimitMs: number;
  kind: string;
  orderedResult: boolean;
  createdAt: Date;
};

export type CodingTestCase = {
  id: number;
  problemId: number;
  position: number;
  input: string;
  expectedOutput: string;
  isSample: boolean;
};

export type CodingSubmission = {
  id: number;
  userId: string;
  problemId: number;
  language: string;
  sourceCode: string;
  status: string;
  verdict: string;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  errorMessage: string;
  createdAt: Date;
};

export type Job = {
  id: number;
  title: string;
  company: string;
  location: string;
  workType: string;
  experienceRequired: string;
  requiredSkills: string[];
  salary: string | null;
  description: string;
  qualifications: string;
  applicationDeadline: string | null;
  sourceUrl: string;
  updatedAt: Date;
  active: number;
};

export type Feedback = {
  id: number;
  userId: string;
  category: string;
  subject: string;
  description: string;
  attachmentUrl: string | null;
  status: string;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

let client: MongoClient | undefined;
let database: Db | undefined;

export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI must be set to connect to MongoDB Atlas");
  client = new MongoClient(uri);
  await client.connect();
  database = client.db(process.env.MONGODB_DATABASE || "rankforge");
  await ensureIndexes(database);
}

export async function closeDatabase(): Promise<void> {
  await client?.close();
  client = undefined;
  database = undefined;
}

export function getDatabase(): Db {
  if (!database) throw new Error("MongoDB is not connected. Call connectDatabase() before using collections.");
  return database;
}

function ensureIndexes(db: Db): Promise<void[]> {
  return Promise.all([
    db.collection<LearnerProfile>("learner_profiles").createIndex({ userId: 1 }, { unique: true }),
    db.collection<LearnerStats>("learner_stats").createIndex({ userId: 1 }, { unique: true }),
    db.collection<PracticeAttempt>("practice_attempts").createIndex({ id: 1 }, { unique: true }),
    db.collection<PracticeAttempt>("practice_attempts").createIndex({ userId: 1, createdAt: -1 }),
    db.collection<QuestionBankRow>("question_bank").createIndex({ id: 1 }, { unique: true }),
    db.collection<QuestionBankRow>("question_bank").createIndex({ code: 1 }, { unique: true }),
    db.collection<QuestionBankRow>("question_bank").createIndex({ type: 1, id: 1 }),
    db.collection<CodingProblem>("coding_problems").createIndex({ id: 1 }, { unique: true }),
    db.collection<CodingProblem>("coding_problems").createIndex({ slug: 1 }, { unique: true }),
    db.collection<CodingTestCase>("coding_test_cases").createIndex({ id: 1 }, { unique: true }),
    db.collection<CodingTestCase>("coding_test_cases").createIndex({ problemId: 1, position: 1 }),
    db.collection<CodingSubmission>("coding_submissions").createIndex({ id: 1 }, { unique: true }),
    db.collection<CodingSubmission>("coding_submissions").createIndex({ userId: 1, createdAt: -1 }),
    db.collection<CodingSubmission>("coding_submissions").createIndex({ problemId: 1, verdict: 1 }),
    db.collection<Job>("jobs").createIndex({ id: 1 }, { unique: true }),
    db.collection<Feedback>("feedback").createIndex({ id: 1 }, { unique: true }),
  ]);
}

export function collection<T extends object>(name: string): Collection<T> {
  return getDatabase().collection<T>(name);
}

export async function nextId(name: string, session?: ClientSession): Promise<number> {
  const db = getDatabase();
  const existing = await db.collection<{ id: number }>(name)
    .findOne({}, { projection: { id: 1 }, sort: { id: -1 }, session });
  const counters = db.collection<{ _id: string; value: number }>("_counters");
  try {
    await counters.updateOne(
      { _id: name },
      { $max: { value: existing?.id ?? 0 } },
      { upsert: true, session },
    );
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
  }
  const result = await counters.findOneAndUpdate(
    { _id: name },
    { $inc: { value: 1 } },
    { returnDocument: "after", session },
  );
  if (!result) throw new Error(`Could not allocate an ID for ${name}`);
  return result.value;
}

export { formatSqlRows, formatSqlValue, validateUserSql } from "./sql-format";

export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  if (!client) throw new Error("MongoDB is not connected");
  const session = client.startSession();
  try {
    let value!: T;
    await session.withTransaction(async () => {
      value = await work(session);
    });
    return value;
  } finally {
    await session.endSession();
  }
}
