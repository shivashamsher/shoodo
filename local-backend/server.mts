/**
 * A small local stand-in for Supabase (auth, REST, RPC, storage, realtime) on embedded
 * Postgres, so SHOODO runs and can be tested end to end without Docker or an account.
 * Development only: it binds to 127.0.0.1 and implements just what this app uses.
 */
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asUser, openDatabase } from "./database.ts";

const PORT = Number(process.env.LOCAL_BACKEND_PORT ?? 54321);
const DATA = process.env.LOCAL_BACKEND_DATA ?? ".local/db";
const SECRET = "local-development-only-not-a-secret";

// Claim the port before touching the data folder: two processes must never open it at once.
const server = createServer((req, res) => void handle(req, res));
await new Promise<void>((ok) => {
  server.once("error", (e: NodeJS.ErrnoException) => {
    console.error(e.code === "EADDRINUSE" ? `Port ${PORT} is in use. The local backend is probably already running in another window.` : e.message);
    process.exit(1);
  });
  server.listen(PORT, "127.0.0.1", ok);
});
if (DATA !== "memory") mkdirSync(DATA, { recursive: true });
let db!: PGlite;
const ready = openDatabase(DATA === "memory" ? undefined : DATA).then((d) => { db = d; });

type Json = Record<string, unknown>;
class HttpError extends Error {
  constructor(public status: number, public body: Json) { super(String(body.message ?? body.msg)); }
}
const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");
const sign = (d: string) => createHmac("sha256", SECRET).update(d).digest("base64url");
function makeJwt(sub: string, email: string) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify({ sub, email, role: "authenticated", aud: "authenticated", iat: now, exp: now + 3600, session_id: randomUUID() }))}`;
  return `${body}.${sign(body)}`;
}
function readJwt(token?: string | null): string | null {
  const [h, p, s] = (token ?? "").split(".");
  if (!s || sign(`${h}.${p}`) !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  return claims.exp > Date.now() / 1000 ? claims.sub : null;
}
const hash = (pw: string, salt = randomBytes(12).toString("hex")) => `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
const verify = (pw: string, stored: string) => timingSafeEqual(Buffer.from(hash(pw, stored.split(":")[0])), Buffer.from(stored));

type UserRow = { id: string; email: string; password_hash: string; raw_user_meta_data: Json; created_at: string };
const userJson = (u: UserRow) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.created_at, user_metadata: u.raw_user_meta_data, app_metadata: { provider: "email" }, identities: [], created_at: u.created_at });
async function session(u: UserRow) {
  const refresh = randomBytes(16).toString("hex");
  await db.query("insert into auth.refresh_tokens values ($1, $2)", [refresh, u.id]);
  return { access_token: makeJwt(u.id, u.email), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: refresh, user: userJson(u) };
}

async function auth(path: string, url: URL, body: Json, uid: string | null) {
  const email = String(body.email ?? "").toLowerCase();
  const find = async (where: string, v: string) => (await db.query<UserRow>(`select * from auth.users where ${where} = $1`, [v])).rows[0];
  if (path === "signup") {
    if (String(body.password ?? "").length < 6) throw new HttpError(422, { code: "weak_password", msg: "Password should be at least 6 characters." });
    if (await find("email", email)) throw new HttpError(422, { code: "user_already_exists", msg: "User already registered" });
    const r = await db.query<UserRow>("insert into auth.users (email, password_hash, raw_user_meta_data) values ($1, $2, $3) returning *", [email, hash(String(body.password)), JSON.stringify(body.data ?? {})]);
    return session(r.rows[0]);
  }
  if (path === "token" && url.searchParams.get("grant_type") === "password") {
    const u = await find("email", email);
    if (!u || !verify(String(body.password), u.password_hash)) throw new HttpError(400, { code: "invalid_credentials", msg: "Invalid login credentials" });
    return session(u);
  }
  if (path === "token" && url.searchParams.get("grant_type") === "refresh_token") {
    const r = await db.query<{ user_id: string }>("select user_id from auth.refresh_tokens where token = $1", [body.refresh_token]);
    if (!r.rows[0]) throw new HttpError(400, { code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
    return session(await find("id", r.rows[0].user_id));
  }
  if (path === "recover") { console.log(`[local] password reset requested; no email is sent locally`); return {}; }
  if (path === "logout") return null;
  if (path === "user") {
    if (!uid) throw new HttpError(401, { code: "no_authorization", msg: "Not signed in" });
    if (body.password) await db.query("update auth.users set password_hash = $1 where id = $2", [hash(String(body.password)), uid]);
    const u = await find("id", uid);
    if (!u) throw new HttpError(403, { code: "user_not_found", msg: "User not found" });
    return userJson(u);
  }
  throw new HttpError(404, { msg: `auth/${path} is not available locally` });
}

const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new HttpError(400, { message: `bad identifier ${s}` }); return `"${s}"`; };
const OPS: Record<string, string> = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", ilike: "ilike", like: "like" };
function condition(col: string, expr: string, params: unknown[]): string {
  const [op, ...rest] = expr.split("."); const v = rest.join(".");
  if (op === "not") return `not (${condition(col, v, params)})`;
  if (op === "is") return `${ident(col)} is ${v === "null" ? "null" : v === "true" ? "true" : "false"}`;
  if (op === "in") { params.push(v.slice(1, -1).split(",").map((x) => x.replace(/^"|"$/g, ""))); return `${ident(col)}::text = any($${params.length})`; }
  if (!OPS[op]) throw new HttpError(400, { message: `filter ${op} is not supported locally` });
  params.push(op.includes("like") ? v.replaceAll("*", "%") : v);
  return `${ident(col)} ${OPS[op]} $${params.length}`;
}
function where(url: URL, params: unknown[]) {
  const c: string[] = [];
  for (const [k, v] of url.searchParams) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
    if (k === "or") c.push(`(${v.slice(1, -1).split(",").map((p) => { const [col, ...r] = p.split("."); return condition(col, r.join("."), params); }).join(" or ")})`);
    else c.push(condition(k, v, params));
  }
  return c.length ? ` where ${c.join(" and ")}` : "";
}

