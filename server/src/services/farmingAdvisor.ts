import type { DatabaseSync } from "node:sqlite";

export interface ItemSummary {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  rarity: number | null;
  sell_price: number | null;
  carry_limit: number | null;
}

export interface StrategyCard {
  priority: number;
  kind:
    | "melder"
    | "guiding_lands_gathering"
    | "guiding_lands_monster"
    | "monster_hunt"
    | "quest_reward"
    | "map_gathering";
  badge: string;
  title: string;
  summary: string;
  actions: string[];
  monster_slug?: string;
  rank?: string;
  best_percentage?: number;
}

interface MonsterRewardRow {
  monster_id: number;
  monster_slug: string;
  monster_name: string;
  ecology: string;
  pitfall_trap: number;
  shock_trap: number;
  rank: string;
  condition: string;
  stack: number;
  percentage: number;
}

interface MelderRow {
  ticket_name: string;
  ticket_qty: number;
  rank_tier: string;
  how_to_get_ticket: string;
}

interface GlGatheringRow {
  region: string;
  node_type: string;
  node_tier: string;
  tip: string;
}

interface GlSpawnRow {
  monster_id: number;
  region: string;
  normal_min_level: number | null;
  tempered_min_level: number | null;
}

interface TacticalRow {
  meldable_override: number | null;
  notes_json: string;
}

interface QuestRewardRow {
  quest_id: number;
  quest_slug: string;
  quest_name: string;
  category: string;
  rank: string;
  stars: number | null;
  reward_group: string;
  stack: number;
  percentage: number;
}

interface LocationItemRow {
  location_name: string;
  area: number | null;
  rank: string;
  stack: number;
  percentage: number;
  nodes: number | null;
}

function resolveItem(gameDb: DatabaseSync, idOrSlug: string): ItemSummary | null {
  const isNum = /^\d+$/.test(idOrSlug);
  const row = (
    isNum
      ? gameDb
          .prepare(
            `SELECT id, slug, name, description, category, subcategory, rarity, sell_price, carry_limit
             FROM items WHERE id = ?`
          )
          .get(Number(idOrSlug))
      : gameDb
          .prepare(
            `SELECT id, slug, name, description, category, subcategory, rarity, sell_price, carry_limit
             FROM items WHERE slug = ? OR LOWER(name) = LOWER(?)`
          )
          .get(idOrSlug, idOrSlug)
  ) as unknown as ItemSummary | undefined;

  return row ?? null;
}

export function getCompactSourceHint(gameDb: DatabaseSync, itemId: number): string {
  const glGather = gameDb
    .prepare("SELECT region, node_type FROM guides.gl_gathering WHERE item_id = ?")
    .get(itemId) as { region: string; node_type: string } | undefined;
  if (glGather) {
    return `GL ${glGather.region} (${glGather.node_type})`;
  }

  const topReward = gameDb
    .prepare(
      `SELECT m.id AS monster_id, m.name AS monster_name, mr.rank, mr.condition, mr.percentage
       FROM monster_rewards mr
       JOIN monsters m ON m.id = mr.monster_id
       WHERE mr.item_id = ?
       ORDER BY mr.percentage DESC
       LIMIT 1`
    )
    .get(itemId) as
    | { monster_id: number; monster_name: string; rank: string; condition: string; percentage: number }
    | undefined;

  if (topReward) {
    if (topReward.condition.startsWith("Guiding Lands")) {
      const isTempered = topReward.condition.includes("Tempered");
      const spawn = gameDb
        .prepare("SELECT region, normal_min_level, tempered_min_level FROM guides.gl_monster_spawns WHERE monster_id = ? LIMIT 1")
        .get(topReward.monster_id) as
        | { region: string; normal_min_level: number | null; tempered_min_level: number | null }
        | undefined;
      if (spawn) {
        const lvl = isTempered ? spawn.tempered_min_level : spawn.normal_min_level;
        const prefix = isTempered ? "Tempered " : "";
        return `GL ${spawn.region}${lvl ? ` Lv ${lvl}+` : ""} (${prefix}${topReward.monster_name})`;
      }
      return `Guiding Lands (${topReward.monster_name})`;
    }
    const melder = gameDb
      .prepare("SELECT ticket_name FROM guides.melder_recipes WHERE item_id = ?")
      .get(itemId) as { ticket_name: string } | undefined;
    const base = `${topReward.rank} ${topReward.monster_name} (maks ${topReward.percentage}%)`;
    return melder ? `${base} / Elder Melder` : base;
  }

  const topLoc = gameDb
    .prepare(
      `SELECT l.name, li.rank, li.percentage
       FROM location_items li
       JOIN locations l ON l.id = li.location_id
       WHERE li.item_id = ?
       ORDER BY li.percentage DESC
       LIMIT 1`
    )
    .get(itemId) as { name: string; rank: string; percentage: number } | undefined;
  if (topLoc) {
    return `Gathering ${topLoc.rank} ${topLoc.name}`;
  }

  const topQuest = gameDb
    .prepare(
      `SELECT q.rank, q.name, qr.percentage
       FROM quest_rewards qr
       JOIN quests q ON q.id = qr.quest_id
       WHERE qr.item_id = ?
       ORDER BY qr.percentage DESC
       LIMIT 1`
    )
    .get(itemId) as { rank: string; name: string; percentage: number } | undefined;
  if (topQuest) {
    return `Quest Reward ${topQuest.rank} (${topQuest.percentage}%)`;
  }

  return "Lihat detail sumber";
}

