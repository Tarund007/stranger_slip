import { Redis } from "@upstash/redis";
import { SEED_NOTES, type StrangerNote } from "./seedNotes";

const NOTES_KEY = "vault:notes";
const PRINTED_KEY = "stats:printed";
const VISITORS_KEY = "stats:visitors";
const WRITES_KEY = "config:writes_enabled";
const INITIAL_PRINTED_COUNT = 0;
const INITIAL_VISITED_BASE = 0;
const MAX_NOTES = 2000;

// In-memory fallback for local preview when Upstash env vars are missing
const memoryStore = {
  notes: [...SEED_NOTES] as StrangerNote[],
  printedCount: INITIAL_PRINTED_COUNT,
  writesEnabled: true,
  visitors: new Set<string>(),
  rateLimits: new Map<string, { count: number; expiresAt: number }>(),
  nextId: 4820,
};

let redisClient: Redis | null = null;
let redisChecked = false;

function getRedis(): Redis | null {
  if (redisChecked) return redisClient;
  redisChecked = true;
  if (
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    try {
      redisClient = Redis.fromEnv();
    } catch {
      redisClient = null;
    }
  }
  return redisClient;
}

export async function seedIfEmpty(): Promise<void> {
  const redis = getRedis();
  if (!redis) return;

  const len = await redis.llen(NOTES_KEY);
  if (len < 20) {
    const serialized = SEED_NOTES.map((n) => JSON.stringify(n));
    if (serialized.length > 0) {
      await redis.rpush(NOTES_KEY, ...serialized);
    }
  }

  const existingPrinted = await redis.get<number>(PRINTED_KEY);
  if (existingPrinted === null || existingPrinted === undefined) {
    await redis.set(PRINTED_KEY, INITIAL_PRINTED_COUNT);
  }

  const writes = await redis.get<string>(WRITES_KEY);
  if (writes === null || writes === undefined) {
    await redis.set(WRITES_KEY, "true");
  }
}

export async function recordVisitAndGetStatus(visitorId?: string): Promise<{
  printedCount: number;
  visitedCount: number;
  writesEnabled: boolean;
}> {
  const redis = getRedis();

  if (!redis) {
    if (visitorId) {
      memoryStore.visitors.add(visitorId);
    }
    return {
      printedCount: memoryStore.printedCount,
      visitedCount: INITIAL_VISITED_BASE + memoryStore.visitors.size,
      writesEnabled: memoryStore.writesEnabled,
    };
  }

  await seedIfEmpty();

  const pipeline = redis.pipeline();
  if (visitorId) {
    pipeline.sadd(VISITORS_KEY, visitorId);
  }
  pipeline.scard(VISITORS_KEY);
  pipeline.get<number>(PRINTED_KEY);
  pipeline.get<string>(WRITES_KEY);

  const results = await pipeline.exec();
  const cardIdx = visitorId ? 1 : 0;
  const uniqueVisitors = Number(results[cardIdx]) || 0;
  const printedCount =
    Number(results[cardIdx + 1]) || INITIAL_PRINTED_COUNT;
  const writesRaw = results[cardIdx + 2];
  const writesEnabled = writesRaw !== "false" && writesRaw !== false;

  return {
    printedCount,
    visitedCount: INITIAL_VISITED_BASE + uniqueVisitors,
    writesEnabled,
  };
}

export async function printRandomNote(excludeIds: string[] = []): Promise<{
  note: StrangerNote;
  printedCount: number;
}> {
  const redis = getRedis();
  const excludeSet = new Set(excludeIds);

  if (!redis) {
    memoryStore.printedCount += 1;
    const candidates = memoryStore.notes.filter((n) => !excludeSet.has(n.id));
    const pool = candidates.length > 0 ? candidates : memoryStore.notes;
    const note = pool[Math.floor(Math.random() * pool.length)];
    return { note, printedCount: memoryStore.printedCount };
  }

  await seedIfEmpty();

  const [printedCount, rawNotes] = await Promise.all([
    redis.incr(PRINTED_KEY),
    redis.lrange<string>(NOTES_KEY, 0, 199),
  ]);

  const parsed: StrangerNote[] = [];
  for (const raw of rawNotes) {
    try {
      const item =
        typeof raw === "string"
          ? (JSON.parse(raw) as StrangerNote)
          : (raw as unknown as StrangerNote);
      if (item && item.id && item.text) {
        parsed.push(item);
      }
    } catch {
      // Skip malformed entry
    }
  }

  const fallbackPool = parsed.length > 0 ? parsed : SEED_NOTES;
  const candidates = fallbackPool.filter((n) => !excludeSet.has(n.id));
  const pool = candidates.length > 0 ? candidates : fallbackPool;
  const note = pool[Math.floor(Math.random() * pool.length)];

  return { note, printedCount };
}

export async function checkRateLimit(ip: string): Promise<boolean> {
  const redis = getRedis();
  const key = `ratelimit:drop:${ip}`;

  if (!redis) {
    const now = Date.now();
    const existing = memoryStore.rateLimits.get(key);
    if (!existing || existing.expiresAt < now) {
      memoryStore.rateLimits.set(key, { count: 1, expiresAt: now + 3600_000 });
      return true;
    }
    if (existing.count >= 5) {
      return false;
    }
    existing.count += 1;
    return true;
  }

  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 3600);
  }
  return count <= 5;
}

export async function isWritesEnabled(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return memoryStore.writesEnabled;
  const val = await redis.get<string>(WRITES_KEY);
  return val !== "false";
}

export async function saveNewNote(
  text: string,
  tag: string
): Promise<{ slipNumber: string }> {
  const redis = getRedis();

  if (!redis) {
    const id = String(memoryStore.nextId++);
    const note: StrangerNote = {
      id,
      text,
      tag,
      createdAt: Date.now(),
    };
    memoryStore.notes.unshift(note);
    if (memoryStore.notes.length > MAX_NOTES) {
      memoryStore.notes.length = MAX_NOTES;
    }
    return { slipNumber: id };
  }

  await seedIfEmpty();
  const seq = await redis.incr("stats:slip_seq");
  const slipNumber = String(4800 + seq);
  const note: StrangerNote = {
    id: slipNumber,
    text,
    tag,
    createdAt: Date.now(),
  };

  await redis.lpush(NOTES_KEY, JSON.stringify(note));
  await redis.ltrim(NOTES_KEY, 0, MAX_NOTES - 1);

  return { slipNumber };
}