async function rest(req: IncomingMessage, path: string, url: URL, body: Json, tx: Transaction) {
  if (path.startsWith("rpc/")) {
    const fn = path.slice(4);
    const meta = await tx.query<{ names: string[] | null; types: string[]; ret: string }>(
      "select p.proargnames as names, array(select format_type(t, null) from unnest(p.proargtypes) with ordinality x(t, o) order by o) as types, format_type(p.prorettype, null) as ret from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1", [fn]);
    const m = meta.rows[0];
    if (!m) throw new HttpError(404, { code: "PGRST202", message: `Could not find the function public.${fn}` });
    const params: unknown[] = [];
    const args = Object.entries(body).map(([k, v]) => {
      const i = (m.names ?? []).indexOf(k);
      if (i < 0) throw new HttpError(404, { code: "PGRST202", message: `Unknown argument ${k} for ${fn}` });
      params.push(v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v));
      return `${ident(k)} := $${params.length}::text::${m.types[i]}`;
    });
    const r = await tx.query<{ r: unknown }>(`select to_jsonb(public.${ident(fn)}(${args.join(", ")})) as r`, params);
    return m.ret === "void" ? undefined : (r.rows[0]?.r ?? null);
  }
  const table = `public.${ident(path)}`; const params: unknown[] = [];
  const sel = (url.searchParams.get("select") ?? "*").split(",").map((c) => (c === "*" ? "*" : ident(c.trim()))).join(", ");
  const returning = String(req.headers.prefer ?? "").includes("return=representation") ? ` returning ${sel}` : "";
  const wrap = async (sql: string, write = false) => (await tx.query<{ r: Json }>(write ? `with q as (${sql}) select to_jsonb(q) as r from q` : `select to_jsonb(q) as r from (${sql}) q`, params)).rows.map((x) => x.r);
  let rows: Json[] | undefined;
  if (req.method === "GET" || req.method === "HEAD") {
    const order = url.searchParams.get("order")?.split(",").map((o) => { const [c, ...f] = o.split("."); return `${ident(c)}${f.includes("desc") ? " desc" : ""}${f.includes("nullslast") ? " nulls last" : f.includes("nullsfirst") ? " nulls first" : ""}`; }).join(", ");
    const num = (k: string) => (url.searchParams.has(k) ? ` ${k} ${Number(url.searchParams.get(k))}` : "");
    rows = await wrap(`select ${sel} from ${table}${where(url, params)}${order ? ` order by ${order}` : ""}${num("limit")}${num("offset")}`);
  } else {
    let sql: string;
    if (req.method === "POST") {
      const items = (Array.isArray(body) ? body : [body]) as Json[]; const cols = Object.keys(items[0]);
      sql = `insert into ${table} (${cols.map(ident).join(", ")}) values ${items.map((it) => `(${cols.map((c) => { params.push(it[c]); return `$${params.length}`; }).join(", ")})`).join(", ")}`;
    } else if (req.method === "PATCH") {
      const set = Object.entries(body).map(([k, v]) => { params.push(v); return `${ident(k)} = $${params.length}`; }).join(", ");
      sql = `update ${table} set ${set}${where(url, params)}`;
    } else sql = `delete from ${table}${where(url, params)}`;
    if (returning) rows = await wrap(sql + returning, true); else await tx.query(sql, params);
  }
  if (rows && String(req.headers.accept ?? "").includes("pgrst.object")) {
    if (rows.length !== 1) throw new HttpError(406, { code: "PGRST116", message: "Cannot coerce the result to a single JSON object", details: `The result contains ${rows.length} rows`, hint: null });
    return rows[0];
  }
  return rows;
}

