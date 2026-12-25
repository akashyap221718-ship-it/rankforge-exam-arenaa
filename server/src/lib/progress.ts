import { collection, PracticeAttempt, QuestionBankRow } from "@workspace/db";
import type { ClientSession } from "mongodb";

export type SubjectProgress = { subject: string; total: number; attempted: number; solved: number };
export type Progress = { attempted: number; solved: number; subjects: SubjectProgress[] };

export async function getProgress(userId: string): Promise<Progress> {
  const questions = await collection<QuestionBankRow>("question_bank")
    .find({ type: "MCQ" })
    .sort({ id: 1 })
    .toArray();
  const attempts = await collection<PracticeAttempt>("practice_attempts")
    .find({ userId })
    .toArray();

  const totalBySubject = new Map<string, number>();
  for (const question of questions) {
    totalBySubject.set(question.subject, (totalBySubject.get(question.subject) ?? 0) + 1);
  }

  const attemptedBySubject = new Map<string, Set<number>>();
  const solvedBySubject = new Map<string, Set<number>>();
  const mcqSubjectById = new Map(questions.map((question) => [question.id, question.subject]));
  for (const attempt of attempts) {
    const subject = mcqSubjectById.get(attempt.questionId);
    if (!subject) continue;
    const attempted = attemptedBySubject.get(subject) ?? new Set<number>();
    attempted.add(attempt.questionId);
    attemptedBySubject.set(subject, attempted);
    if (attempt.correct) {
      const solved = solvedBySubject.get(subject) ?? new Set<number>();
      solved.add(attempt.questionId);
      solvedBySubject.set(subject, solved);
    }
  }

  const subjects = [...totalBySubject.entries()].map(([subject, total]) => ({
    subject,
    total,
    attempted: attemptedBySubject.get(subject)?.size ?? 0,
    solved: solvedBySubject.get(subject)?.size ?? 0,
  }));
  return {
    attempted: subjects.reduce((sum, subject) => sum + subject.attempted, 0),
    solved: subjects.reduce((sum, subject) => sum + subject.solved, 0),
    subjects,
  };
}

export async function hasSolvedBefore(
  userId: string,
  questionId: number,
  session?: ClientSession,
): Promise<boolean> {
  return Boolean(await collection<PracticeAttempt>("practice_attempts").findOne(
    { userId, questionId, correct: true },
    { session },
  ));
}
