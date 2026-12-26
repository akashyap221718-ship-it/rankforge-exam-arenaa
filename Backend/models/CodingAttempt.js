import mongoose from "mongoose";

const codingAttemptSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  problemSlug: { type: String, required: true },
  code: { type: String, required: true, maxlength: 50000 },
  language: { type: String, required: true, default: "python" },
  languageVersion: { type: String, required: true, default: "*" },
  languageName: { type: String, required: true, default: "Python" },
  status: { type: String, enum: ["accepted", "failed"], required: true },
  passedTests: { type: Number, required: true, min: 0 },
  totalTests: { type: Number, required: true, min: 1 },
}, { timestamps: true });

codingAttemptSchema.index({ userId: 1, problemSlug: 1, createdAt: -1 });
export const CodingAttempt = mongoose.model("CodingAttempt", codingAttemptSchema);