async function storage(req: IncomingMessage, res: ServerResponse, path: string, raw: Buffer, uid: string | null) {
  const pub = path.match(/^object\/public\/avatars\/(.+)$/);
  if (pub) {
    const r = await db.query<{ mime: string; body: string }>("select mime, body from storage.objects where bucket_id = 'avatars' and name = $1", [decodeURIComponent(pub[1])]);
    if (!r.rows[0]) throw new HttpError(404, { message: "Object not found" });
    res.writeHead(200, { "content-type": r.rows[0].mime, "cache-control": "no-cache" }); res.end(Buffer.from(r.rows[0].body, "base64")); return true;
  }
  if (req.method === "DELETE" && path === "object/avatars" && uid) {
    const { prefixes } = JSON.parse(raw.toString()) as { prefixes: string[] };
    return asUser(db, uid, async (tx) => (await tx.query("delete from storage.objects where bucket_id = 'avatars' and name = any($1) returning name", [prefixes])).rows);
  }
  const up = path.match(/^object\/avatars\/(.+)$/);
  if (!up || !uid) throw new HttpError(400, { message: "Unsupported storage request" });
  const form = await new Response(new Uint8Array(raw), { headers: { "content-type": String(req.headers["content-type"]) } }).formData().catch(() => null);
  const file = form && [...form.values()].find((v): v is File => typeof v !== "string");
  const bytes = file ? Buffer.from(await file.arrayBuffer()) : raw; const mime = file ? file.type : String(req.headers["content-type"]);
  if (bytes.length > 1048576 || !["image/webp", "image/png", "image/jpeg"].includes(mime)) throw new HttpError(400, { message: "Invalid file" });
  await asUser(db, uid, (tx) => tx.query("insert into storage.objects (bucket_id, name, mime, body) values ('avatars', $1, $2, $3) on conflict (bucket_id, name) do update set body = excluded.body, mime = excluded.mime", [decodeURIComponent(up[1]), mime, bytes.toString("base64")]));
  return { Key: `avatars/${up[1]}`, path: up[1] };
}

/** Test helper: past days cannot be written through the real API, so seed them here. Local only. */
async function seedHistory(uid: string | null, body: Json) {
  if (!uid) throw new HttpError(401, { code: "no_authorization", message: "Not signed in" });
  await db.query(`insert into public.daily_progress (user_id, date, total_tasks, completed_tasks, focus_seconds, pomodoros)
    select $1, private.local_today($1) - x.ago, x.total, x.completed, x.focus_seconds, x.pomodoros
    from jsonb_to_recordset($2::jsonb) x (ago int, total int, completed int, focus_seconds int, pomodoros int) where x.ago > 0
    on conflict (user_id, date) do nothing`, [uid, JSON.stringify(body.days ?? [])]);
  return { ok: true };
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  await ready;
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, x-upsert, x-supabase-api-version, cache-control", "access-control-allow-methods": "*, GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS" };
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);
  if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  try {
    const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks); const uid = readJwt(req.headers.authorization?.replace(/^Bearer /, ""));
    const [, area, , ...restPath] = url.pathname.split("/"); const path = restPath.join("/");
    let out: unknown;
    if (area === "health") out = { ok: true };
    else if (area === "storage") { out = await storage(req, res, path, raw, uid); if (out === true) return; }
    else {
      const body = raw.length ? JSON.parse(raw.toString()) : {};
      if (area === "auth") out = await auth(path, url, body, uid);
      else if (area === "rest") out = await asUser(db, uid, (tx) => rest(req, path, url, body, tx));
      else if (area === "local" && path === "history") out = await seedHistory(uid, body);
      else throw new HttpError(404, { message: "Not found" });
    }
    if (out === undefined) res.writeHead(204).end();
    else res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(out));
  } catch (e) {
    // The auth client reads `error_code`; the REST client reads `code`.
    if (e instanceof HttpError) { res.writeHead(e.status, { "content-type": "application/json" }).end(JSON.stringify({ ...e.body, error_code: e.body.code })); return; }
    const pg = e as { code?: string; message: string; detail?: string };
    res.writeHead(pg.code === "42501" ? (readJwt(req.headers.authorization?.slice(7)) ? 403 : 401) : pg.code ? 400 : 500, { "content-type": "application/json" })
      .end(JSON.stringify({ code: pg.code ?? "500", message: pg.message, details: pg.detail ?? null, hint: null }));
  }
}

