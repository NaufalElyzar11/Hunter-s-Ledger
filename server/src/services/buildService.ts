import type { DatabaseSync } from "node:sqlite";
import { getCharmTree } from "./craftingService.js";
import { addWishlistTarget } from "./wishlistService.js";
import { getRangedProfile } from "./rangedService.js";

// Fase 3: Contextual Build Explorer (F3) and Weapon Playbook (F5).
// Every number shown here (skill levels, slots) was computed by the ETL from game.db.

interface KeyLabel {
  key: string;
  label: string;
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

interface BuildRow {
  id: string;
  weapon_type: string;
  stage: string;
  archetype_id: string | null;
  title: string;
  weapon_id: number;
  weapon_slug: string;
  weapon_name: string;
  loadout_id: string;
  charm_id: number | null;
  charm_slug: string | null;
  charm_name: string | null;
  why_json: string;
  sort_order: number;
  focus_ammo: string | null;
  focus_ammo_level: number | null;
  coating: string | null;
}

export function getBuildCatalog(gameDb: DatabaseSync) {
  const stages = readMeta<KeyLabel[]>(gameDb, "build_stages", []);
  const contexts = readMeta<KeyLabel[]>(gameDb, "build_contexts", []);
  const weaponTypes = readMeta<KeyLabel[]>(gameDb, "weapon_types", []);
  const counts = gameDb
    .prepare("SELECT weapon_type, COUNT(*) AS n FROM guides.builds GROUP BY weapon_type")
    .all() as unknown as Array<{ weapon_type: string; n: number }>;
  const stageCounts = gameDb
    .prepare("SELECT weapon_type, stage, COUNT(*) AS n FROM guides.builds GROUP BY weapon_type, stage")
    .all() as unknown as Array<{ weapon_type: string; stage: string; n: number }>;
  const playbooks = new Set(
    (gameDb.prepare("SELECT weapon_type FROM guides.pb_weapons").all() as unknown as Array<{ weapon_type: string }>).map(
      (r) => r.weapon_type
    )
  );
  const countMap = new Map(counts.map((c) => [c.weapon_type, c.n]));
  return {
    stages,
    contexts,
    weapon_types: weaponTypes.map((w) => ({
      key: w.key,
      label: w.label,
      build_count: countMap.get(w.key) ?? 0,
      has_playbook: playbooks.has(w.key),
      stages_covered: stageCounts.filter((s) => s.weapon_type === w.key).map((s) => s.stage),
    })),
    matchups: getMatchups(gameDb),
  };
}

export function getMatchups(gameDb: DatabaseSync) {
  const rows = gameDb
    .prepare("SELECT id, title, skill, level, note, monsters_json FROM guides.matchups ORDER BY sort_order")
    .all() as unknown as Array<{ id: string; title: string; skill: string; level: number; note: string; monsters_json: string }>;
  const decoStmt = gameDb.prepare(
    "SELECT deco_slug, deco_name, slot, count FROM guides.matchup_decos WHERE matchup_id = ? ORDER BY sort_order"
  );
  const monsterStmt = gameDb.prepare("SELECT slug, name FROM monsters WHERE name = ?");
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    skill: r.skill,
    level: r.level,
    note: r.note,
    monsters: (JSON.parse(r.monsters_json) as string[]).map((name) => {
      const m = monsterStmt.get(name) as { slug: string; name: string } | undefined;
      return { name, slug: m?.slug ?? null };
    }),
    decorations: decoStmt.all(r.id) as unknown as Array<{ deco_slug: string; deco_name: string; slot: number; count: number }>,
  }));
}

function toolChainMap(gameDb: DatabaseSync): Map<string, string> {
  const rows = gameDb
    .prepare(
      `SELECT t.name AS tool_name, c.id AS chain_id
       FROM tools t JOIN guides.unlock_chains c ON c.tool_id = t.id`
    )
    .all() as unknown as Array<{ tool_name: string; chain_id: string }>;
  return new Map(rows.map((r) => [r.tool_name, r.chain_id]));
}

