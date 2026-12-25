import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  category: { type: String, enum: ["Bug", "Feature request", "Content", "Other"], required: true },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  attachmentUrl: { type: String, default: null, maxlength: 2000 },
  status: { type: String, enum: ["New", "In progress", "Resolved", "Closed"], default: "New", index: true },
  internalNotes: { type: String, default: null },
}, { timestamps: true, versionKey: false });

export const Feedback = mongoose.model("Feedback", feedbackSchema);