/* ---- realtime: private channels, broadcast, presence ---- */
type Sub = { ws: WebSocket; topic: string; uid: string | null; key: string; joinRef: string | null; meta?: Json };
const subs = new Set<Sub>();
const send = (s: { ws: WebSocket }, msg: unknown[]) => { if (s.ws.readyState === 1) s.ws.send(JSON.stringify(msg)); };
const topicOf = (t: string) => t.replace(/^realtime:/, "");
const fanout = (topic: string, event: string, payload: unknown, except?: Sub) => {
  for (const s of subs) if (s.topic === topic && s !== except) send(s, [null, null, topic, event, payload]);
};
/** Asks the real RLS policies on realtime.messages, then rolls back. */
async function allowed(uid: string | null, topic: string, write: boolean, extension: string) {
  if (!uid) return false;
  let ok = false;
  await asUser(db, uid, async (tx) => {
    await tx.query("select set_config('realtime.topic', $1, true)", [topicOf(topic)]);
    if (write) { await tx.query("insert into realtime.messages (topic, extension) values ($1, $2)", [topicOf(topic), extension]); ok = true; }
    else {
      await tx.exec("reset role"); await tx.query("insert into realtime.messages (topic, extension) values ($1, $2)", [topicOf(topic), extension]);
      await tx.exec("set local role authenticated"); ok = (await tx.query("select 1 from realtime.messages where topic = $1", [topicOf(topic)])).rows.length > 0;
    }
    await tx.rollback();
  }).catch(() => { ok = false; });
  return ok;
}
const drop = (s: Sub) => { subs.delete(s); if (s.meta) fanout(s.topic, "presence_diff", { joins: {}, leaves: { [s.key]: { metas: [s.meta] } } }); };

new WebSocketServer({ server, path: "/realtime/v1/websocket" }).on("connection", (ws) => {
  ws.on("close", () => { for (const s of [...subs]) if (s.ws === ws) drop(s); });
  ws.on("message", async (data: Buffer, binary) => {
    let joinRef: string | null, ref: string | null, topic: string, event: string, payload: Json;
    if (binary) {
      const l = [data[1], data[2], data[3], data[4], data[5]]; let o = 7;
      const part = l.map((n) => { const v = data.subarray(o, o + n).toString(); o += n; return v; });
      [joinRef, ref, topic] = part; event = "broadcast"; payload = { type: "broadcast", event: part[3], payload: JSON.parse(data.subarray(o).toString() || "{}") };
    } else [joinRef, ref, topic, event, payload] = JSON.parse(data.toString());
    const reply = (status: string, response: unknown = {}) => send({ ws }, [joinRef, ref, topic, "phx_reply", { status, response }]);
    if (event === "heartbeat") return reply("ok");
    const sub = [...subs].find((s) => s.ws === ws && s.topic === topic);
    if (event === "phx_join") {
      const cfg = (payload.config ?? {}) as { private?: boolean; presence?: { key?: string } };
      const uid = readJwt(payload.access_token as string);
      if (cfg.private && !(await allowed(uid, topic, false, "broadcast"))) return reply("error", { reason: "Unauthorized: You do not have permissions to read from this Channel topic" });
      if (sub) drop(sub);
      const s: Sub = { ws, topic, uid, key: cfg.presence?.key || randomUUID(), joinRef };
      subs.add(s); reply("ok", { postgres_changes: [] });
      const state: Record<string, { metas: Json[] }> = {};
      for (const o of subs) if (o.topic === topic && o.meta) (state[o.key] ??= { metas: [] }).metas.push(o.meta);
      return send(s, [null, null, topic, "presence_state", state]);
    }
    if (!sub) return;
    if (event === "phx_leave") { reply("ok"); drop(sub); }
    else if (event === "access_token") sub.uid = readJwt(payload.access_token as string);
    else if (event === "broadcast") { if (await allowed(sub.uid, topic, true, "broadcast")) fanout(topic, "broadcast", payload, sub); }
    else if (event === "presence") {
      if (!(await allowed(sub.uid, topic, true, "presence"))) return reply("error", { reason: "Unauthorized" });
      const old = sub.meta;
      sub.meta = payload.event === "track" ? { ...(payload.payload as Json), phx_ref: randomBytes(6).toString("hex") } : undefined;
      reply("ok");
      fanout(topic, "presence_diff", { joins: sub.meta ? { [sub.key]: { metas: [sub.meta] } } : {}, leaves: old ? { [sub.key]: { metas: [old] } } : {} });
    }
  });
});
await ready;
await db.listen("realtime", (raw) => {
  const m = JSON.parse(raw) as { topic: string; event: string; payload: unknown };
  fanout(`realtime:${m.topic}`, "broadcast", { type: "broadcast", event: m.event, payload: m.payload });
});
setInterval(() => { db.exec("select private.sweep_timers(); select private.daily_maintenance();").catch((e) => console.error("[local] maintenance", e.message)); }, 60_000);
console.log(`Local SHOODO backend on http://127.0.0.1:${PORT}`);
