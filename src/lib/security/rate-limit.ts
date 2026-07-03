import "server-only";

/**
 * Rate limiting with a shared Redis store (Upstash) in production so limits
 * hold across serverless instances. Falls back to a per-instance in-memory
 * sliding window in local dev when UPSTASH_REDIS_REST_URL is unset — good
 * enough for development, NOT for production (documented in the README).
 *
 * Categories (tuned for real play, verified with scripts/burst-test.mjs):
 *  - auth:      5 attempts / 10 min per IP+identifier — brute-force lockout
 *  - reward:    12 completions / hour per account — a legit run takes ~30s+,
 *               so an engaged player stays well under this
 *  - action:    30 / min per account — feeding/purchasing during normal play
 *               is at most a few per minute
 *  - public:    120 / min per IP — landing page & public reads
 */
export type RateCategory = "auth" | "reward" | "action" | "public";

const LIMITS: Record<RateCategory, { max: number; windowSeconds: number }> = {
  auth: { max: 5, windowSeconds: 600 },
  reward: { max: 12, windowSeconds: 3600 },
  action: { max: 30, windowSeconds: 60 },
  public: { max: 120, windowSeconds: 60 },
};

export interface RateResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Store {
  /** Returns number of hits in the current window after incrementing. */
  increment(key: string, windowSeconds: number): Promise<number>;
}

class MemoryStore implements Store {
  private hits = new Map<string, number[]>();
  async increment(key: string, windowSeconds: number): Promise<number> {
    const now = Date.now();
    const cutoff = now - windowSeconds * 1000;
    const arr = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    arr.push(now);
    this.hits.set(key, arr);
    if (this.hits.size > 10_000) this.hits.clear(); // crude memory guard
    return arr.length;
  }
}

class UpstashStore implements Store {
  constructor(
    private url: string,
    private token: string
  ) {}
  async increment(key: string, windowSeconds: number): Promise<number> {
    // Fixed-window counter via INCR + EXPIRE NX, pipelined in one request.
    const res = await fetch(`${this.url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}` },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSeconds), "NX"],
      ]),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`rate limit store error: ${res.status}`);
    const data = (await res.json()) as { result: number }[];
    return data[0].result;
  }
}

let store: Store | null = null;
function getStore(): Store {
  if (!store) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    store = url && token ? new UpstashStore(url, token) : new MemoryStore();
  }
  return store;
}

/**
 * `identifier` should be the user id for account-scoped categories and the
 * client IP for anonymous ones (callers combine both for auth).
 */
export async function checkRateLimit(
  category: RateCategory,
  identifier: string
): Promise<RateResult> {
  const { max, windowSeconds } = LIMITS[category];
  const windowId = Math.floor(Date.now() / (windowSeconds * 1000));
  const key = `rl:${category}:${identifier}:${windowId}`;
  try {
    const count = await getStore().increment(key, windowSeconds);
    return {
      allowed: count <= max,
      remaining: Math.max(0, max - count),
      retryAfterSeconds: windowSeconds,
    };
  } catch {
    // Fail closed for reward-granting endpoints, open for the rest — a
    // Redis outage shouldn't lock everyone out of the whole game, but it
    // also shouldn't turn the economy faucet uncapped.
    const failOpen = category !== "reward";
    return { allowed: failOpen, remaining: 0, retryAfterSeconds: 30 };
  }
}

export function clientIp(request: Request): string {
  // Vercel sets x-forwarded-for; leftmost entry is the client.
  const fwd = request.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || "unknown";
}
