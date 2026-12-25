# RankForge Exam Arena

RankForge is a React exam-practice frontend backed by an Express API, MongoDB Atlas, and Clerk authentication.

## Structure

- `client/` contains the React, TypeScript, Vite, and Tailwind application. Generated API hooks live in `client/src/services/api-client-react`.
- `server/` contains the Express API, MongoDB connection/collections, and database seed scripts.
- `lib/api-zod` and `lib/api-spec` hold the shared API contract and its OpenAPI source/code generator.
- `artifacts/mockup-sandbox` is a separate component-preview sandbox.

## Local development

Use Node.js 24 and pnpm 10. Install the workspace dependencies and copy `.env.example` to `.env`. Replace `<db_password>` in `MONGODB_URI` with the Atlas database user's password and set your Clerk development keys. If the password contains URI-reserved characters, URL-encode it. In Atlas, allow your development IP and ensure the database user has read/write access. Start both services from the repository root with:

```powershell
corepack pnpm install --frozen-lockfile
npm run dev
```

`npm run dev` starts the client and server together. The client runs at `http://localhost:5000` and proxies `/api` to `http://localhost:8080`. To run only one side, use `npm run dev:client` or `npm run dev:server`. To use a different local API, set `API_PROXY_TARGET`.

The repository uses pnpm workspace protocols (`catalog:` and `workspace:*`), so use pnpm to install dependencies even though npm is used to run the app scripts.

## Database

The API connects to the database named by `MONGODB_DATABASE` (default `rankforge`) and creates the required indexes on startup. It does not erase existing collections. The PostgreSQL records are not automatically copied to Atlas: wait for and run the separate migration script before expecting existing learner data, jobs, questions, or submissions to appear. The seed commands only create/update training content; they are not a PostgreSQL-to-MongoDB migration. Back up the source database before migration and verify collection counts afterward. Once Atlas is configured, optional seed commands are `npm run seed-questions --prefix server/scripts` and `npm run seed-coding --prefix server/scripts`.

## Build and verify

```powershell
npm run build
npm test
corepack pnpm exec tsc -b server/database lib/api-zod client/src/services/api-client-react
npm run typecheck --prefix server
npm run typecheck --prefix client
```

The API listens on `PORT` and starts with `npm start` after building. The root build creates the client in `client/dist/public` and the API bundle in `server/dist`.

## Deployment

- Deploy the Vercel project from the repository root. `vercel.json` builds the client and publishes `client/dist/public`.
- Deploy `server/` as a persistent Node.js service (for example, Render). Build with `npm run build --prefix server` and start with `npm start --prefix server`. Configure `PORT`, `MONGODB_URI`, `MONGODB_DATABASE`, Clerk keys, and `CLIENT_ORIGIN` in the host environment.
- Set `VITE_API_URL` and `VITE_CLERK_PUBLISHABLE_KEY` in Vercel build environment variables. Set `CLIENT_ORIGIN` on the API host to the Vercel/custom frontend origin. The client sends Clerk bearer tokens to the API; never expose the Clerk secret or MongoDB URI to the client.

The API and frontend retain the existing endpoint paths and generated validation schemas. MongoDB collections preserve the former table names and numeric IDs; production data must be copied with the migration script before switching traffic.