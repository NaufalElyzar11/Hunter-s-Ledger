import type { DatabaseSync } from "node:sqlite";
import { GL_REGIONS } from "../db/connection.js";
import { getCompletedStepIds } from "./unlockService.js";
import { getWishlistSummary } from "./wishlistService.js";

type Region = (typeof GL_REGIONS)[number];

// Unlock-chain steps (data/curated/unlocks/progression.json) that gate regions and the region level cap.
const REGION_UNLOCK_STEP: Record<Region, string> = {
  Forest: "glmr-paean",
  Wildspire: "glmr-paean",
  Coral: "glmr-paean",
  Rotted: "glmr-paean",
  Volcanic: "glmr-reveal",
  Tundra: "glmr-lostpath",
};
const LEVEL_CAP_STEP: Record<number, string> = {
  4: "glmr-paean",
  5: "glmr-mr49",
  6: "glmr-mr69",
  7: "glmr-mr99",
};

const TOTAL_CAP_KEY = "gl_total_cap";

interface SpawnRow {
  region: string;
  level: number;
  monster_id: number;
  monster_name: string;
  monster_slug: string;
  tempered: number;
  freq: number;
}

function readMeta<T>(gameDb: DatabaseSync, key: string, fallback: T): T {
  const row = gameDb.prepare("SELECT value_json FROM guides.guide_meta WHERE key = ?").get(key) as
    | { value_json: string }
    | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

export function isRegion(value: string): value is Region {
  return (GL_REGIONS as readonly string[]).includes(value);
}

export function getRegionLevels(userDb: DatabaseSync): Record<Region, number> {
  const rows = userDb.prepare("SELECT region, level FROM guiding_lands_levels").all() as unknown as Array<{
    region: string;
    level: number;
  }>;
  const levels = Object.fromEntries(GL_REGIONS.map((r) => [r, 1])) as Record<Region, number>;
  for (const row of rows) {
    if (isRegion(row.region)) levels[row.region] = row.level;
  }
  return levels;
}

export function getTotalCap(gameDb: DatabaseSync, userDb: DatabaseSync): { value: number; is_default: boolean; default_value: number } {
  const defaultValue = readMeta<number>(gameDb, "gl_default_total_cap", 27);
  const row = userDb.prepare("SELECT value FROM user_settings WHERE key = ?").get(TOTAL_CAP_KEY) as
    | { value: string }
    | undefined;
  const parsed = row ? Number.parseInt(row.value, 10) : Number.NaN;
  if (Number.isNaN(parsed)) return { value: defaultValue, is_default: true, default_value: defaultValue };
  return { value: parsed, is_default: parsed === defaultValue, default_value: defaultValue };
}

export function setRegionLevels(userDb: DatabaseSync, levels: Partial<Record<Region, number>>) {
  const stmt = userDb.prepare(
    `INSERT INTO guiding_lands_levels (region, level) VALUES (?, ?)
     ON CONFLICT(region) DO UPDATE SET level = excluded.level`
  );
  for (const [region, level] of Object.entries(levels)) {
    if (isRegion(region) && typeof level === "number") stmt.run(region, Math.max(1, Math.min(7, Math.round(level))));
  }
  return getRegionLevels(userDb);
}

export function setTotalCap(userDb: DatabaseSync, cap: number) {
  userDb
    .prepare(
      `INSERT INTO user_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
    .run(TOTAL_CAP_KEY, String(cap));
}

function maxRegionLevel(completed: Set<string>): { value: number; source_step: string | null } {
  let value = 4;
  let source: string | null = completed.has(LEVEL_CAP_STEP[4]) ? LEVEL_CAP_STEP[4] : null;
  for (const lvl of [5, 6, 7]) {
    if (completed.has(LEVEL_CAP_STEP[lvl])) {
      value = lvl;
      source = LEVEL_CAP_STEP[lvl];
    }
  }
  return { value, source_step: source };
}

function loadSpawns(gameDb: DatabaseSync): SpawnRow[] {
  return gameDb
    .prepare(
      `SELECT s.region, s.level, s.monster_id, s.monster_name, m.slug AS monster_slug, s.tempered, s.freq
       FROM guides.gl_spawn_table s JOIN monsters m ON m.id = s.monster_id
       ORDER BY s.region, s.level, s.freq DESC, s.tempered DESC, s.monster_name`
    )
    .all() as unknown as SpawnRow[];
}

export function getGuidingLandsOverview(gameDb: DatabaseSync, userDb: DatabaseSync) {
  const completed = getCompletedStepIds(userDb);
  const levels = getRegionLevels(userDb);
  const cap = getTotalCap(gameDb, userDb);
  const maxLevel = maxRegionLevel(completed);

  const regionRows = gameDb
    .prepare("SELECT region, label, unlock_quest_id, unlock_quest_name, unlock_note FROM guides.gl_regions ORDER BY sort_order")
    .all() as unknown as Array<{ region: Region; label: string; unlock_quest_id: number | null; unlock_quest_name: string; unlock_note: string }>;

  const spawns = loadSpawns(gameDb);
  const regionsByMonster = new Map<string, Set<string>>();
  for (const s of spawns) {
    const set = regionsByMonster.get(s.monster_name) ?? new Set<string>();
    set.add(s.region);
    regionsByMonster.set(s.monster_name, set);
  }

  const regions = regionRows.map((r) => {
    const regionSpawns = spawns.filter((s) => s.region === r.region);
    const exclusive = Array.from(
      new Map(
        regionSpawns
          .filter((s) => regionsByMonster.get(s.monster_name)?.size === 1)
          .map((s) => [s.monster_name, { name: s.monster_name, slug: s.monster_slug }])
      ).values()
    );
    const byLevel = Array.from({ length: 7 }, (_, i) => i + 1).map((lvl) => ({
      level: lvl,
      monsters: regionSpawns
        .filter((s) => s.level === lvl)
        .map((s) => ({ name: s.monster_name, slug: s.monster_slug, tempered: s.tempered === 1, freq: s.freq })),
    }));
    return {
      region: r.region,
      label: r.label,
      unlock_quest: r.unlock_quest_name,
      unlock_note: r.unlock_note,
      unlocked_in_progress: completed.has(REGION_UNLOCK_STEP[r.region]),
      current_level: levels[r.region] ?? 1,
      exclusive_monsters: exclusive,
      spawn_levels: byLevel,
    };
  });

  const levelCaps = (
    gameDb.prepare("SELECT max_level, quest_name, note FROM guides.gl_level_caps ORDER BY max_level").all() as unknown as Array<{
      max_level: number;
      quest_name: string;
      note: string;
    }>
  ).map((c) => ({ ...c, done: completed.has(LEVEL_CAP_STEP[c.max_level] ?? "") }));

  const currentTotal = Object.values(levels).reduce((a, b) => a + b, 0);

  return {
    regions,
    level_caps: levelCaps,
    max_region_level: maxLevel.value,
    max_region_level_from_progress: maxLevel.source_step !== null,
    total_cap: cap.value,
    total_cap_is_default: cap.is_default,
    default_total_cap: cap.default_value,
    total_cap_note: readMeta(gameDb, "gl_total_cap_note", ""),
    current_total: currentTotal,
    leveling_tips: readMeta<string[]>(gameDb, "gl_leveling_tips", []),
    augments: getAugmentReference(gameDb),
  };
}

interface WeaponAugmentRecipe {
  rarity: number;
  augment: string;
  level: number;
  slot_cost: number | null;
  slots_added: number | null;
  research_points: number | null;
  materials: Array<{ item_id: number; item_slug: string; item_name: string; qty: number }>;
}

export function getAugmentReference(gameDb: DatabaseSync) {
  const slots = gameDb
    .prepare("SELECT rarity, default_slots FROM guides.augment_weapon_slots ORDER BY rarity")
    .all() as unknown as Array<{ rarity: number; default_slots: number }>;
  const costs = gameDb
    .prepare("SELECT augment, level1_cost, effect FROM guides.augment_weapon_costs ORDER BY sort_order")
    .all() as unknown as Array<{ augment: string; level1_cost: number; effect: string }>;
  const armorRows = gameDb
    .prepare(
      `SELECT a.rarity, a.item_id, i.slug AS item_slug, a.item_name, a.qty, a.zenny, i.rarity AS item_rarity
       FROM guides.augment_armor_recipes a JOIN items i ON i.id = a.item_id
       ORDER BY a.rarity, a.id`
    )
    .all() as unknown as Array<{
    rarity: number;
    item_id: number;
    item_slug: string;
    item_name: string;
    qty: number;
    zenny: number;
    item_rarity: number | null;
  }>;

  const armor = new Map<number, { rarity: number; zenny: number; materials: Array<{ item_id: number; item_slug: string; item_name: string; qty: number }> }>();
  for (const row of armorRows) {
    const rec = armor.get(row.rarity) ?? { rarity: row.rarity, zenny: row.zenny, materials: [] };
    rec.materials.push({ item_id: row.item_id, item_slug: row.item_slug, item_name: row.item_name, qty: row.qty });
    armor.set(row.rarity, rec);
  }

  const recipeRows = gameDb
    .prepare(
      `SELECT r.id, r.rarity, r.augment, r.level, r.slot_cost, r.slots_added, r.research_points,
              ri.item_id, i.slug AS item_slug, ri.item_name, ri.qty
       FROM guides.augment_weapon_recipes r
       JOIN guides.augment_weapon_recipe_items ri ON ri.recipe_id = r.id
       JOIN items i ON i.id = ri.item_id
       ORDER BY r.sort_order, ri.sort_order`
    )
    .all() as unknown as Array<{
    id: number;
    rarity: number;
    augment: string;
    level: number;
    slot_cost: number | null;
    slots_added: number | null;
    research_points: number | null;
    item_id: number;
    item_slug: string;
    item_name: string;
    qty: number;
  }>;
  const recipes = new Map<number, WeaponAugmentRecipe>();
  for (const row of recipeRows) {
    const rec = recipes.get(row.id) ?? {
      rarity: row.rarity,
      augment: row.augment,
      level: row.level,
      slot_cost: row.slot_cost,
      slots_added: row.slots_added,
      research_points: row.research_points,
      materials: [],
    };
    rec.materials.push({ item_id: row.item_id, item_slug: row.item_slug, item_name: row.item_name, qty: row.qty });
    recipes.set(row.id, rec);
  }

  return {
    weapon_slots: slots,
    weapon_level1_costs: costs,
    weapon_recipes: Array.from(recipes.values()),
    weapon_conflicts: readMeta<string[]>(gameDb, "augment_weapon_conflicts", []),
    weapon_notes: readMeta<string[]>(gameDb, "augment_weapon_notes", []),
    armor_recipes: Array.from(armor.values()),
  };
}

interface SourceOption {
  region: Region;
  min_level: number;
  source: "gathering" | "monster";
  label: string;
  monster_slug?: string;
  tempered?: boolean;
  percentage?: number;
}

/**
 * Turns the active Wishlist into a region-level plan: for every missing material that can come from
 * the Guiding Lands, pick the region that needs the lowest level, then report the level each region must reach.
 */
export function getGuidingLandsPlan(gameDb: DatabaseSync, userDb: DatabaseSync) {
  const wishlist = getWishlistSummary(gameDb, userDb);
  const levels = getRegionLevels(userDb);
  const cap = getTotalCap(gameDb, userDb);
  const maxLevel = maxRegionLevel(getCompletedStepIds(userDb));

  const gatherStmt = gameDb.prepare("SELECT region, node_type, node_tier FROM guides.gl_gathering WHERE item_id = ?");
  const rewardStmt = gameDb.prepare(
    `SELECT mr.monster_id, m.name AS monster_name, m.slug AS monster_slug, mr.condition, MAX(mr.percentage) AS percentage
     FROM monster_rewards mr JOIN monsters m ON m.id = mr.monster_id
     WHERE mr.item_id = ? AND mr.condition LIKE 'Guiding Lands%'
     GROUP BY mr.monster_id, mr.condition`
  );
  const spawnStmt = gameDb.prepare(
    "SELECT region, normal_min_level, tempered_min_level FROM guides.gl_monster_spawns WHERE monster_id = ?"
  );

  const materials = wishlist.materials
    .filter((m) => m.remaining_qty > 0)
    .map((m) => {
      const options: SourceOption[] = [];
      const gather = gatherStmt.get(m.item_id) as { region: string; node_type: string; node_tier: string } | undefined;
      if (gather && isRegion(gather.region)) {
        options.push({ region: gather.region, min_level: 1, source: "gathering", label: `${gather.node_type} (${gather.node_tier})` });
      }
      const rewards = rewardStmt.all(m.item_id) as unknown as Array<{
        monster_id: number;
        monster_name: string;
        monster_slug: string;
        condition: string;
        percentage: number;
      }>;
      for (const r of rewards) {
        const tempered = r.condition.includes("Tempered");
        const spawnRows = spawnStmt.all(r.monster_id) as unknown as Array<{
          region: string;
          normal_min_level: number | null;
          tempered_min_level: number | null;
        }>;
        for (const s of spawnRows) {
          const lvl = tempered ? s.tempered_min_level : s.normal_min_level;
          if (lvl === null || !isRegion(s.region)) continue;
          options.push({
            region: s.region,
            min_level: lvl,
            source: "monster",
            label: `${tempered ? "Tempered " : ""}${r.monster_name}`,
            monster_slug: r.monster_slug,
            tempered,
            percentage: r.percentage,
          });
        }
      }
      // De-duplicate (same region + label keeps the lowest level / best rate).
      const dedup = new Map<string, SourceOption>();
      for (const o of options) {
        const key = `${o.region}|${o.label}`;
        const prev = dedup.get(key);
        if (!prev || o.min_level < prev.min_level || (o.min_level === prev.min_level && (o.percentage ?? 0) > (prev.percentage ?? 0))) {
          dedup.set(key, o);
        }
      }
      const sorted = Array.from(dedup.values()).sort(
        (a, b) => a.min_level - b.min_level || (b.percentage ?? 101) - (a.percentage ?? 101) || a.region.localeCompare(b.region)
      );
      return {
        item_id: m.item_id,
        item_slug: m.item_slug,
        item_name: m.item_name,
        remaining_qty: m.remaining_qty,
        options: sorted,
        best: sorted[0] ?? null,
      };
    })
    .filter((m) => m.options.length > 0);

  const regionNeeds = new Map<Region, { required_level: number; materials: string[] }>();
  for (const m of materials) {
    if (!m.best) continue;
    const need = regionNeeds.get(m.best.region) ?? { required_level: 1, materials: [] };
    need.required_level = Math.max(need.required_level, m.best.min_level);
    need.materials.push(m.item_name);
    regionNeeds.set(m.best.region, need);
  }

  const regions = GL_REGIONS.filter((r) => regionNeeds.has(r)).map((r) => {
    const need = regionNeeds.get(r)!;
    return {
      region: r,
      required_level: need.required_level,
      current_level: levels[r],
      meets: levels[r] >= need.required_level,
      above_progress_cap: need.required_level > maxLevel.value,
      materials: need.materials,
    };
  });

  const plannedTotal = GL_REGIONS.reduce((acc, r) => acc + (regionNeeds.get(r)?.required_level ?? 1), 0);

  return {
    materials,
    regions,
    planned_minimum_total: plannedTotal,
    total_cap: cap.value,
    fits_cap: plannedTotal <= cap.value,
    max_region_level: maxLevel.value,
  };
}
