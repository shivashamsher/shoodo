/** Resolves once a local URL answers. */
export async function waitFor(url, timeout) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "manual" }); if (r.status < 500) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`${url} did not start within ${timeout / 1000}s`);
}
