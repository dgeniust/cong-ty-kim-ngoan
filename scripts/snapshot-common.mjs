#!/usr/bin/env node
/**
 * Build snapshot of the website content (`GET /api/v1/common`, every page) → snapshots/common.snapshot.json.
 *
 * Runs before `next build` (npm "prebuild") and `next dev` ("predev"). The server uses the file only when the backend
 * cannot be reached and no newer good copy exists (src/lib/common/server.ts). It never fails the build: when the
 * backend is down the previous file is kept as it is (or no file is written), and a warning is printed.
 *
 * Origin: API_ORIGIN, same rules as src/lib/api-origin.ts ("off" = skip).
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const DEFAULT_API_ORIGIN = "https://backend-phanbon-production.up.railway.app";
const OUT_FILE = path.join(process.cwd(), "snapshots", "common.snapshot.json");
const PER_PAGE = 100;
const MAX_PAGES = 20;
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 15_000;

function apiOrigin() {
  const raw = (process.env.API_ORIGIN ?? "").trim();
  if (raw.toLowerCase() === "off") return "";
  return (raw || DEFAULT_API_ORIGIN).replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
}

async function fetchPage(origin, page) {
  const url = `${origin}/api/v1/common?${new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) })}`;
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} at page ${page}`);
  const data = await res.json();
  if (!Array.isArray(data.items) || typeof data.pages !== "number") throw new Error(`unexpected answer at page ${page}`);
  return data;
}

/** Every item, read with one consistent revision (the set changed mid-way → read again). */
async function loadAll(origin) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const items = [];
    let revision = null;
    let consistent = true;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const data = await fetchPage(origin, page);
      if (page === 1) revision = data.revision ?? null;
      else if (data.revision !== revision) {
        consistent = false;
        break;
      }
      items.push(...data.items);
      if (page >= data.pages) break;
    }
    if (consistent) return { revision, items };
  }
  throw new Error("content kept changing while it was read");
}

async function main() {
  const origin = apiOrigin();
  if (!origin) return console.warn("[snapshot-common] API_ORIGIN=off – skipped");
  try {
    const { revision, items } = await loadAll(origin);
    await mkdir(path.dirname(OUT_FILE), { recursive: true });
    // write then rename: a half-written file is never read by the server
    const tmp = `${OUT_FILE}.tmp`;
    await writeFile(tmp, JSON.stringify({ generated_at: new Date().toISOString(), origin, revision, items }), "utf8");
    await rename(tmp, OUT_FILE);
    console.log(`[snapshot-common] ${items.length} keys, revision ${revision} → ${path.relative(process.cwd(), OUT_FILE)}`);
  } catch (error) {
    console.warn(`[snapshot-common] backend not reachable, previous snapshot kept: ${error instanceof Error ? error.message : error}`);
  }
}

await main();
