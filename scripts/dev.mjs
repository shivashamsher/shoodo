// Starts Next.js, plus the local backend unless .env.local names a Supabase project.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { waitFor } from "./wait-for.mjs";
const hosted = existsSync(".env.local") && /^NEXT_PUBLIC_SUPABASE_URL=\S+/m.test(readFileSync(".env.local", "utf8"));
const kids = [];
const stop = () => kids.forEach((k) => k.kill());
const run = (args) => { const k = spawn(process.execPath, args, { stdio: "inherit" }); k.on("exit", (c) => { stop(); process.exit(c ?? 0); }); kids.push(k); };
process.on("SIGINT", stop); process.on("SIGTERM", stop);
if (!hosted) {
  run(["--import", "tsx", "local-backend/server.mts"]);
  await waitFor("http://127.0.0.1:54321/health", 60_000);
}
run(["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)]);
