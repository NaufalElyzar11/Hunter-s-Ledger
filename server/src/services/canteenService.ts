import type { DatabaseSync } from "node:sqlite";
import { getQuestMetaMap } from "./questMeta.js";

const MEAL_SLOTS = 6;
const TYPE_PRIORITY: Record<string, number> = { Meat: 0, Fish: 1, Veggie: 2, Drink: 3 };

interface GroupRow {
  key: string;
  label: string;
  drink_only: number;
  sort_order: number;
}

interface SkillRow {
  name: string;
  group_key: string;
  tier: number;
  effect: string;
}

interface IngredientRow {
  id: string;
  name: string;
  food_type: string;
  group_key: string;
  unlock_kind: string;
  unlock_label: string;
  quest_id: number | null;
  account_item_id: number | null;
  locale: string;
  node: string;
  special_condition: number;
  sort_order: number;
}

export interface IngredientView {
  id: string;
  name: string;
  food_type: string;
  group_key: string;
  unlocked: boolean;
  unlock: {
    kind: string;
    label: string;
    quest: { id: number; name: string; category: string; rank: string; stars: number | null } | null;
    account_item: { id: number; slug: string; name: string } | null;
    locale: string;
    node: string;
    special_condition: boolean;
  };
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

function unlockedSet(userDb: DatabaseSync): Set<string> {
  const rows = userDb
    .prepare("SELECT ingredient_id FROM canteen_progress WHERE unlocked = 1")
    .all() as unknown as Array<{ ingredient_id: string }>;
  return new Set(rows.map((r) => r.ingredient_id));
}

function loadIngredients(gameDb: DatabaseSync, userDb: DatabaseSync): IngredientView[] {
  const rows = gameDb
    .prepare("SELECT * FROM guides.canteen_ingredients ORDER BY sort_order")
    .all() as unknown as IngredientRow[];
  const unlocked = unlockedSet(userDb);
  const quests = getQuestMetaMap(
    gameDb,
    rows.map((r) => r.quest_id).filter((id): id is number => id !== null)
  );
  const itemStmt = gameDb.prepare("SELECT id, slug, name FROM items WHERE id = ?");

  return rows.map((r) => {
    const q = r.quest_id !== null ? quests.get(r.quest_id) : undefined;
    const acc =
      r.account_item_id !== null
        ? ((itemStmt.get(r.account_item_id) as unknown as { id: number; slug: string; name: string } | undefined) ?? null)
        : null;
    return {
      id: r.id,
      name: r.name,
      food_type: r.food_type,
      group_key: r.group_key,
      unlocked: unlocked.has(r.id),
      unlock: {
        kind: r.unlock_kind,
        label: r.unlock_label,
        quest: q ? { id: q.id, name: q.name, category: q.category, rank: q.rank, stars: q.stars } : null,
        account_item: acc,
        locale: r.locale,
        node: r.node,
        special_condition: r.special_condition === 1,
      },
    };
  });
}

function loadGroups(gameDb: DatabaseSync) {
  const groups = gameDb
    .prepare("SELECT * FROM guides.canteen_groups ORDER BY sort_order")
    .all() as unknown as GroupRow[];
  const skills = gameDb
    .prepare("SELECT * FROM guides.canteen_skills ORDER BY group_key, tier")
    .all() as unknown as SkillRow[];
  return { groups, skills };
}

export function getCanteenOverview(gameDb: DatabaseSync, userDb: DatabaseSync) {
  const ingredients = loadIngredients(gameDb, userDb);
  const { groups, skills } = loadGroups(gameDb);

  return {
    meal_rules: readMeta<string[]>(gameDb, "canteen_meal_rules", []),
    meal_slots: MEAL_SLOTS,
    summary: {
      total: ingredients.length,
      unlocked: ingredients.filter((i) => i.unlocked).length,
    },
    groups: groups.map((g) => {
      const inGroup = ingredients.filter((i) => i.group_key === g.key);
      return {
        key: g.key,
        label: g.label,
        drink_only: g.drink_only === 1,
        ingredient_total: inGroup.length,
        unlocked_count: inGroup.filter((i) => i.unlocked).length,
        skills: skills
          .filter((s) => s.group_key === g.key)
          .map((s) => ({ name: s.name, tier: s.tier, effect: s.effect })),
      };
    }),
    ingredients,
  };
}

export function setIngredientsUnlocked(gameDb: DatabaseSync, userDb: DatabaseSync, ids: string[], unlocked: boolean) {
  const known = new Set(
    (gameDb.prepare("SELECT id FROM guides.canteen_ingredients").all() as unknown as Array<{ id: string }>).map((r) => r.id)
  );
  const valid = ids.filter((id) => known.has(id));
  const upsert = userDb.prepare(
    `INSERT INTO canteen_progress (ingredient_id, unlocked, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(ingredient_id) DO UPDATE SET unlocked = excluded.unlocked, updated_at = datetime('now')`
  );
  userDb.exec("BEGIN");
  try {
    for (const id of valid) upsert.run(id, unlocked ? 1 : 0);
    userDb.exec("COMMIT");
  } catch (err) {
    userDb.exec("ROLLBACK");
    throw err;
  }
  return { updated: valid, unknown: ids.filter((id) => !known.has(id)) };
}

function statTier(count: number): "S" | "M" | "L" | null {
  if (count >= 6) return "L";
  if (count >= 4) return "M";
  if (count >= 2) return "S";
  return null;
}

/**
 * Suggests a 6-slot custom meal that triggers the requested Felyne skills using only ingredients
 * the hunter has marked as unlocked. Meat is preferred first because it also raises Attack.
 */
export function planPlatter(gameDb: DatabaseSync, userDb: DatabaseSync, skillNames: string[]) {
  const { groups, skills } = loadGroups(gameDb);
  const ingredients = loadIngredients(gameDb, userDb);
  const warnings: string[] = [];

  const requested: SkillRow[] = [];
  for (const name of skillNames) {
    const skill = skills.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
    if (!skill) {
      warnings.push(`Skill "${name}" tidak dikenal.`);
      continue;
    }
    const sameGroup = requested.findIndex((r) => r.group_key === skill.group_key);
    if (sameGroup >= 0) {
      const keep = requested[sameGroup].tier >= skill.tier ? requested[sameGroup] : skill;
      const drop = keep === skill ? requested[sameGroup] : skill;
      warnings.push(
        `${drop.name} dan ${keep.name} berasal dari kelompok ${skill.group_key} yang sama; hanya ${keep.name} (x${keep.tier}) yang dipakai.`
      );
      requested[sameGroup] = keep;
      continue;
    }
    requested.push(skill);
  }

  const totalRequired = requested.reduce((acc, s) => acc + s.tier, 0);
  const fits = totalRequired <= MEAL_SLOTS;
  if (!fits) {
    warnings.push(`Kombinasi ini butuh ${totalRequired} bahan, melebihi ${MEAL_SLOTS} slot meal. Kurangi salah satu skill.`);
  }

  const picks = requested.map((skill) => {
    const group = groups.find((g) => g.key === skill.group_key);
    const candidates = ingredients
      .filter((i) => i.group_key === skill.group_key)
      .sort((a, b) => (TYPE_PRIORITY[a.food_type] ?? 9) - (TYPE_PRIORITY[b.food_type] ?? 9));
    const available = candidates.filter((i) => i.unlocked);
    const chosen = available.slice(0, skill.tier);
    const lockedOptions = candidates.filter((i) => !i.unlocked).slice(0, Math.max(0, skill.tier - chosen.length));
    return {
      skill: { name: skill.name, group_key: skill.group_key, tier: skill.tier, effect: skill.effect },
      group_label: group?.label ?? skill.group_key,
      drink_only: group?.drink_only === 1,
      ingredients: chosen.map((i) => ({ id: i.id, name: i.name, food_type: i.food_type })),
      missing_count: Math.max(0, skill.tier - chosen.length),
      unlock_next: lockedOptions.map((i) => ({ id: i.id, name: i.name, food_type: i.food_type, unlock: i.unlock })),
      ready: chosen.length >= skill.tier,
    };
  });

  const typeCount = { Meat: 0, Fish: 0, Veggie: 0, Drink: 0 } as Record<string, number>;
  for (const p of picks) for (const i of p.ingredients) typeCount[i.food_type] = (typeCount[i.food_type] ?? 0) + 1;

  return {
    meal_slots: MEAL_SLOTS,
    requested: requested.map((s) => ({ name: s.name, group_key: s.group_key, tier: s.tier })),
    total_required: totalRequired,
    fits,
    ready: fits && picks.length > 0 && picks.every((p) => p.ready),
    free_slots: Math.max(0, MEAL_SLOTS - totalRequired),
    picks,
    stat_bonus: {
      attack: statTier(typeCount.Meat),
      defense: statTier(typeCount.Fish),
      elemental_res: statTier(typeCount.Veggie),
      counts: typeCount,
    },
    warnings,
  };
}
