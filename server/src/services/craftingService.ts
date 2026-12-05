import type { DatabaseSync } from "node:sqlite";
import { getRangedProfile } from "./rangedService.js";
import { getCompactSourceHint } from "./farmingAdvisor.js";
import { resolveMonsterAura } from "./monsterAura.js";

interface CharmNodeRow {
  id: number;
  slug: string;
  name: string;
  previous_id: number | null;
  rarity: number | null;
  level_index: number;
}

interface RecipeItemRow {
  item_id: number;
  item_slug: string;
  item_name: string;
  rarity: number | null;
  recipe_type: string;
  quantity: number;
}

interface SkillEntry {
  skill_id: number;
  skill_slug: string;
  skill_name: string;
  level: number;
}

export interface BomItem {
  item_id: number;
  item_slug: string;
  item_name: string;
  rarity: number | null;
  total_quantity: number;
  needed_at_levels?: number[];
  needed_at_steps?: string[];
  source_hint: string;
}

export function getCharmTree(
  gameDb: DatabaseSync,
  idOrSlug: string,
  fromLevelInput?: number,
  toLevelInput?: number
) {
  const isNum = /^\d+$/.test(idOrSlug);
  const startCharm = (
    isNum
      ? gameDb.prepare("SELECT id, slug, name, previous_id FROM charms WHERE id = ?").get(Number(idOrSlug))
      : gameDb
          .prepare("SELECT id, slug, name, previous_id FROM charms WHERE slug = ? OR LOWER(name) = LOWER(?)")
          .get(idOrSlug, idOrSlug)
  ) as { id: number; slug: string; name: string; previous_id: number | null } | undefined;

  if (!startCharm) return null;

  // Walk backward to the Lv 1 root charm so querying any tier returns the full upgrade chain.
  const rootRow = gameDb
    .prepare(
      `WITH RECURSIVE ancestors(id, previous_id) AS (
         SELECT id, previous_id FROM charms WHERE id = ?
         UNION ALL
         SELECT c.id, c.previous_id FROM charms c JOIN ancestors a ON c.id = a.previous_id
       )
       SELECT id FROM ancestors WHERE previous_id IS NULL LIMIT 1`
    )
    .get(startCharm.id) as { id: number } | undefined;

  const rootId = rootRow?.id ?? startCharm.id;

  const chainRows = gameDb
    .prepare(
      `WITH RECURSIVE chain(id, slug, name, previous_id, rarity, level_index) AS (
         SELECT id, slug, name, previous_id, rarity, 1 FROM charms WHERE id = ?
         UNION ALL
         SELECT c.id, c.slug, c.name, c.previous_id, c.rarity, chain.level_index + 1
         FROM charms c JOIN chain ON c.previous_id = chain.id
       )
       SELECT id, slug, name, previous_id, rarity, level_index FROM chain ORDER BY level_index ASC`
    )
    .all(rootId) as unknown as CharmNodeRow[];

  const maxLevel = chainRows.length;
  const fromLevel = Math.max(0, Math.min(fromLevelInput ?? 0, maxLevel - 1));
  const toLevel = Math.max(fromLevel + 1, Math.min(toLevelInput ?? maxLevel, maxLevel));

  const skillStmt = gameDb.prepare(
    `SELECT s.id AS skill_id, s.slug AS skill_slug, s.name AS skill_name, cs.level
     FROM charm_skills cs JOIN skills s ON s.id = cs.skill_id
     WHERE cs.charm_id = ? ORDER BY cs.level DESC`
  );

  const recipeStmt = gameDb.prepare(
    `SELECT i.id AS item_id, i.slug AS item_slug, i.name AS item_name, i.rarity, cr.recipe_type, cr.quantity
     FROM charm_recipes cr JOIN items i ON i.id = cr.item_id
     WHERE cr.charm_id = ? ORDER BY cr.id ASC`
  );

  const bomMap = new Map<number, BomItem>();

  const levels = chainRows.map((node) => {
    const skills = skillStmt.all(node.id) as unknown as SkillEntry[];
    const materials = recipeStmt.all(node.id) as unknown as RecipeItemRow[];
    const inSelectedRange = node.level_index > fromLevel && node.level_index <= toLevel;

    const enrichedMaterials = materials.map((m) => {
      const hint = getCompactSourceHint(gameDb, m.item_id);
      if (inSelectedRange) {
        const existing = bomMap.get(m.item_id);
        if (existing) {
          existing.total_quantity += m.quantity;
          if (existing.needed_at_levels && !existing.needed_at_levels.includes(node.level_index)) {
            existing.needed_at_levels.push(node.level_index);
          }
        } else {
          bomMap.set(m.item_id, {
            item_id: m.item_id,
            item_slug: m.item_slug,
            item_name: m.item_name,
            rarity: m.rarity,
            total_quantity: m.quantity,
            needed_at_levels: [node.level_index],
            source_hint: hint,
          });
        }
      }
      return { ...m, source_hint: hint };
    });

    return {
      ...node,
      in_selected_range: inSelectedRange,
      skills,
      materials: enrichedMaterials,
    };
  });

  const bom = Array.from(bomMap.values()).sort(
    (a, b) => (b.rarity ?? 0) - (a.rarity ?? 0) || a.item_name.localeCompare(b.item_name)
  );

  return {
    root_id: rootId,
    root_slug: chainRows[0]?.slug ?? startCharm.slug,
    requested_slug: startCharm.slug,
    family_name: chainRows[0]?.name.replace(/\s+I$/, "") ?? startCharm.name,
    max_level: maxLevel,
    selected_range: { from_level: fromLevel, to_level: toLevel },
    levels,
    bill_of_materials: bom,
  };
}

