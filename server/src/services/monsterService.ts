import type { DatabaseSync } from "node:sqlite";
import { resolveMonsterAura } from "./monsterAura.js";

interface MonsterRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  ecology: string;
  size: string;
  pitfall_trap: number;
  shock_trap: number;
  vine_trap: number;
}

interface HitzoneRow {
  part_name: string;
  cut: number | null;
  impact: number | null;
  shot: number | null;
  fire: number | null;
  water: number | null;
  thunder: number | null;
  ice: number | null;
  dragon: number | null;
  ko: number | null;
}

// Standard Iceborne tenderize formula: floor(0.75 * hzv + 25). Special monsters (e.g. Kirin/Safi) vary slightly in-game.
function calcTenderized(hzv: number | null): number | null {
  if (hzv === null || hzv <= 0) return hzv;
  return Math.floor(0.75 * hzv + 25);
}

function splitPhase(partName: string): { basePart: string; phase: string } {
  const match = partName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return { basePart: match[1].trim(), phase: match[2].trim() };
  }
  return { basePart: partName, phase: "Normal" };
}

export function getMonsterDetail(gameDb: DatabaseSync, idOrSlug: string) {
  const isNum = /^\d+$/.test(idOrSlug);
  const monster = (
    isNum
      ? gameDb.prepare("SELECT * FROM monsters WHERE id = ?").get(Number(idOrSlug))
      : gameDb
          .prepare("SELECT * FROM monsters WHERE slug = ? OR LOWER(name) = LOWER(?)")
          .get(idOrSlug, idOrSlug)
  ) as unknown as MonsterRow | undefined;

  if (!monster) return null;

  const weaknesses = gameDb
    .prepare("SELECT * FROM monster_weaknesses WHERE monster_id = ? ORDER BY id ASC")
    .all(monster.id);

  const ailments = gameDb
    .prepare("SELECT * FROM monster_ailments WHERE monster_id = ?")
    .get(monster.id);

  const breaks = gameDb
    .prepare("SELECT part_name, flinch, wound, sever, extract FROM monster_breaks WHERE monster_id = ? ORDER BY id ASC")
    .all(monster.id);

  const habitats = gameDb
    .prepare(
      `SELECT l.name AS location_name, mh.start_area, mh.move_area, mh.rest_area
       FROM monster_habitats mh JOIN locations l ON l.id = mh.location_id
       WHERE mh.monster_id = ?`
    )
    .all(monster.id);

  const glSummary = gameDb
    .prepare("SELECT region, normal_min_level, tempered_min_level FROM guides.gl_monster_spawns WHERE monster_id = ? ORDER BY id")
    .all(monster.id) as unknown as Array<{ region: string; normal_min_level: number | null; tempered_min_level: number | null }>;
  const glLevels = gameDb
    .prepare("SELECT region, level, tempered FROM guides.gl_spawn_table WHERE monster_id = ? ORDER BY level")
    .all(monster.id) as unknown as Array<{ region: string; level: number; tempered: number }>;
  // Exact level lists from the Hunter's Notes spawn matrix (a normal spawn can stop appearing once it turns Tempered).
  const guidingLands = glSummary.map((g) => ({
    ...g,
    normal_levels: glLevels.filter((l) => l.region === g.region && l.tempered === 0).map((l) => l.level),
    tempered_levels: glLevels.filter((l) => l.region === g.region && l.tempered === 1).map((l) => l.level),
  }));

  const rawHitzones = gameDb
    .prepare(
      `SELECT part_name, cut, impact, shot, fire, water, thunder, ice, dragon, ko
       FROM monster_hitzones WHERE monster_id = ? ORDER BY id ASC`
    )
    .all(monster.id) as unknown as HitzoneRow[];

  const phasesMap = new Map<string, Array<Record<string, unknown>>>();
  for (const hz of rawHitzones) {
    const { basePart, phase } = splitPhase(hz.part_name);
    const list = phasesMap.get(phase) ?? [];
    const cutTend = calcTenderized(hz.cut);
    const impactTend = calcTenderized(hz.impact);
    const shotTend = calcTenderized(hz.shot);
    list.push({
      part_name: basePart,
      raw_part_name: hz.part_name,
      cut: hz.cut,
      cut_tenderized: cutTend,
      cut_wex: (hz.cut ?? 0) >= 45,
      cut_tend_wex: (cutTend ?? 0) >= 45,
      impact: hz.impact,
      impact_tenderized: impactTend,
      impact_wex: (hz.impact ?? 0) >= 45,
      impact_tend_wex: (impactTend ?? 0) >= 45,
      shot: hz.shot,
      shot_tenderized: shotTend,
      shot_wex: (hz.shot ?? 0) >= 45,
      shot_tend_wex: (shotTend ?? 0) >= 45,
      fire: hz.fire,
      water: hz.water,
      thunder: hz.thunder,
      ice: hz.ice,
      dragon: hz.dragon,
      ko: hz.ko,
    });
    phasesMap.set(phase, list);
  }

  const hitzonePhases = Array.from(phasesMap.entries()).map(([phase, parts]) => ({
    phase,
    parts,
  }));

  const rareDrops = gameDb
    .prepare(
      `SELECT DISTINCT i.id, i.slug, i.name, i.rarity, mr.rank, MAX(mr.percentage) AS max_percentage
       FROM monster_rewards mr JOIN items i ON i.id = mr.item_id
       WHERE mr.monster_id = ?
       GROUP BY i.id, mr.rank
       ORDER BY i.rarity DESC, max_percentage ASC
       LIMIT 20`
    )
    .all(monster.id);

  return {
    monster: {
      ...monster,
      capturable: monster.pitfall_trap === 1 || monster.shock_trap === 1,
      aura: resolveMonsterAura(monster.slug, ailments as Record<string, string | number | null> | undefined),
    },
    weaknesses,
    ailments: ailments ?? null,
    breaks,
    habitats,
    guiding_lands: guidingLands,
    hitzone_phases: hitzonePhases,
    notable_drops: rareDrops,
  };
}
