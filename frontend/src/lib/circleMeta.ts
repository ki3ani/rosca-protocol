/**
 * Circle Metadata Helper
 * 
 * Merges metadata from:
 * 1. Seed file (public/seed/circles.json) - for seeded demo circles
 * 2. localStorage - for circles created in the UI
 * 
 * This enables rich descriptions/tags without on-chain changes.
 */

export type CircleMeta = {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
  creator?: string;
  createdAt?: string;
  stage?: string;
};

const LS_KEY = "rosca.circleMeta.v1";

function norm(addr: string): string {
  return addr.toLowerCase();
}

// ============ localStorage helpers ============

export function getLocalCircleMeta(): Record<string, CircleMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CircleMeta>) : {};
  } catch {
    return {};
  }
}

export function setLocalCircleMeta(address: string, meta: CircleMeta): void {
  if (typeof window === "undefined") return;
  const all = getLocalCircleMeta();
  all[norm(address)] = meta;
  window.localStorage.setItem(LS_KEY, JSON.stringify(all));
}

export function removeLocalCircleMeta(address: string): void {
  if (typeof window === "undefined") return;
  const all = getLocalCircleMeta();
  delete all[norm(address)];
  window.localStorage.setItem(LS_KEY, JSON.stringify(all));
}

// ============ Seed file loader ============

let seedMetaCache: Record<string, CircleMeta> | null = null;

export async function loadSeedCircleMeta(): Promise<Record<string, CircleMeta>> {
  // Return cached if available
  if (seedMetaCache !== null) return seedMetaCache;

  try {
    // File lives at frontend/public/seed/circles.json => served at /seed/circles.json
    const res = await fetch("/seed/circles.json", { cache: "no-store" });
    if (!res.ok) {
      seedMetaCache = {};
      return {};
    }
    const json = await res.json();

    // Support both formats:
    //  A) Object keyed by address: { "0x123": { title, description, ... } }
    //  B) Array: [{ address/roscaAddress, title, description, ... }]
    //  C) { circles: [...] }
    let map: Record<string, CircleMeta> = {};

    if (Array.isArray(json)) {
      // Format B: array
      for (const item of json) {
        const addr = item?.roscaAddress || item?.address;
        if (!addr) continue;
        map[norm(addr)] = extractMeta(item);
      }
    } else if (json && typeof json === "object") {
      if (Array.isArray(json.circles)) {
        // Format C: { circles: [...] }
        for (const item of json.circles) {
          const addr = item?.roscaAddress || item?.address;
          if (!addr) continue;
          map[norm(addr)] = extractMeta(item);
        }
      } else {
        // Format A: object keyed by address
        for (const [key, value] of Object.entries(json)) {
          if (typeof value === "object" && value !== null) {
            map[norm(key)] = extractMeta(value as Record<string, unknown>);
          }
        }
      }
    }

    seedMetaCache = map;
    return map;
  } catch {
    seedMetaCache = {};
    return {};
  }
}

function extractMeta(item: Record<string, unknown>): CircleMeta {
  return {
    title: typeof item.title === "string" ? item.title : typeof item.name === "string" ? item.name : undefined,
    description: typeof item.description === "string" ? item.description : undefined,
    category: typeof item.category === "string" ? item.category : undefined,
    tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === "string") : undefined,
    creator: typeof item.creator === "string" ? item.creator : undefined,
    createdAt: typeof item.createdAt === "string" ? item.createdAt : undefined,
    stage: typeof item.stage === "string" ? item.stage : undefined,
  };
}

// ============ Merge helpers ============

export function mergeCircleMeta(
  address: string,
  seed: Record<string, CircleMeta>,
  local: Record<string, CircleMeta>
): CircleMeta | undefined {
  const a = norm(address);
  const fromSeed = seed[a] || {};
  const fromLocal = local[a] || {};
  // Local overrides seed
  const merged = { ...fromSeed, ...fromLocal };
  return Object.keys(merged).length ? merged : undefined;
}

// ============ Search helper ============

export function buildSearchText(input: {
  address?: string;
  onchainName?: string;
  meta?: CircleMeta;
}): string {
  const { onchainName, meta } = input;
  const parts = [
    onchainName,
    meta?.title,
    meta?.description,
    meta?.category,
    ...(meta?.tags || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return parts;
}

// ============ Category definitions ============

export const CATEGORIES = [
  { id: "education", label: "Education", icon: "🎓", color: "blue" },
  { id: "housing", label: "Housing", icon: "🏠", color: "emerald" },
  { id: "business", label: "Business", icon: "💼", color: "purple" },
  { id: "emergency", label: "Emergency", icon: "🚨", color: "red" },
  { id: "events", label: "Events", icon: "🎉", color: "amber" },
  { id: "community", label: "Community", icon: "🤝", color: "cyan" },
  { id: "general", label: "General", icon: "💰", color: "slate" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function getCategoryConfig(categoryId: string | undefined) {
  const cat = CATEGORIES.find((c) => c.id === categoryId?.toLowerCase());
  return cat || CATEGORIES.find((c) => c.id === "general")!;
}