function hydrateBuild(gameDb: DatabaseSync, row: BuildRow, toolChains: Map<string, string>) {
  const armor = gameDb
    .prepare("SELECT part, armor_slug, armor_name FROM guides.build_armor WHERE build_id = ? ORDER BY sort_order")
    .all(row.id) as unknown as Array<{ part: string; armor_slug: string; armor_name: string }>;
  const decos = gameDb
    .prepare(
      "SELECT variant, deco_slug, deco_name, slot, count FROM guides.build_decos WHERE build_id = ? ORDER BY variant, slot DESC, sort_order"
    )
    .all(row.id) as unknown as Array<{ variant: string; deco_slug: string; deco_name: string; slot: number; count: number }>;
  const skills = gameDb
    .prepare(
      `SELECT variant, skill_name, level, cap, raw FROM guides.build_skills
       WHERE build_id = ? ORDER BY variant, level DESC, skill_name`
    )
    .all(row.id) as unknown as Array<{ variant: string; skill_name: string; level: number; cap: number; raw: number }>;
  const slots = gameDb
    .prepare("SELECT variant, slots_total_json, slots_free_json FROM guides.build_slots WHERE build_id = ?")
    .all(row.id) as unknown as Array<{ variant: string; slots_total_json: string; slots_free_json: string }>;
  const bonuses = gameDb
    .prepare("SELECT bonus, skill, pieces, required, active FROM guides.build_set_bonuses WHERE build_id = ?")
    .all(row.id) as unknown as Array<{ bonus: string; skill: string; pieces: number; required: number; active: number }>;
  const tools = gameDb
    .prepare("SELECT tool_name FROM guides.build_tools WHERE build_id = ? ORDER BY sort_order")
    .all(row.id) as unknown as Array<{ tool_name: string }>;
  const contexts = gameDb
    .prepare("SELECT context FROM guides.build_contexts WHERE build_id = ?")
    .all(row.id) as unknown as Array<{ context: string }>;
  const loadout = gameDb.prepare("SELECT label, notes FROM guides.build_loadouts WHERE id = ?").get(row.loadout_id) as
    | { label: string; notes: string }
    | undefined;
  const weapon = gameDb
    .prepare(
      "SELECT rarity, attack, affinity, element1, element1_attack, element_hidden, slot_1, slot_2, slot_3, phial, shelling, shelling_level, kinsect_bonus FROM weapons WHERE id = ?"
    )
    .get(row.weapon_id) as
    | {
        rarity: number;
        attack: number;
        affinity: number;
        element1: string | null;
        element1_attack: number | null;
        element_hidden: number;
        slot_1: number;
        slot_2: number;
        slot_3: number;
        phial: string | null;
        shelling: string | null;
        shelling_level: number | null;
        kinsect_bonus: string | null;
      }
    | undefined;
  const sharpness = gameDb
    .prepare("SELECT maxed, red, orange, yellow, green, blue, white, purple FROM weapon_sharpness WHERE weapon_id = ? LIMIT 1")
    .get(row.weapon_id) as
    | {
        maxed: number;
        red: number;
        orange: number;
        yellow: number;
        green: number;
        blue: number;
        white: number;
        purple: number;
      }
    | undefined;
  const archetype = row.archetype_id
    ? (gameDb.prepare("SELECT id, name FROM guides.pb_archetypes WHERE id = ?").get(row.archetype_id) as
        | { id: string; name: string }
        | undefined)
    : undefined;

  const variant = (v: string) => {
    const s = slots.find((x) => x.variant === v);
    return {
      decorations: decos.filter((d) => d.variant === v).map(({ variant: _v, ...rest }) => rest),
      skills: skills.filter((x) => x.variant === v).map(({ variant: _v, ...rest }) => rest),
      slots_total: s ? (JSON.parse(s.slots_total_json) as number[]) : [],
      slots_free: s ? (JSON.parse(s.slots_free_json) as number[]) : [],
    };
  };

  return {
    id: row.id,
    weapon_type: row.weapon_type,
    stage: row.stage,
    contexts: contexts.map((c) => c.context),
    title: row.title,
    archetype: archetype ?? null,
    weapon: {
      slug: row.weapon_slug,
      name: row.weapon_name,
      rarity: weapon?.rarity ?? null,
      attack: weapon?.attack ?? null,
      affinity: weapon?.affinity ?? null,
      element: weapon?.element1 ?? null,
      element_attack: weapon?.element1_attack ?? null,
      element_hidden: Boolean(weapon?.element_hidden),
      slots: [weapon?.slot_1 ?? 0, weapon?.slot_2 ?? 0, weapon?.slot_3 ?? 0].filter((s) => s > 0),
      phial: weapon?.phial || null,
      shelling: weapon?.shelling ? `${weapon.shelling} ${weapon.shelling_level ?? ""}`.trim() : null,
      kinsect_bonus: weapon?.kinsect_bonus || null,
      sharpness: sharpness ?? null,
      ranged: getRangedProfile(gameDb, row.weapon_id),
    },
    focus_ammo: row.focus_ammo ? { ammo: row.focus_ammo, level: row.focus_ammo_level ?? 1 } : null,
    coating: row.coating,
    armor,
    charm: row.charm_slug ? { slug: row.charm_slug, name: row.charm_name } : null,
    loadout: { id: row.loadout_id, label: loadout?.label ?? row.loadout_id, notes: loadout?.notes ?? "" },
    tools: tools.map((t) => ({ name: t.tool_name, unlock_chain_id: toolChains.get(t.tool_name) ?? null })),
    set_bonuses: bonuses.map((b) => ({ ...b, active: Boolean(b.active) })),
    why: JSON.parse(row.why_json) as string[],
    meta: variant("meta"),
    budget: variant("budget"),
  };
}

