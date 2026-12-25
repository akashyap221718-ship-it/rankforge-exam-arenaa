import { spawn } from "node:child_process";

const services = ["server", "client"];
const children = [];
let stopping = false;

function stopAll(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
  process.exitCode = exitCode;
}

for (const service of services) {
  const command = process.platform === "win32" ? "npm.cmd" : "npm";
  const child = spawn(command, ["run", "dev", "--prefix", service], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  children.push(child);
  child.on("error", (error) => {
    console.error(`Could not start ${service}:`, error.message);
    stopAll(1);
  });
  child.on("exit", (code) => {
    if (!stopping) {
      if (code !== 0) console.error(`${service} stopped with exit code ${code ?? 1}`);
      stopAll(code ?? 1);
    }
  });
}

process.on("SIGINT", () => stopAll());
process.on("SIGTERM", () => stopAll());
