#!/usr/bin/env node
/**
 * Rate-limit burst test: verifies that (a) scripted bursts get throttled and
 * (b) realistic multi-user play does NOT. Run against a dev server:
 *
 *   node scripts/burst-test.mjs http://localhost:3000 "<cookie header>"
 *
 * Get the cookie header from your browser's devtools while logged in
 * (Application → Cookies, or copy from a request). Use a throwaway account.
 */

const [base = "http://localhost:3000", cookie = ""] = process.argv.slice(2);

async function hit(path, init = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Cookie: cookie, ...init.headers },
  });
  return res.status;
}

function summarize(name, statuses) {
  const ok = statuses.filter((s) => s < 400).length;
  const limited = statuses.filter((s) => s === 429).length;
  const other = statuses.length - ok - limited;
  console.log(`${name}: ${ok} ok, ${limited} rate-limited, ${other} other (of ${statuses.length})`);
}

// 1. Public reads: 60 quick hits should all pass (limit is 120/min).
{
  const statuses = await Promise.all(
    Array.from({ length: 60 }, () => hit("/api/me"))
  );
  summarize("public reads x60 (expect ~all ok)", statuses);
}

// 2. Action burst: 50 rapid plays — normal play is a few/min, so the tail
//    of this burst SHOULD be limited (limit 30/min).
if (cookie) {
  const statuses = [];
  for (let i = 0; i < 50; i++) {
    statuses.push(await hit("/api/pet/play", { method: "POST", body: JSON.stringify({ petId: "00000000-0000-0000-0000-000000000000" }) }));
  }
  summarize("action burst x50 (expect ~30 pass, rest 429)", statuses);
} else {
  console.log("(skipping authenticated burst — no cookie provided)");
}