export type BuildDetail = ReturnType<typeof hydrateBuild>;

export function getBuilds(
  gameDb: DatabaseSync,
  filter: { weapon_type: string; stage?: string | null; context?: string | null }
) {
  const stages = readMeta<KeyLabel[]>(gameDb, "build_stages", []);
  const stageOrder = new Map(stages.map((s, i) => [s.key, i]));
  const rows = gameDb
    .prepare("SELECT * FROM guides.builds WHERE weapon_type = ? ORDER BY sort_order")
    .all(filter.weapon_type) as unknown as BuildRow[];
  const toolChains = toolChainMap(gameDb);
  const all = rows
    .map((r) => hydrateBuild(gameDb, r, toolChains))
    .sort((a, b) => (stageOrder.get(a.stage) ?? 99) - (stageOrder.get(b.stage) ?? 99));

  // Progression path: the general build of each stage, in stage order.
  const progression = stages
    .map((s) => {
      const b = all.find((x) => x.stage === s.key && x.contexts.includes("general"));
      return b ? { stage: s.key, stage_label: s.label, build_id: b.id, weapon: b.weapon } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const builds = all.filter(
    (b) => (!filter.stage || b.stage === filter.stage) && (!filter.context || b.contexts.includes(filter.context))
  );
  return { weapon_type: filter.weapon_type, progression, builds, total_for_weapon: all.length };
}

export function getBuildById(gameDb: DatabaseSync, id: string) {
  const row = gameDb.prepare("SELECT * FROM guides.builds WHERE id = ?").get(id) as unknown as BuildRow | undefined;
  if (!row) return null;
  return hydrateBuild(gameDb, row, toolChainMap(gameDb));
}

export function addBuildToWishlist(gameDb: DatabaseSync, userDb: DatabaseSync, id: string) {
  const build = getBuildById(gameDb, id);
  if (!build) return null;
  const added: string[] = [];
  const weapon = addWishlistTarget(gameDb, userDb, { target_type: "weapon", target_id: build.weapon.slug });
  added.push(weapon.title);
  for (const a of build.armor) {
    added.push(addWishlistTarget(gameDb, userDb, { target_type: "armor", target_id: a.armor_slug }).title);
  }
  if (build.charm) {
    const tree = getCharmTree(gameDb, build.charm.slug);
    const level = tree?.levels.find((c) => c.slug === build.charm?.slug)?.level_index;
    if (tree && level) {
      added.push(
        addWishlistTarget(gameDb, userDb, {
          target_type: "charm",
          target_id: tree.root_slug,
          from_level: 0,
          to_level: level,
        }).title
      );
    }
  }
  return { build_id: id, added };
}

export function getPlaybookIndex(gameDb: DatabaseSync) {
  const weaponTypes = readMeta<KeyLabel[]>(gameDb, "weapon_types", []);
  const rows = gameDb
    .prepare("SELECT weapon_type, label, summary FROM guides.pb_weapons ORDER BY sort_order")
    .all() as unknown as Array<{ weapon_type: string; label: string; summary: string }>;
  const archetypes = gameDb
    .prepare("SELECT weapon_type, id, name FROM guides.pb_archetypes ORDER BY weapon_type, sort_order")
    .all() as unknown as Array<{ weapon_type: string; id: string; name: string }>;
  const byType = new Map(rows.map((r) => [r.weapon_type, r]));
  return {
    weapons: weaponTypes.map((w) => {
      const pb = byType.get(w.key);
      return {
        key: w.key,
        label: w.label,
        available: Boolean(pb),
        summary: pb?.summary ?? null,
        archetypes: archetypes.filter((a) => a.weapon_type === w.key).map(({ id, name }) => ({ id, name })),
      };
    }),
  };
}

export function getPlaybook(gameDb: DatabaseSync, weaponType: string) {
  const weapon = gameDb.prepare("SELECT * FROM guides.pb_weapons WHERE weapon_type = ?").get(weaponType) as
    | {
        weapon_type: string;
        label: string;
        summary: string;
        clutch_weight: string;
        clutch_hits: number;
        clutch_note: string;
      }
    | undefined;
  if (!weapon) return null;
  const archetypes = gameDb
    .prepare("SELECT * FROM guides.pb_archetypes WHERE weapon_type = ? ORDER BY sort_order")
    .all(weaponType) as unknown as Array<{
    id: string;
    name: string;
    summary: string;
    position: string;
    commitment: string;
    defense_json: string;
    core_mechanic: string;
  }>;
  const skillStmt = gameDb.prepare(
    `SELECT p.kind, p.skill_name, p.level, p.reason, s.slug AS skill_slug
     FROM guides.pb_skills p LEFT JOIN skills s ON s.name = p.skill_name
     WHERE p.archetype_id = ? ORDER BY p.kind DESC, p.sort_order`
  );
  const comboStmt = gameDb.prepare(
    "SELECT situation, name, note, steps_json FROM guides.pb_combos WHERE archetype_id = ? ORDER BY sort_order"
  );
  const buildStmt = gameDb.prepare(
    "SELECT id, title, stage FROM guides.builds WHERE archetype_id = ? ORDER BY sort_order"
  );
  const tokens = gameDb.prepare("SELECT token, xbox, ps, pc FROM guides.control_tokens").all() as unknown as Array<{
    token: string;
    xbox: string;
    ps: string;
    pc: string;
  }>;
  return {
    weapon_type: weapon.weapon_type,
    label: weapon.label,
    summary: weapon.summary,
    clutch: { weight: weapon.clutch_weight, tenderize_hits: weapon.clutch_hits, note: weapon.clutch_note },
    archetypes: archetypes.map((a) => {
      const skills = skillStmt.all(a.id) as unknown as Array<{
        kind: string;
        skill_name: string;
        level: number;
        reason: string;
        skill_slug: string | null;
      }>;
      return {
        id: a.id,
        name: a.name,
        summary: a.summary,
        position: a.position,
        commitment: a.commitment,
        defense: JSON.parse(a.defense_json) as string[],
        core_mechanic: a.core_mechanic,
        skills_required: skills.filter((s) => s.kind === "required"),
        skills_comfort: skills.filter((s) => s.kind === "comfort"),
        combos: (comboStmt.all(a.id) as unknown as Array<{ situation: string; name: string; note: string; steps_json: string }>).map(
          (c) => ({
            situation: c.situation,
            name: c.name,
            note: c.note,
            steps: JSON.parse(c.steps_json) as Array<{ tokens: string[]; mode: string; move: string }>,
          })
        ),
        builds: buildStmt.all(a.id) as unknown as Array<{ id: string; title: string; stage: string }>,
      };
    }),
    control_tokens: tokens,
    controls_note: readMeta<string>(gameDb, "controls_note", ""),
    controls_sources: readMeta<string[]>(gameDb, "controls_sources", []),
  };
}