export function getItemFarmingPlan(gameDb: DatabaseSync, idOrSlug: string) {
  const item = resolveItem(gameDb, idOrSlug);
  if (!item) return null;

  const melder = gameDb
    .prepare("SELECT ticket_name, ticket_qty, rank_tier, how_to_get_ticket FROM guides.melder_recipes WHERE item_id = ?")
    .get(item.id) as unknown as MelderRow | undefined;

  const tactical = gameDb
    .prepare("SELECT meldable_override, notes_json FROM guides.material_tactical_notes WHERE item_id = ?")
    .get(item.id) as unknown as TacticalRow | undefined;

  const glGathering = gameDb
    .prepare("SELECT region, node_type, node_tier, tip FROM guides.gl_gathering WHERE item_id = ?")
    .get(item.id) as unknown as GlGatheringRow | undefined;

  const monsterRewards = gameDb
    .prepare(
      `SELECT m.id AS monster_id, m.slug AS monster_slug, m.name AS monster_name,
              m.ecology, m.pitfall_trap, m.shock_trap,
              mr.rank, mr.condition, mr.stack, mr.percentage
       FROM monster_rewards mr
       JOIN monsters m ON m.id = mr.monster_id
       WHERE mr.item_id = ?
       ORDER BY mr.percentage DESC, m.name ASC`
    )
    .all(item.id) as unknown as MonsterRewardRow[];

  const questRewards = gameDb
    .prepare(
      `SELECT q.id AS quest_id, q.slug AS quest_slug, q.name AS quest_name,
              q.category, q.rank, q.stars, qr.reward_group, qr.stack, qr.percentage
       FROM quest_rewards qr
       JOIN quests q ON q.id = qr.quest_id
       WHERE qr.item_id = ?
       ORDER BY qr.percentage DESC, q.stars DESC
       LIMIT 20`
    )
    .all(item.id) as unknown as QuestRewardRow[];

  const locationItems = gameDb
    .prepare(
      `SELECT l.name AS location_name, li.area, li.rank, li.stack, li.percentage, li.nodes
       FROM location_items li
       JOIN locations l ON l.id = li.location_id
       WHERE li.item_id = ?
       ORDER BY li.percentage DESC, l.name ASC
       LIMIT 25`
    )
    .all(item.id) as unknown as LocationItemRow[];

  const usedInCharms = gameDb
    .prepare(
      `SELECT DISTINCT c.id, c.slug, c.name, cr.quantity
       FROM charm_recipes cr JOIN charms c ON c.id = cr.charm_id
       WHERE cr.item_id = ? ORDER BY c.name LIMIT 15`
    )
    .all(item.id);

  const usedInWeapons = gameDb
    .prepare(
      `SELECT DISTINCT w.id, w.slug, w.name, w.weapon_type, wr.quantity
       FROM weapon_recipes wr JOIN weapons w ON w.id = wr.weapon_id
       WHERE wr.item_id = ? ORDER BY w.rarity DESC, w.name LIMIT 15`
    )
    .all(item.id);

  const usedInArmors = gameDb
    .prepare(
      `SELECT DISTINCT a.id, a.slug, a.name, a.armor_type, ar.quantity
       FROM armor_recipes ar JOIN armors a ON a.id = ar.armor_id
       WHERE ar.item_id = ? ORDER BY a.rarity DESC, a.name LIMIT 15`
    )
    .all(item.id);

  const strategies: StrategyCard[] = [];
  let priority = 1;

  const isMeldable = melder && tactical?.meldable_override !== 0;
  if (isMeldable && melder) {
    strategies.push({
      priority: priority++,
      kind: "melder",
      badge: "Tanpa RNG",
      title: `Tukar di Elder Melder (${melder.ticket_qty}x ${melder.ticket_name})`,
      summary: `Jalur tercepat tanpa bergantung peluang drop untuk material ${melder.rank_tier}.`,
      actions: [melder.how_to_get_ticket],
    });
  }

  if (glGathering) {
    strategies.push({
      priority: priority++,
      kind: "guiding_lands_gathering",
      badge: `GL ${glGathering.region}`,
      title: `Gathering Guiding Lands: ${glGathering.region} (${glGathering.node_type})`,
      summary: `Level node: ${glGathering.node_tier}.`,
      actions: [glGathering.tip],
    });
  }

  const glMonsterRewards = monsterRewards.filter((r) => r.condition.startsWith("Guiding Lands"));
  const normalMonsterRewards = monsterRewards.filter((r) => !r.condition.startsWith("Guiding Lands"));

  if (glMonsterRewards.length > 0) {
    const byMonster = new Map<number, MonsterRewardRow[]>();
    for (const r of glMonsterRewards) {
      const arr = byMonster.get(r.monster_id) ?? [];
      arr.push(r);
      byMonster.set(r.monster_id, arr);
    }

    const glCards: { score: number; card: Omit<StrategyCard, "priority"> }[] = [];
    for (const [monsterId, rows] of byMonster.entries()) {
      const top = rows[0];
      const isTempered = rows.some((r) => r.condition.includes("Tempered"));
      const spawns = gameDb
        .prepare("SELECT monster_id, region, normal_min_level, tempered_min_level FROM guides.gl_monster_spawns WHERE monster_id = ?")
        .all(monsterId) as unknown as GlSpawnRow[];

      const regionText =
        spawns.length > 0
          ? spawns
              .map((s) => {
                const lvl = isTempered ? s.tempered_min_level : s.normal_min_level;
                return `${s.region}${lvl ? ` Lv ${lvl}+` : ""}`;
              })
              .join(" atau ")
          : "Guiding Lands";

      const labelPrefix = isTempered ? "Tempered " : "";
      glCards.push({
        score: top.percentage,
        card: {
          kind: "guiding_lands_monster",
          badge: isTempered ? "GL Tempered" : "Guiding Lands",
          title: `${labelPrefix}${top.monster_name} di ${regionText}`,
          summary: `Peluang tertinggi ${top.percentage}% (${top.condition}).`,
          actions: [
            "Pasang Geology Lv 1 agar setiap shiny drop monster Guiding Lands bisa diambil 2 kali.",
            "Manfaatkan Flinch Shot (Wallbang) dan pecah bagian tubuh untuk memicu shiny drop lebih cepat.",
          ],
          monster_slug: top.monster_slug,
          rank: top.rank,
          best_percentage: top.percentage,
        },
      });
    }

    glCards.sort((a, b) => b.score - a.score);
    for (const entry of glCards.slice(0, 3)) {
      strategies.push({ priority: priority++, ...entry.card });
    }
  }

  if (normalMonsterRewards.length > 0) {
    const groups = new Map<string, MonsterRewardRow[]>();
    for (const r of normalMonsterRewards) {
      const key = `${r.monster_id}::${r.rank}`;
      const arr = groups.get(key) ?? [];
      arr.push(r);
      groups.set(key, arr);
    }

    const rankedHunts: { score: number; card: Omit<StrategyCard, "priority"> }[] = [];
    for (const rows of groups.values()) {
      const first = rows[0];
      const gold = rows.find((r) => r.condition === "Investigation (Gold)");
      const silver = rows.find((r) => r.condition === "Investigation (Silver)");
      const tail = rows.find((r) => r.condition === "Tail Carve");
      const breaks = rows.filter((r) => r.condition.startsWith("Wound ") || r.condition.startsWith("Break "));
      const carveOrCap = rows.find((r) => r.condition === "Carve / Capture" || r.condition === "Body Carve");
      const best = rows[0];

      // Weight Gold/Silver Investigation boxes higher since each box rolls independently on top of quest rewards.
      const score = (gold ? gold.percentage * 2.0 : 0) + (silver ? silver.percentage * 1.2 : 0) + best.percentage;
      const canCapture = first.pitfall_trap === 1 || first.shock_trap === 1;

      const actions: string[] = [];
      if (gold) {
        actions.push(`Cari ${first.rank} Investigation ${first.monster_name} dengan kotak Gold (${gold.percentage}% per kotak)${silver ? ` / Silver (${silver.percentage}%)` : ""}.`);
      } else if (silver) {
        actions.push(`Cari ${first.rank} Investigation ${first.monster_name} dengan kotak Silver (${silver.percentage}%).`);
      }
      if (breaks.length > 0) {
        const partList = breaks.map((b) => `${b.condition.replace(/^(Wound|Break)\s+/, "")} (${b.percentage}%)`).join(", ");
        actions.push(`Pecahkan bagian tubuh: ${partList}.`);
      }
      if (tail) {
        actions.push(`Potong dan carve ekor untuk peluang tambahan ${tail.percentage}%.`);
      }
      if (canCapture) {
        actions.push(
          carveOrCap?.condition === "Carve / Capture"
            ? `Capture lebih disarankan (peluang sama ${carveOrCap.percentage}% dengan Carve, durasi hunt lebih singkat).`
            : "Monster dapat di-Capture untuk mempercepat penyelesaian hunt."
        );
      } else {
        actions.push(`${first.monster_name} (${first.ecology}) imun terhadap Trap, selesaikan dengan Slay.`);
      }

      rankedHunts.push({
        score,
        card: {
          kind: "monster_hunt",
          badge: `${first.rank} Hunt`,
          title: `${first.rank} ${first.monster_name}${gold ? ` (Gold Box ${gold.percentage}%)` : ` (Maks ${best.percentage}%)`}`,
          summary: `Total ${rows.length} jalur drop tersedia pada hunt ini.`,
          actions,
          monster_slug: first.monster_slug,
          rank: first.rank,
          best_percentage: best.percentage,
        },
      });
    }

    rankedHunts.sort((a, b) => b.score - a.score);
    for (const entry of rankedHunts.slice(0, 3)) {
      strategies.push({ priority: priority++, ...entry.card });
    }
  }

  if (strategies.length < 3 && locationItems.length > 0) {
    const topLoc = locationItems[0];
    strategies.push({
      priority: priority++,
      kind: "map_gathering",
      badge: `Gathering ${topLoc.rank}`,
      title: `Gathering di ${topLoc.location_name}${topLoc.area ? ` Area ${topLoc.area}` : ""} (${topLoc.percentage}%)`,
      summary: `Tersedia di ${locationItems.length} titik gathering map reguler.`,
      actions: ["Pasang Geology Lv 3 jika menambang ore atau bonepile untuk menambah jumlah ambil per titik."],
      rank: topLoc.rank,
      best_percentage: topLoc.percentage,
    });
  }

  if (strategies.length < 3 && questRewards.length > 0) {
    const topQ = questRewards[0];
    strategies.push({
      priority: priority++,
      kind: "quest_reward",
      badge: `${topQ.rank} Quest`,
      title: `${topQ.quest_name} (${topQ.percentage}%)`,
      summary: `${topQ.category} ${topQ.rank} ${topQ.stars ?? ""}* (Grup ${topQ.reward_group}).`,
      actions: [`Total ${questRewards.length} quest tercatat memberikan item ini sebagai reward.`],
      rank: topQ.rank,
      best_percentage: topQ.percentage,
    });
  }

  const tacticalNotes: string[] = tactical ? JSON.parse(tactical.notes_json) : [];

  return {
    item,
    strategies,
    tactical_notes: tacticalNotes,
    melder: isMeldable ? melder : null,
    guiding_lands_gathering: glGathering ?? null,
    monster_rewards: monsterRewards,
    quest_rewards: questRewards,
    location_items: locationItems,
    used_in: {
      charms: usedInCharms,
      weapons: usedInWeapons,
      armors: usedInArmors,
    },
  };
}
