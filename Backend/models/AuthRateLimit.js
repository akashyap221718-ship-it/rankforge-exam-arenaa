import mongoose from "mongoose";

const authRateLimitSchema = new mongoose.Schema({
  _id: { type: String },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export const AuthRateLimit = mongoose.model("AuthRateLimit", authRateLimitSchema);