interface WeaponRow {
  id: number;
  slug: string;
  name: string;
  weapon_type: string;
  previous_id: number | null;
  category: string;
  rarity: number | null;
  attack: number | null;
  affinity: number | null;
  defense: number | null;
  element_hidden: number;
  element1: string;
  element1_attack: number | null;
  element2: string;
  element2_attack: number | null;
  elderseal: string;
  slot_1: number;
  slot_2: number;
  slot_3: number;
  kinsect_bonus: string;
  phial: string;
  phial_power: number | null;
  shelling: string;
  shelling_level: number | null;
  skill_name: string;
}

export function getWeaponTree(gameDb: DatabaseSync, idOrSlug: string, fromStepInput?: number) {
  const isNum = /^\d+$/.test(idOrSlug);
  const target = (
    isNum
      ? gameDb.prepare("SELECT * FROM weapons WHERE id = ?").get(Number(idOrSlug))
      : gameDb.prepare("SELECT * FROM weapons WHERE slug = ?").get(idOrSlug)
  ) as unknown as WeaponRow | undefined;

  if (!target) return null;

  const lineage = gameDb
    .prepare(
      `WITH RECURSIVE ancestors(id, slug, name, previous_id, rarity, attack, affinity, element1, element1_attack, depth) AS (
         SELECT id, slug, name, previous_id, rarity, attack, affinity, element1, element1_attack, 0
         FROM weapons WHERE id = ?
         UNION ALL
         SELECT w.id, w.slug, w.name, w.previous_id, w.rarity, w.attack, w.affinity, w.element1, w.element1_attack, a.depth + 1
         FROM weapons w JOIN ancestors a ON w.id = a.previous_id
       )
       SELECT * FROM ancestors ORDER BY depth DESC`
    )
    .all(target.id) as unknown as Array<{
      id: number;
      slug: string;
      name: string;
      previous_id: number | null;
      rarity: number | null;
      attack: number | null;
      affinity: number | null;
      element1: string;
      element1_attack: number | null;
      depth: number;
    }>;

  const recipeStmt = gameDb.prepare(
    `SELECT i.id AS item_id, i.slug AS item_slug, i.name AS item_name, i.rarity, wr.recipe_type, wr.quantity
     FROM weapon_recipes wr JOIN items i ON i.id = wr.item_id
     WHERE wr.weapon_id = ? ORDER BY wr.recipe_type ASC, wr.id ASC`
  );

  // Default to the closest directly craftable node (recipe_type = 'Create') so players do not over-farm skipped tiers.
  let defaultStartIdx = 0;
  const rawSteps = lineage.map((node, idx) => {
    const allRecipes = recipeStmt.all(node.id) as unknown as RecipeItemRow[];
    const createMats = allRecipes.filter((r) => r.recipe_type === "Create");
    const upgradeMats = allRecipes.filter((r) => r.recipe_type === "Upgrade");
    if (createMats.length > 0) {
      defaultStartIdx = idx;
    }
    return { node, createMats, upgradeMats };
  });

  const maxStep = rawSteps.length;
  const fromStep =
    fromStepInput !== undefined
      ? Math.max(0, Math.min(fromStepInput, maxStep - 1))
      : defaultStartIdx;

  const bomMap = new Map<number, BomItem>();

  const steps = rawSteps.map(({ node, createMats, upgradeMats }, idx) => {
    const stepNumber = idx + 1;
    const isStartStep = idx === fromStep;
    const isAfterStart = idx > fromStep;
    const activeMats =
      isStartStep && createMats.length > 0
        ? createMats
        : isAfterStart || (isStartStep && fromStep === 0)
          ? upgradeMats.length > 0
            ? upgradeMats
            : createMats
          : [];

    const included = idx >= fromStep && activeMats.length > 0;
    const enrichedCreate = createMats.map((m) => ({ ...m, source_hint: getCompactSourceHint(gameDb, m.item_id) }));
    const enrichedUpgrade = upgradeMats.map((m) => ({ ...m, source_hint: getCompactSourceHint(gameDb, m.item_id) }));

    if (included) {
      for (const m of activeMats) {
        const hint = getCompactSourceHint(gameDb, m.item_id);
        const existing = bomMap.get(m.item_id);
        if (existing) {
          existing.total_quantity += m.quantity;
          existing.needed_at_steps?.push(node.name);
        } else {
          bomMap.set(m.item_id, {
            item_id: m.item_id,
            item_slug: m.item_slug,
            item_name: m.item_name,
            rarity: m.rarity,
            total_quantity: m.quantity,
            needed_at_steps: [node.name],
            source_hint: hint,
          });
        }
      }
    }

    return {
      step_number: stepNumber,
      ...node,
      included_in_bom: included,
      can_direct_craft: createMats.length > 0,
      create_materials: enrichedCreate,
      upgrade_materials: enrichedUpgrade,
    };
  });

  const nextUpgrades = gameDb
    .prepare("SELECT id, slug, name, rarity, attack, element1, element1_attack FROM weapons WHERE previous_id = ? ORDER BY name ASC")
    .all(target.id);

  const sharpness = gameDb
    .prepare("SELECT maxed, red, orange, yellow, green, blue, white, purple FROM weapon_sharpness WHERE weapon_id = ? ORDER BY maxed ASC")
    .all(target.id);

  const bom = Array.from(bomMap.values()).sort(
    (a, b) => (b.rarity ?? 0) - (a.rarity ?? 0) || a.item_name.localeCompare(b.item_name)
  );

  return {
    weapon: target,
    sharpness,
    ranged: getRangedProfile(gameDb, target.id),
    selected_from_step: fromStep,
    steps,
    next_upgrades: nextUpgrades,
    bill_of_materials: bom,
  };
}

