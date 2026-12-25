import { sameSecret } from "./authSession.js";

export function requireAuth(req, res, next) {
  if (!req.authUser || !req.authSession) return res.status(401).json({ error: "Sign-in required" });
  next();
}

export function requireCsrf(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (!sameSecret(req.get("x-csrf-token"), req.authSession?.csrfToken)) {
    return res.status(403).json({ error: "CSRF validation failed; refresh your session and retry" });
  }
  next();
}

export function requireAdmin(req, res, next) {
  const allowedEmails = new Set((process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
  if (req.authUser?.email && allowedEmails.has(req.authUser.email.toLowerCase())) return next();
  return res.status(403).json({ error: "Admin access required" });
}
