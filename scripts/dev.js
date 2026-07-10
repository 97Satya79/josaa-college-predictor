import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// Resolve the uvicorn executable — prefer the Anaconda install used during setup.
const uvicornCandidates = [
  "/opt/anaconda3/bin/uvicorn",
  "/opt/homebrew/bin/uvicorn",
  "uvicorn" // system PATH fallback
];
const uvicorn = uvicornCandidates.find((p) => !p.startsWith("/") || existsSync(p)) ?? "uvicorn";

// ANSI colour helpers for prefixed log lines
const COLOURS = { server: "\x1b[36m", client: "\x1b[35m", ml: "\x1b[33m", reset: "\x1b[0m" };
function prefix(name, data) {
  const colour = COLOURS[name] ?? "";
  return data.toString().split("\n").filter(Boolean)
    .map((line) => `${colour}[${name}]${COLOURS.reset} ${line}`)
    .join("\n");
}

const commands = [
  // name        command   args                                     cwd    critical?
  ["server", "node",    ["server/index.js"],                       root,  true ],
  ["client", "npx",     ["vite", "--host", "0.0.0.0"],             root,  true ],
  ["ml",     uvicorn,   ["main:app", "--host", "0.0.0.0",
                          "--port", "8000", "--reload"],
                                            path.join(root, "ml"), false ]
];

const children = commands.map(([name, command, args, cwd, critical]) => {
  const child = spawn(command, args, { cwd, stdio: ["inherit", "pipe", "pipe"], shell: false });

  child.stdout.on("data", (d) => process.stdout.write(prefix(name, d) + "\n"));
  child.stderr.on("data", (d) => process.stderr.write(prefix(name, d) + "\n"));

  child.on("exit", (code) => {
    if (code && code !== 0) {
      if (critical) {
        console.error(`\x1b[31m[${name}] exited with code ${code} — shutting down\x1b[0m`);
        process.exitCode = code;
        shutdown();
      } else {
        // ML server failing is non-fatal: the app still works without AI badges
        console.warn(`\x1b[33m[${name}] exited with code ${code} — AI scoring will be unavailable\x1b[0m`);
      }
    }
  });
  return child;
});

function shutdown() {
  for (const child of children) {
    try { child.kill("SIGTERM"); } catch (_) { /* already dead */ }
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

