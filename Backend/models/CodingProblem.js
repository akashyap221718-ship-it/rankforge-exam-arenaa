import mongoose from "mongoose";

const exampleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  input: { type: String, required: true, maxlength: 5000 },
  output: { type: String, required: true, maxlength: 2000 },
  note: { type: String, trim: true, maxlength: 2000, default: "" },
}, { _id: false });

const testCaseSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  label: { type: String, trim: true, maxlength: 160, default: "" },
  input: { type: String, required: true, maxlength: 10000 },
  output: { type: String, required: true, maxlength: 5000 },
}, { _id: false });

const languageConfigSchema = new mongoose.Schema({
  language: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
  version: { type: String, required: true, trim: true, maxlength: 80, default: "*" },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  starterCode: { type: String, required: true, maxlength: 30000 },
  harness: { type: String, required: true, maxlength: 12000 },
}, { _id: false });

const codingProblemSchema = new mongoose.Schema({
  number: { type: Number, required: true, min: 1, unique: true, index: true },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  subject: { type: String, required: true, trim: true, maxlength: 120, default: "Data Structures & Algorithms", index: true },
  topics: { type: [{ type: String, trim: true, maxlength: 80 }], required: true, validate: (items) => items.length > 0 },
  difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], required: true, index: true },
  acceptance: { type: Number, min: 0, max: 100, default: 0 },
  description: { type: String, required: true, trim: true, maxlength: 20000 },
  examples: { type: [exampleSchema], required: true, validate: (items) => items.length > 0 },
  constraints: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
  starterCode: { type: String, maxlength: 30000, default: "" },
  complexityHint: { type: String, trim: true, maxlength: 3000, default: "" },
  solutionGuide: { type: String, trim: true, maxlength: 6000, default: "" },
  harness: { type: String, maxlength: 12000, default: "" },
  languageConfigs: { type: [languageConfigSchema], default: [] },
  sampleTests: { type: [testCaseSchema], required: true, validate: (items) => items.length > 0 },
  hiddenTests: { type: [testCaseSchema], required: true, validate: (items) => items.length > 0 },
  published: { type: Boolean, default: true, index: true },
  createdBy: { type: String, required: true },
  updatedBy: { type: String, required: true },
}, { timestamps: true, versionKey: false });

codingProblemSchema.index({ title: "text", description: "text", topics: "text" });
export const CodingProblem = mongoose.model("CodingProblem", codingProblemSchema);
