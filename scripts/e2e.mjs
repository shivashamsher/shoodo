// Builds the app and runs the browser tests against a throwaway in-memory backend,
// so tests never touch development data. Extra arguments go to Playwright.
//   npm run test:e2e -- tests/e2e/rooms.spec.ts
//   npm run test:e2e -- --keep     leaves the test servers running until Ctrl+C
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { waitFor } from "./wait-for.mjs";
const args = process.argv.slice(2).filter((a) => a !== "--keep"); const keep = process.argv.includes("--keep");
const backend = "http://127.0.0.1:54400"; const web = "http://localhost:3100";
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: backend, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-publishable-key", NEXT_PUBLIC_SITE_URL: web, LOCAL_BACKEND_PORT: "54400", LOCAL_BACKEND_DATA: "memory", E2E_URL: web };
const next = "node_modules/next/dist/bin/next"; const kids = [];
const start = (a) => { const k = spawn(process.execPath, a, { stdio: "inherit", env }); kids.push(k); return k; };
const finish = (k) => new Promise((ok) => k.on("exit", (c) => ok(c ?? 1)));
let code = 1;
try {
  start(["--import", "tsx", "local-backend/server.mts"]);
  const [built] = await Promise.all([finish(start([next, "build"])), waitFor(`${backend}/health`, 60_000)]);
  if (built !== 0) throw new Error("The production build failed.");
  start([next, "start", "-p", "3100"]);
  await waitFor(`${web}/login`, 30_000);
  code = await finish(start(["node_modules/@playwright/test/cli.js", "test", ...args]));
  if (keep) { console.log(`\nTest app still running at ${web}. Press Ctrl+C to stop.`); await new Promise((r) => process.once("SIGINT", r)); }
} catch (e) { console.error(e.message); }
finally {
  kids.forEach((k) => k.kill());
  // This build points at the throwaway backend, so make sure `npm start` cannot serve it by accident.
  rmSync(".next/BUILD_ID", { force: true });
}
process.exit(code);
