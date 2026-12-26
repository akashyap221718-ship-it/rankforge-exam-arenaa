import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { AuthSession } from "../models/AuthSession.js";
import { cookieOptions, OAUTH_COOKIE, readCookie, SESSION_COOKIE, sameSecret, sessionIdHash } from "../middlewares/authSession.js";
import { isAdminEmail } from "../middlewares/auth.js";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const SESSION_MAX_AGE = Math.max(1, Number(process.env.SESSION_TTL_DAYS || 7)) * 24 * 60 * 60 * 1000;
let jwksCache = { keys: [], validUntil: 0 };
const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
const frontendUrl = () => process.env.FRONTEND_URL.replace(/\/+$/, "");

async function googleKeys() {
  if (Date.now() < jwksCache.validUntil && jwksCache.keys.length) return jwksCache.keys;
  const response = await fetch(GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Google signing keys could not be retrieved");
  const data = await response.json();
  const maxAge = Number(response.headers.get("cache-control")?.match(/max-age=(\d+)/i)?.[1] || 300);
  jwksCache = { keys: data.keys || [], validUntil: Date.now() + Math.min(maxAge, 3600) * 1000 };
  return jwksCache.keys;
}

async function verifyGoogleIdToken(idToken, expectedNonce) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Invalid Google identity token");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("Unsupported Google identity token signature");
  const jwk = (await googleKeys()).find((key) => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) { jwksCache.validUntil = 0; throw new Error("Google identity token signing key was not found"); }
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const validSignature = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, Buffer.from(parts[2], "base64url"));
  const now = Math.floor(Date.now() / 1000);
  const audience = Array.isArray(claims.aud) ? claims.aud.includes(process.env.GOOGLE_CLIENT_ID) : claims.aud === process.env.GOOGLE_CLIENT_ID;
  const issuer = claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com";
  if (!validSignature || !issuer || !audience || !Number.isFinite(claims.exp) || claims.exp <= now || !Number.isFinite(claims.iat) || claims.iat > now + 60) {
    throw new Error("Google identity token validation failed");
  }
  if (!sameSecret(claims.nonce, expectedNonce) || typeof claims.sub !== "string" || !claims.sub) {
    throw new Error("Google identity token nonce validation failed");
  }
  if (claims.email_verified !== true || typeof claims.email !== "string") throw new Error("Google account email is not verified");
  return claims;
}

export function startGoogleAuth(_req, res) {
  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken(48);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const flow = Buffer.from(JSON.stringify({ state, nonce, verifier, createdAt: Date.now() })).toString("base64url");
  res.cookie(OAUTH_COOKIE, flow, { ...cookieOptions(10 * 60 * 1000), sameSite: "lax" });
  const url = new URL(GOOGLE_AUTH_URL);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  res.redirect(302, url.toString());
}

export async function googleCallback(req, res) {
  res.clearCookie(OAUTH_COOKIE, cookieOptions(0));
  try {
    const flowValue = readCookie(req, OAUTH_COOKIE);
    if (!flowValue || flowValue.length > 4096) throw new Error("OAuth state is missing");
    const flow = JSON.parse(Buffer.from(flowValue, "base64url").toString("utf8"));
    if (!sameSecret(req.query.state, flow.state) || Date.now() - flow.createdAt > 10 * 60 * 1000) throw new Error("OAuth state validation failed");
    if (typeof req.query.code !== "string") throw new Error("Google sign-in was not completed");

    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        code: req.query.code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        grant_type: "authorization_code",
        code_verifier: flow.verifier,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokens.id_token !== "string") throw new Error("Google code exchange failed");
    const claims = await verifyGoogleIdToken(tokens.id_token, flow.nonce);
    const userId = `google:${claims.sub}`;
    const rawSessionId = randomToken(32);
    const csrfToken = randomToken(32);
    const expiresAt = new Date(Date.now() + SESSION_MAX_AGE);
    await AuthSession.create({
      _id: sessionIdHash(rawSessionId), userId, googleSub: claims.sub,
      email: claims.email.toLowerCase(), name: claims.name || "", picture: claims.picture || null,
      csrfToken, expiresAt,
    });
    res.cookie(SESSION_COOKIE, rawSessionId, cookieOptions(SESSION_MAX_AGE));
    return res.redirect(303, `${frontendUrl()}/dashboard`);
  } catch (error) {
    console.error("Google OAuth callback failed:", error instanceof Error ? error.message : "unknown error");
    const target = new URL(frontendUrl());
    target.searchParams.set("authError", "google_sign_in_failed");
    return res.redirect(303, target.toString());
  }
}

export function getCurrentUser(req, res) {
  res.set("Cache-Control", "no-store");
  if (!req.authUser || !req.authSession) return res.json({ authenticated: false, isAdmin: false });
  res.json({
    authenticated: true,
    isAdmin: isAdminEmail(req.authUser.email),
    csrfToken: req.authSession.csrfToken,
    user: { id: req.authUser.id, name: req.authUser.name, email: req.authUser.email, picture: req.authUser.picture },
  });
}

export async function logout(req, res, next) {
  try {
    if (req.authSession) await AuthSession.deleteOne({ _id: req.authSession._id });
    res.clearCookie(SESSION_COOKIE, cookieOptions(0));
    res.set("Cache-Control", "no-store");
    res.json({ signedOut: true });
  } catch (error) { next(error); }
}
