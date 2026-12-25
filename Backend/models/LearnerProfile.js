import mongoose from "mongoose";

const learnerProfileSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, default: "" },
  username: { type: String, default: "" },
  email: { type: String, default: "" },
  avatarUrl: { type: String, default: null },
  phoneNumber: { type: String, default: null },
  college: { type: String, default: null },
  course: { type: String, default: null },
  branch: { type: String, default: null },
  year: { type: String, default: null },
  graduationYear: { type: Number, min: 1950, max: 2200, default: null },
  skills: { type: [String], default: [] },
  programmingLanguages: { type: [String], default: [] },
  interests: { type: [String], default: [] },
  careerGoal: { type: String, default: null },
  preferredJobRole: { type: String, default: null },
  learningGoals: { type: String, default: null },
  skillLevel: { type: String, default: null },
  targetCompanies: { type: [String], default: [] },
}, { timestamps: true, versionKey: false });

export const LearnerProfile = mongoose.model("LearnerProfile", learnerProfileSchema);
