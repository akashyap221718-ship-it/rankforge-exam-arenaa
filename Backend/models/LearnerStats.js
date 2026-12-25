import mongoose from "mongoose";

const learnerStatsSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  rating: { type: Number, default: 1200 },
  points: { type: Number, default: 0 },
  solved: { type: Number, default: 0 },
  correctAttempts: { type: Number, default: 0 },
  totalAttempts: { type: Number, default: 0 },
  focusMinutes: { type: Number, default: 0 },
  streak: { type: Number, default: 0 },
  lastPracticeAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

export const LearnerStats = mongoose.model("LearnerStats", learnerStatsSchema);
