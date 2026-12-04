import type { DatabaseSync } from "node:sqlite";

export interface SearchHit {
  entity_type: string;
  entity_id: number | string;
  slug: string;
  rank_tag: string;
  title: string;
  subtitle: string;
}

export interface SearchResult {
  query: string;
  took_ms: number;
  results: SearchHit[];
}

const GAME_TYPES = new Set(["item", "monster", "charm", "weapon", "armor", "skill", "quest", "tool"]);
// Fase 2 guide entities live in guides.db (guide_search) so game.db never needs a rebuild for new content.
const GUIDE_TYPES = new Set(["unlock", "gl_region", "canteen_skill", "canteen_ingredient", "build", "playbook", "decoration"]);

// Filter chips in the UI can ask for a family of types at once.
const TYPE_GROUPS: Record<string, string[]> = {
  guide: ["unlock", "gl_region", "canteen_skill", "canteen_ingredient", "tool", "build", "playbook", "decoration"],
};

function buildFtsQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9'\s+-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t.replaceAll('"', "")}"*`).join(" ");
}

type ScoredHit = SearchHit & { score: number };

function queryTable(
  db: DatabaseSync,
  table: "search_index" | "guides.guide_search",
  ftsQuery: string,
  types: string[] | null,
  limit: number
): ScoredHit[] {
  const ftsName = table === "search_index" ? "search_index" : "guide_search";
  const typeClause = types && types.length > 0 ? `AND entity_type IN (${types.map(() => "?").join(", ")})` : "";
  return db
    .prepare(
      `SELECT entity_type, entity_id, slug, rank_tag, title, subtitle, bm25(${ftsName}, 10.0, 2.0, 4.0) AS score
       FROM ${table}
       WHERE ${ftsName} MATCH ? ${typeClause}
       ORDER BY score
       LIMIT ?`
    )
    .all(ftsQuery, ...(types ?? []), limit) as unknown as ScoredHit[];
}

function likeTable(
  db: DatabaseSync,
  table: "search_index" | "guides.guide_search",
  pattern: string,
  types: string[] | null,
  limit: number
): ScoredHit[] {
  const typeClause = types && types.length > 0 ? `AND entity_type IN (${types.map(() => "?").join(", ")})` : "";
  return db
    .prepare(
      `SELECT entity_type, entity_id, slug, rank_tag, title, subtitle, 0 AS score
       FROM ${table}
       WHERE (LOWER(title) LIKE ? OR LOWER(aliases) LIKE ?) ${typeClause}
       LIMIT ?`
    )
    .all(pattern, pattern, ...(types ?? []), limit) as unknown as ScoredHit[];
}

export function searchEntities(gameDb: DatabaseSync, rawQuery: string, entityType?: string, limit = 20): SearchResult {
  const start = performance.now();
  const clampedLimit = Math.max(1, Math.min(limit, 50));
  const ftsQuery = buildFtsQuery(rawQuery);

  if (!ftsQuery) {
    return { query: rawQuery, took_ms: 0, results: [] };
  }

  let requested: string[] | null = null;
  if (entityType) {
    if (TYPE_GROUPS[entityType]) requested = TYPE_GROUPS[entityType];
    else if (GAME_TYPES.has(entityType) || GUIDE_TYPES.has(entityType)) requested = [entityType];
  }
  const gameTypes = requested ? requested.filter((t) => GAME_TYPES.has(t)) : null;
  const guideTypes = requested ? requested.filter((t) => GUIDE_TYPES.has(t)) : null;
  const searchGame = !requested || (gameTypes?.length ?? 0) > 0;
  const searchGuides = !requested || (guideTypes?.length ?? 0) > 0;

  // Both FTS tables use the same tokenizer and column weights, so bm25 scores merge into one ranking.
  let rows: ScoredHit[] = [
    ...(searchGame ? queryTable(gameDb, "search_index", ftsQuery, gameTypes, clampedLimit) : []),
    ...(searchGuides ? queryTable(gameDb, "guides.guide_search", ftsQuery, guideTypes, clampedLimit) : []),
  ];

  // Fallback for mid-word substrings (e.g., "icehide" or "mantle") when FTS prefix matching misses.
  if (rows.length === 0) {
    const likePattern = `%${rawQuery.trim().toLowerCase()}%`;
    rows = [
      ...(searchGame ? likeTable(gameDb, "search_index", likePattern, gameTypes, clampedLimit) : []),
      ...(searchGuides ? likeTable(gameDb, "guides.guide_search", likePattern, guideTypes, clampedLimit) : []),
    ];
  }

  const results = rows
    .sort((a, b) => a.score - b.score)
    .slice(0, clampedLimit)
    .map(({ score: _score, ...hit }) => hit);

  const tookMs = Math.round((performance.now() - start) * 100) / 100;
  return { query: rawQuery, took_ms: tookMs, results };
}
