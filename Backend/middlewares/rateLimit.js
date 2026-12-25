import { createHash } from "node:crypto";
import { AuthRateLimit } from "../models/AuthRateLimit.js";

export function authRateLimit({ limit, windowMs }) {
  return async (req, res, next) => {
    try {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + windowMs);
      const key = createHash("sha256").update(`${req.baseUrl}${req.path}:${req.ip || "unknown"}`).digest("hex");
      const activeWindow = { $gt: ["$expiresAt", now] };
      const record = await AuthRateLimit.findOneAndUpdate(
        { _id: key },
        [{ $set: {
          count: { $cond: [activeWindow, { $add: [{ $ifNull: ["$count", 0] }, 1] }, 1] },
          expiresAt: { $cond: [activeWindow, "$expiresAt", expiresAt] },
        } }],
        { upsert: true, new: true, returnDocument: "after" },
      ).lean();
      if (record.count > limit) {
        res.set("Retry-After", String(Math.max(1, Math.ceil((record.expiresAt.getTime() - Date.now()) / 1000))));
        return res.status(429).json({ error: "Too many sign-in requests. Please try again later." });
      }
      next();
    } catch (error) { next(error); }
  };
}
