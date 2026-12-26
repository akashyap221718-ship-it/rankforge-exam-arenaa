# RankForge Backend

Standalone Node.js + Express API using MongoDB/Mongoose, Google OpenID Connect authentication, and Zod request validation. Authentication uses a backend-only OAuth client secret, a server-side Mongo session, an HttpOnly cookie, PKCE, state and nonce validation, and CSRF protection on write requests.

## Setup

1. Use Node.js 20 or newer.
2. From this directory, run `npm install`.
3. Copy `.env.example` to `.env` and set the MongoDB URI, Google OAuth client ID/secret, exact Google callback URI, and deployed frontend/API origins.
4. In Google Cloud Console, create a **Web application** OAuth client. Add the frontend URL as an authorized JavaScript origin and set `GOOGLE_REDIRECT_URI` as an authorized redirect URI. The redirect URI must match exactly.
5. Put administrator Google account email addresses in `ADMIN_EMAILS` (comma-separated). Only verified Google email claims are accepted.
6. Run `npm start` in the deployed environment. `npm run dev` is for development only; there is no authentication bypass.

OAuth uses only the `openid email profile` scopes. Never put `GOOGLE_CLIENT_SECRET` in the frontend environment, source control, or a client-side bundle. Use your host's encrypted secret manager for deployed credentials.

MongoDB transactions are used when writing a practice attempt and its learner statistics together. Use MongoDB Atlas or a local replica set.

## API

All endpoints are under `/api/v1`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/healthz` | Public | Health check |
| GET | `/auth/google` | Public | Start Google authorization-code sign-in |
| GET | `/auth/google/callback` | Google redirect | Validate state/PKCE/nonce and establish the app session |
| GET | `/auth/me` | Public | Return current signed-in state and CSRF token |
| POST | `/auth/logout` | Signed in + CSRF | Revoke the app session and clear its cookie |
| GET | `/profile` | Signed in | Create if missing and return profile plus completion percentage |
| PATCH | `/profile` | Signed in | Update supplied profile fields |
| GET | `/questions/practice` | Signed in | Published question listing with filters and pagination |
| GET | `/questions/practice/:id` | Signed in | One published question without its answer key |
| GET | `/questions/admin` | Admin | Admin question listing, including unpublished questions |
| POST | `/questions/admin` | Admin | Create a question |
| GET | `/questions/admin/:id` | Admin | Read one question for editing |
| PATCH | `/questions/admin/:id` | Admin | Edit a question |
| DELETE | `/questions/admin/:id` | Admin | Delete a question |
| POST | `/practice/attempts` | Signed in | Submit an MCQ attempt and receive score result |
| GET | `/practice/progress` | Signed in | Overall and per-subject progress and learner stats |
| GET | `/practice/recent-activity` | Signed in | Most recent 20 attempts |
| GET | `/practice/activity-calendar` | Signed in | Daily attempt counts for the last 365 days and streaks |
| GET | `/practice/leaderboard` | Signed in | Top 100 learners by rating and solved count |
| GET | `/materials/engineering` | Public | Built-in engineering materials; optional `branch` filter |
| GET | `/materials/interview/roles` | Public | Interview roles, categories, and question counts |
| GET | `/materials/interview/questions` | Public | Interview questions; optional exact `role` filter |
| POST | `/feedback` | Signed in | Save feedback with status `New` |
| GET | `/coding/problems` | Signed in | List published MongoDB coding challenges; optional `search`, `difficulty`, `status`, and `topic` filters |
| GET | `/coding/languages` | Signed in | List language runtimes supported by the configured Piston service |
| GET | `/coding/problems/:id` | Signed in | Read a challenge and the learner's latest saved submission |
| POST | `/coding/problems/:id/run` | Signed in + CSRF | Run visible sample cases |
| POST | `/coding/problems/:id/submit` | Signed in + CSRF | Run sample and hidden cases and save the submission |
| GET | `/coding/admin` | Admin | Filter and paginate coding problems |
| POST | `/coding/admin` | Admin + CSRF | Create a coding problem |
| GET | `/coding/admin/:id` | Admin | Read a coding problem for editing |
| PATCH | `/coding/admin/:id` | Admin + CSRF | Update a coding problem |
| DELETE | `/coding/admin/:id` | Admin + CSRF | Delete a coding problem |

Coding problems use only the `CodingProblem` MongoDB collection; no coding problems are seeded. Create one with the admin form or `POST /coding/admin`. The request body example is in [`examples/coding-problem.create.json`](examples/coding-problem.create.json). To list learner-visible problems, call `GET /coding/problems`; this returns the stored published problems in `items`. Configure each challenge's `languageConfigs` array with Piston `language`, `version`, display `name`, `starterCode`, and that language's `harness`. The admin form shows runtimes returned by `GET /coding/languages`. Run and submit requests send the selected `language` and `version`; the backend accepts only configurations saved for that challenge. Configure a self-hosted Piston service with `PISTON_URL`. The backend defaults to `http://127.0.0.1:2000`; when services run in different containers, set `PISTON_URL` to the Piston service name on their private network. The public Piston API is no longer freely available; self-hosting removes per-request provider charges but still requires a machine to run the sandbox. Keep Piston private behind the backend.

`POST /coding/problems/:id/run` is a temporary sample run: it returns sample-case results and does not create a `CodingAttempt`. `POST /coding/problems/:id/submit` runs visible plus hidden cases and stores the submitted code, language, outcome, and test counts in MongoDB.

### Question form fields

Required: `subject`, `topic`, `prompt`, `options` (2–8 strings), `answerIndex` (zero-based index into options), `explanation`, and `difficulty` (`Easy`, `Medium`, or `Hard`). `type` is currently `MCQ`. Optional fields: `tags`, `exam`, `year`, `marks`, and `published`.

Question listing accepts `search`, `subject`, `topic`, `type`, `difficulty`, `tag`, `exam`, `year`, `published` (admin listing), `page`, `limit` (max 100), `sortBy`, and `order`.

Example create body:

```json
{
  "subject": "Data Structures",
  "topic": "Arrays",
  "type": "MCQ",
  "prompt": "Which operation is constant time for an array when its index is known?",
  "options": ["Read an element", "Find an unsorted value", "Insert at the beginning", "Sort all values"],
  "answerIndex": 0,
  "explanation": "Array indexing provides direct access to an element.",
  "difficulty": "Easy",
  "tags": ["arrays", "complexity"],
  "published": true
}
```

Authenticated API calls use the HttpOnly session cookie automatically. Frontend write requests must send the CSRF token returned by `/auth/me` in `X-CSRF-Token`. Admin authorization uses the normalized verified Google email allowlist in `ADMIN_EMAILS`.

For production, use HTTPS, a MongoDB deployment with backups, `COOKIE_SAME_SITE=lax` when the app and API share the same site (for example `app.example.com` and `api.example.com`), and `COOKIE_SAME_SITE=none` only when they are cross-site. If HTTPS terminates at a reverse proxy, set `TRUST_PROXY=true`. Configure CORS `CLIENT_ORIGIN` with the exact frontend origin(s).
