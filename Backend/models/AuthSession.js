import mongoose from "mongoose";

const authSessionSchema = new mongoose.Schema({
  _id: { type: String },
  userId: { type: String, required: true, index: true },
  googleSub: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  name: { type: String, default: "" },
  picture: { type: String, default: null },
  csrfToken: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true, versionKey: false });

export const AuthSession = mongoose.model("AuthSession", authSessionSchema);
