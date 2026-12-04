import type { DatabaseSync } from "node:sqlite";

// Affinity / Effective Raw calculator reference data and the skill threshold reference.

interface KeyLabel {
  key: string;
  label: string;
}

function readMeta<T>(gameDb: DatabaseSync, key: string, fallback: T): T {
  const row = gameDb.prepare("SELECT value_json FROM guides.guide_meta WHERE key = ?").get(key) as
    | { value_json: string }
    | undefined;
  return row ? (JSON.parse(row.value_json) as T) : fallback;
}

export function getCalcReference(gameDb: DatabaseSync) {
  const config = readMeta<{
    crit: { positive_bonus_pct: number; negative_penalty_pct: number };
    conditions: Record<string, string>;
    sources: string[];
    reference_note: string;
  }>(gameDb, "calc_config", {
    crit: { positive_bonus_pct: 25, negative_penalty_pct: 25 },
    conditions: {},
    sources: [],
    reference_note: "",
  });

  const labels = new Map(readMeta<KeyLabel[]>(gameDb, "weapon_types", []).map((w) => [w.key, w.label]));
  const weapon_classes = (
    gameDb.prepare("SELECT weapon_type, multiplier FROM guides.calc_weapon_classes").all() as unknown as Array<{
      weapon_type: string;
      multiplier: number;
    }>
  )
    .map((w) => ({ key: w.weapon_type, label: labels.get(w.weapon_type) ?? w.weapon_type, multiplier: w.multiplier }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const levelRows = gameDb
    .prepare("SELECT skill, level, attack, affinity, affinity_wound, crit_bonus, description FROM guides.calc_skill_levels ORDER BY skill, level")
    .all() as unknown as Array<{
    skill: string;
    level: number;
    attack: number;
    affinity: number;
    affinity_wound: number;
    crit_bonus: number | null;
    description: string;
  }>;
  const skills = (
    gameDb.prepare("SELECT name, slug, condition, label, max_level FROM guides.calc_skills ORDER BY sort_order").all() as unknown as Array<{
      name: string;
      slug: string;
      condition: string;
      label: string;
      max_level: number;
    }>
  ).map((s) => ({
    ...s,
    levels: levelRows.filter((l) => l.skill === s.name).map(({ skill: _skill, ...rest }) => rest),
  }));

  const refRows = gameDb
    .prepare("SELECT skill, slug, level, description FROM guides.calc_reference ORDER BY sort_order, level")
    .all() as unknown as Array<{ skill: string; slug: string; level: number; description: string }>;
  const reference: Array<{ skill: string; slug: string; levels: Array<{ level: number; description: string }> }> = [];
  for (const r of refRows) {
    let entry = reference.find((x) => x.skill === r.skill);
    if (!entry) {
      entry = { skill: r.skill, slug: r.slug, levels: [] };
      reference.push(entry);
    }
    entry.levels.push({ level: r.level, description: r.description });
  }

  return {
    crit: config.crit,
    conditions: config.conditions,
    sources: config.sources,
    reference_note: config.reference_note,
    weapon_classes,
    skills,
    reference,
  };
}

export function searchCalcWeapons(gameDb: DatabaseSync, q: string | null, slug: string | null) {
  const cols = "slug, name, weapon_type, rarity, attack, affinity";
  if (slug) {
    return gameDb.prepare(`SELECT ${cols} FROM weapons WHERE slug = ?`).all(slug) as unknown as Array<Record<string, unknown>>;
  }
  const term = (q ?? "").trim();
  if (term.length < 2) return [];
  return gameDb
    .prepare(`SELECT ${cols} FROM weapons WHERE name LIKE ? ORDER BY rarity DESC, attack DESC LIMIT 12`)
    .all(`%${term}%`) as unknown as Array<Record<string, unknown>>;
}