export function getArmorDetail(gameDb: DatabaseSync, idOrSlug: string) {
  const isNum = /^\d+$/.test(idOrSlug);
  const armor = (
    isNum
      ? gameDb.prepare("SELECT * FROM armors WHERE id = ?").get(Number(idOrSlug))
      : gameDb.prepare("SELECT * FROM armors WHERE slug = ? OR LOWER(name) = LOWER(?)").get(idOrSlug, idOrSlug)
  ) as Record<string, unknown> | undefined;

  if (!armor) return null;

  const skills = gameDb
    .prepare(
      `SELECT s.id AS skill_id, s.slug AS skill_slug, s.name AS skill_name, a.level
       FROM armor_skills a JOIN skills s ON s.id = a.skill_id
       WHERE a.armor_id = ? ORDER BY a.level DESC`
    )
    .all(armor.id as number);

  const rawMaterials = gameDb
    .prepare(
      `SELECT i.id AS item_id, i.slug AS item_slug, i.name AS item_name, i.rarity, ar.quantity
       FROM armor_recipes ar JOIN items i ON i.id = ar.item_id
       WHERE ar.armor_id = ? ORDER BY ar.id ASC`
    )
    .all(armor.id as number) as unknown as Array<{
      item_id: number;
      item_slug: string;
      item_name: string;
      rarity: number | null;
      quantity: number;
    }>;

  const materials = rawMaterials.map((m) => ({
    ...m,
    source_hint: getCompactSourceHint(gameDb, m.item_id),
  }));

  const setPieces = armor.armorset_name
    ? gameDb
        .prepare("SELECT id, slug, name, armor_type, rarity, slot_1, slot_2, slot_3 FROM armors WHERE armorset_name = ? ORDER BY id ASC")
        .all(armor.armorset_name as string)
    : [];

  return {
    armor,
    skills,
    materials,
    set_pieces: setPieces,
  };
}

export function browseCharms(gameDb: DatabaseSync, q = "", limit = 60) {
  const pattern = `%${q.trim().toLowerCase()}%`;
  return gameDb
    .prepare(
      `SELECT c.id, c.slug, c.name, c.rarity,
              GROUP_CONCAT(s.name || ' Lv ' || cs.level, ', ') AS skills_summary,
              (WITH RECURSIVE ch(id) AS (
                 SELECT c.id UNION ALL SELECT c2.id FROM charms c2 JOIN ch ON c2.previous_id = ch.id
               ) SELECT COUNT(*) FROM ch) AS max_levels
       FROM charms c
       LEFT JOIN charm_skills cs ON cs.charm_id = c.id
       LEFT JOIN skills s ON s.id = cs.skill_id
       WHERE c.previous_id IS NULL
         AND (LOWER(c.name) LIKE ? OR LOWER(COALESCE(s.name, '')) LIKE ?)
       GROUP BY c.id
       ORDER BY c.name ASC
       LIMIT ?`
    )
    .all(pattern, pattern, limit);
}

