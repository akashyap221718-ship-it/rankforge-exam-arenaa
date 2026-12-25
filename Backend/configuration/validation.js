import { z } from "zod";

const text = (max) => z.string().trim().max(max);
const nullableText = (max) => text(max).nullable();

export const profileUpdateSchema = z.object({
  fullName: text(120).optional(),
  username: text(80).optional(),
  phoneNumber: nullableText(40).optional(),
  college: nullableText(160).optional(),
  course: nullableText(120).optional(),
  branch: nullableText(120).optional(),
  year: nullableText(40).optional(),
  graduationYear: z.number().int().min(1950).max(2200).nullable().optional(),
  skills: z.array(text(60)).max(40).optional(),
  programmingLanguages: z.array(text(60)).max(40).optional(),
  interests: z.array(text(80)).max(40).optional(),
  careerGoal: nullableText(300).optional(),
  preferredJobRole: nullableText(120).optional(),
  learningGoals: nullableText(2000).optional(),
  skillLevel: nullableText(40).optional(),
  targetCompanies: z.array(text(120)).max(40).optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one profile field to update");

const questionFieldsSchema = z.object({
  subject: text(120).min(1),
  topic: text(120).min(1),
  type: z.literal("MCQ").default("MCQ"),
  prompt: text(12000).min(1),
  options: z.array(text(2000).min(1)).min(2).max(8),
  answerIndex: z.number().int().min(0),
  explanation: text(5000).min(1),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  tags: z.array(text(60).min(1)).max(30).default([]),
  exam: text(120).nullable().optional(),
  year: z.number().int().min(1900).max(2200).nullable().optional(),
  marks: z.number().min(0).max(100).default(1),
  published: z.boolean().default(true),
});

export const questionCreateSchema = questionFieldsSchema.refine((value) => value.answerIndex < value.options.length, {
  path: ["answerIndex"], message: "answerIndex must point to an existing option",
});

export const questionUpdateSchema = questionFieldsSchema.partial().refine((value) => Object.keys(value).length > 0, "Provide at least one question field to update");

export const attemptSchema = z.object({
  questionId: z.string().regex(/^[a-f\d]{24}$/i, "questionId must be a valid MongoDB ID"),
  selectedOption: z.number().int().min(0).max(7),
  secondsSpent: z.number().int().min(0).max(86400),
});

export const feedbackSchema = z.object({
  category: z.enum(["Bug", "Feature request", "Content", "Other"]),
  subject: text(160).min(1),
  description: text(5000).min(1),
  attachmentUrl: z.string().url().max(2000).nullable().optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  subject: z.string().trim().max(120).optional(),
  topic: z.string().trim().max(120).optional(),
  type: z.literal("MCQ").optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]).optional(),
  tag: z.string().trim().max(60).optional(),
  exam: z.string().trim().max(120).optional(),
  year: z.coerce.number().int().optional(),
  published: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  sortBy: z.enum(["createdAt", "updatedAt", "subject", "difficulty", "year"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});
