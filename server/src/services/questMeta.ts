import type { DatabaseSync } from "node:sqlite";

export interface QuestMeta {
  id: number;
  slug: string;
  name: string;
  category: string;
  rank: string;
  stars: number | null;
  location: string;
  objective_monsters: Array<{ name: string; slug: string }>;
}

interface QuestRow {
  id: number;
  slug: string;
  name: string;
  category: string;
  rank: string;
  stars: number | null;
  location: string | null;
}

/** Reads quest facts (rank, stars, locale, target monsters) straight from game.db. */
export function getQuestMetaMap(gameDb: DatabaseSync, questIds: number[]): Map<number, QuestMeta> {
  const result = new Map<number, QuestMeta>();
  const unique = Array.from(new Set(questIds.filter((id) => Number.isInteger(id))));
  if (unique.length === 0) return result;

  const placeholders = unique.map(() => "?").join(", ");
  const rows = gameDb
    .prepare(
      `SELECT q.id, q.slug, q.name, q.category, q.rank, q.stars, l.name AS location
       FROM quests q LEFT JOIN locations l ON l.id = q.location_id
       WHERE q.id IN (${placeholders})`
    )
    .all(...unique) as unknown as QuestRow[];

  const monsterRows = gameDb
    .prepare(
      `SELECT qm.quest_id, m.name, m.slug
       FROM quest_monsters qm JOIN monsters m ON m.id = qm.monster_id
       WHERE qm.quest_id IN (${placeholders}) AND qm.is_objective = 1
       ORDER BY qm.id ASC`
    )
    .all(...unique) as unknown as Array<{ quest_id: number; name: string; slug: string }>;

  for (const row of rows) {
    result.set(row.id, {
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      rank: row.rank,
      stars: row.stars,
      location: row.location ?? "",
      objective_monsters: [],
    });
  }
  for (const m of monsterRows) {
    const meta = result.get(m.quest_id);
    if (meta && !meta.objective_monsters.some((x) => x.slug === m.slug)) {
      meta.objective_monsters.push({ name: m.name, slug: m.slug });
    }
  }
  return result;
}

export function questCategoryLabel(category: string): string {
  switch (category) {
    case "assigned":
      return "Assigned";
    case "optional":
      return "Optional";
    case "special":
      return "Special Assignment";
    case "event":
      return "Event";
    case "arena":
      return "Arena";
    case "challenge":
      return "Challenge";
    default:
      return category;
  }
}