export function browseWeapons(gameDb: DatabaseSync, weaponType = "", q = "", rank = "", limit = 60) {
  const pattern = `%${q.trim().toLowerCase()}%`;
  const conditions = ["LOWER(name) LIKE ?"];
  const params: (string | number)[] = [pattern];

  if (weaponType) {
    conditions.push("weapon_type = ?");
    params.push(weaponType);
  }
  if (rank === "MR") {
    conditions.push("rarity >= 9");
  } else if (rank === "HR") {
    conditions.push("rarity BETWEEN 5 AND 8");
  } else if (rank === "LR") {
    conditions.push("rarity <= 4");
  }

  params.push(limit);
  return gameDb
    .prepare(
      `SELECT id, slug, name, weapon_type, rarity, attack, affinity, element1, element1_attack, shelling, shelling_level, phial
       FROM weapons
       WHERE ${conditions.join(" AND ")}
       ORDER BY rarity DESC, attack DESC, name ASC
       LIMIT ?`
    )
    .all(...params);
}

export function browseArmors(gameDb: DatabaseSync, rank = "", armorType = "", q = "", limit = 60) {
  const pattern = `%${q.trim().toLowerCase()}%`;
  const conditions = ["(LOWER(a.name) LIKE ? OR LOWER(COALESCE(a.armorset_name, '')) LIKE ?)"];
  const params: (string | number)[] = [pattern, pattern];

  if (rank) {
    conditions.push("a.rank = ?");
    params.push(rank);
  }
  if (armorType) {
    conditions.push("a.armor_type = ?");
    params.push(armorType);
  }

  params.push(limit);
  return gameDb
    .prepare(
      `SELECT a.id, a.slug, a.name, a.armorset_name, a.rank, a.rarity, a.armor_type,
              a.slot_1, a.slot_2, a.slot_3, a.defense_base,
              GROUP_CONCAT(s.name || ' ' || ask.level, ', ') AS skills_summary
       FROM armors a
       LEFT JOIN armor_skills ask ON ask.armor_id = a.id
       LEFT JOIN skills s ON s.id = ask.skill_id
       WHERE ${conditions.join(" AND ")}
       GROUP BY a.id
       ORDER BY a.rarity DESC, a.defense_base DESC, a.name ASC
       LIMIT ?`
    )
    .all(...params);
}

export function browseMonsters(gameDb: DatabaseSync, size = "large", q = "") {
  const pattern = `%${q.trim().toLowerCase()}%`;
  const conditions = ["(LOWER(m.name) LIKE ? OR LOWER(COALESCE(m.ecology, '')) LIKE ?)"];
  const params: string[] = [pattern, pattern];

  if (size && size !== "all") {
    conditions.push("m.size = ?");
    params.push(size);
  }

  const rows = gameDb
    .prepare(
      `SELECT m.id, m.slug, m.name, m.ecology, m.size, m.pitfall_trap, m.shock_trap,
              mw.fire, mw.water, mw.thunder, mw.ice, mw.dragon,
              ma.fireblight, ma.waterblight, ma.thunderblight, ma.iceblight, ma.dragonblight, ma.blastblight, ma.poison, ma.effluvia
       FROM monsters m
       LEFT JOIN monster_weaknesses mw ON mw.monster_id = m.id AND mw.form = 'normal'
       LEFT JOIN monster_ailments ma ON ma.monster_id = m.id
       WHERE ${conditions.join(" AND ")}
       GROUP BY m.id
       ORDER BY CASE WHEN m.ecology = 'Elder Dragon' THEN 0 ELSE 1 END, m.name ASC`
    )
    .all(...params) as unknown as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    ecology: r.ecology,
    size: r.size,
    pitfall_trap: r.pitfall_trap,
    shock_trap: r.shock_trap,
    fire: r.fire,
    water: r.water,
    thunder: r.thunder,
    ice: r.ice,
    dragon: r.dragon,
    aura: resolveMonsterAura(String(r.slug), r),
  }));
}

export function browseMaterials(gameDb: DatabaseSync, q = "", rank = "", limit = 60) {
  const pattern = `%${q.trim().toLowerCase()}%`;
  const conditions = ["category = 'material'", "LOWER(name) LIKE ?"];
  const params: (string | number)[] = [pattern];

  if (rank === "MR") {
    conditions.push("rarity >= 9");
  } else if (rank === "HR") {
    conditions.push("rarity BETWEEN 5 AND 8");
  } else if (rank === "LR") {
    conditions.push("rarity <= 4");
  }

  params.push(limit);
  return gameDb
    .prepare(
      `SELECT id, slug, name, rarity, description
       FROM items
       WHERE ${conditions.join(" AND ")}
       ORDER BY rarity DESC, name ASC
       LIMIT ?`
    )
    .all(...params);
}
