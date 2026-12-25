import { createHash, timingSafeEqual } from "node:crypto";
import { AuthSession } from "../models/AuthSession.js";

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-rankforge_session" : "rankforge_session";
export const OAUTH_COOKIE = process.env.NODE_ENV === "production" ? "__Host-rankforge_oauth" : "rankforge_oauth";

export function cookieOptions(maxAge) {
  const sameSite = (process.env.COOKIE_SAME_SITE || "lax").toLowerCase();
  const secure = process.env.NODE_ENV === "production" || process.env.COOKIE_SECURE === "true";
  if (sameSite === "none" && !secure) throw new Error("COOKIE_SAME_SITE=none requires secure cookies");
  return { httpOnly: true, secure, sameSite, path: "/", maxAge };
}

export function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

export const sessionIdHash = (sessionId) => createHash("sha256").update(sessionId).digest("hex");

export async function attachAuthSession(req, _res, next) {
  try {
    const sessionId = readCookie(req, SESSION_COOKIE);
    if (!sessionId || sessionId.length > 200) return next();
    const session = await AuthSession.findById(sessionIdHash(sessionId)).lean();
    if (!session || session.expiresAt <= new Date()) return next();
    req.authSession = session;
    req.authUser = {
      id: session.userId,
      googleSub: session.googleSub,
      email: session.email,
      name: session.name,
      picture: session.picture,
    };
    req.userId = session.userId;
    next();
  } catch (error) { next(error); }
}

export function sameSecret(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
