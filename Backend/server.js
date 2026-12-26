import express from "express";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({
  path: fileURLToPath(new URL("./.env", import.meta.url)),
  override: process.env.NODE_ENV !== "production",
});

const [{ createApp }, { closeDatabase, connectDatabase }] = await Promise.all([
  import("./configuration/app.js"),
  import("./configuration/database.js"),
]);

const requiredAuthConfig = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI", "FRONTEND_URL", "SESSION_TTL_DAYS"];
const missingAuthConfig = requiredAuthConfig.filter((name) => !process.env[name]?.trim());
if (missingAuthConfig.length) throw new Error(`Missing required Google authentication configuration: ${missingAuthConfig.join(", ")}`);
const googleRedirect = new URL(process.env.GOOGLE_REDIRECT_URI);
const frontendUrl = new URL(process.env.FRONTEND_URL);
const frontendOrigin = frontendUrl.origin;
const allowedOrigins = new Set((process.env.CLIENT_ORIGIN || "").split(",").map((value) => value.trim()).filter(Boolean));
const sessionDays = Number(process.env.SESSION_TTL_DAYS);
if (!Number.isInteger(sessionDays) || sessionDays < 1 || sessionDays > 30) throw new Error("SESSION_TTL_DAYS must be an integer between 1 and 30");
if (!process.env.GOOGLE_CLIENT_ID.endsWith(".apps.googleusercontent.com") || process.env.GOOGLE_CLIENT_SECRET.startsWith("replace-")) {
  throw new Error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the OAuth client credentials from Google Cloud Console");
}
if (!process.env.GOOGLE_REDIRECT_URI.endsWith("/api/v1/auth/google/callback")) throw new Error("GOOGLE_REDIRECT_URI must end with /api/v1/auth/google/callback");
if (!allowedOrigins.has(frontendOrigin)) throw new Error("FRONTEND_URL origin must also appear in CLIENT_ORIGIN");
for (const origin of allowedOrigins) {
  if (new URL(origin).origin !== origin) throw new Error(`CLIENT_ORIGIN entries must be origins without paths: ${origin}`);
}
if (process.env.NODE_ENV === "production" && (googleRedirect.protocol !== "https:" || frontendUrl.protocol !== "https:")) {
  throw new Error("Production Google redirect and frontend URLs must use HTTPS");
}

const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be an integer between 1 and 65535");

await connectDatabase();
const app = createApp(express);
const server = app.listen(port, () => console.info(`RankForge API listening on port ${port}`));

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.info(`${signal} received; closing API`);
  server.close(async (error) => {
    try {
      await closeDatabase();
      process.exit(error ? 1 : 0);
    } catch (closeError) {
      console.error(closeError);
      process.exit(1);
    }
  });
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
