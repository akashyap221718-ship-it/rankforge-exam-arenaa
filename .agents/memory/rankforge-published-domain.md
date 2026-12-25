---
name: RankForge deployment target
description: Current deployment is moving away from the former Replit workspace.
---

The user requested a Vercel frontend and a separately hosted Node.js API (such as Render), rather than the former Replit deployment.

**Why:** The deployment architecture has changed to a standalone React/Vite client and Express server.

**How to apply:** Use Vercel for the client and a persistent Node.js host for the API; configure their URLs and environment variables independently.
