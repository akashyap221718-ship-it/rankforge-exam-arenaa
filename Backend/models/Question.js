import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true, maxlength: 120, index: true },
  topic: { type: String, required: true, trim: true, maxlength: 120, index: true },
  type: { type: String, enum: ["MCQ"], required: true, default: "MCQ", index: true },
  prompt: { type: String, required: true, trim: true, maxlength: 12000 },
  options: { type: [{ type: String, trim: true, maxlength: 2000 }], required: true, validate: (v) => v.length >= 2 && v.length <= 8 },
  answerIndex: { type: Number, required: true, min: 0 },
  explanation: { type: String, required: true, trim: true, maxlength: 5000 },
  difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], required: true, index: true },
  tags: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
  exam: { type: String, trim: true, default: null },
  year: { type: Number, min: 1900, max: 2200, default: null },
  marks: { type: Number, min: 0, default: 1 },
  published: { type: Boolean, default: true, index: true },
  createdBy: { type: String, required: true },
  updatedBy: { type: String, required: true },
}, { timestamps: true, versionKey: false });

questionSchema.pre("validate", function validateAnswerIndex() {
  if (this.answerIndex >= this.options.length) this.invalidate("answerIndex", "answerIndex must point to an existing option");
});

questionSchema.index({ subject: 1, topic: 1, difficulty: 1 });
questionSchema.index({ tags: 1 });
questionSchema.index({ prompt: "text", subject: "text", topic: "text" });

export const Question = mongoose.model("Question", questionSchema);
