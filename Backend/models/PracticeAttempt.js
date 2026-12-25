import mongoose from "mongoose";

const practiceAttemptSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true, index: true },
  selectedOption: { type: Number, required: true, min: 0 },
  secondsSpent: { type: Number, required: true, min: 0, max: 86400 },
  correct: { type: Boolean, required: true },
  points: { type: Number, required: true, min: 0 },
}, { timestamps: true, versionKey: false });
practiceAttemptSchema.index({ userId: 1, createdAt: -1 });

export const PracticeAttempt = mongoose.model("PracticeAttempt", practiceAttemptSchema);
