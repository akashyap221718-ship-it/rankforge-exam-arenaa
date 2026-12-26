# Start the local Piston runner on Windows

The backend is configured with `PISTON_URL=http://127.0.0.1:2000`. This requires a Piston API listening on port 2000. The current development machine does not have Docker installed, so the runner is not active yet.

## 1. Install Docker Desktop

Install Docker Desktop for Windows and enable its WSL 2 Linux engine. Restart Windows if the installer asks. Open Docker Desktop and wait until it reports that the engine is running. The WSL 2 backend is the standard Docker Desktop option for Linux containers on Windows: <https://docs.docker.com/desktop/features/wsl/>.

## 2. Start Piston

Open PowerShell in a folder where you want the Piston source checkout:

```powershell
git clone https://github.com/engineer-man/piston.git
Set-Location piston
docker compose up -d api
```

Piston's API container starts without language packages, so install the runtimes you want before using the workspace. In the same checkout, run:

```powershell
Set-Location cli
npm install
Set-Location ..
node .\cli\index.js ppman install python
node .\cli\index.js ppman install java
```

Piston's CLI also documents installing other runtime packages with `ppman install <language>`: <https://github.com/engineer-man/piston#usage>.

## 3. Check the runner

Run this in PowerShell:

```powershell
Invoke-RestMethod http://127.0.0.1:2000/api/v2/runtimes
```

The response should include the installed Python and Java runtime names and versions.

## 4. Restart RankForge

Keep this in `Backend/.env`:

```env
PISTON_URL=http://127.0.0.1:2000
```

Restart the backend process. In Question Admin, open a coding problem and confirm **Available Piston runtimes** loads. Configure that problem's `languageConfigs` with exact `language` and `version` values from the runtime response.

`Run sample tests` sends a temporary execution request and does not create a MongoDB attempt. `Submit solution` runs the hidden tests and stores the attempt.

Keep the Piston API reachable only by the backend. Self-hosting avoids per-request API charges, but uses the compute and storage of the machine running Docker.
