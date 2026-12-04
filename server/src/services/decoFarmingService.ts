import type { DatabaseSync } from "node:sqlite";

// Decoration farming guide: per-jewel odds per feystone or Melding Ticket, purple investigation
// groups, and quests whose rewards contain feystones or tickets.

function readMeta<T>(gameDb: DatabaseSync, key: string, fallback: T): T {
  const row = gameDb.prepare("SELECT value_json FROM guides.guide_meta WHERE key = ?").get(key) as
    | { value_json: string }
    | undefined;
  return row ? (JSON.parse(row.value_json) as T) : fallback;
}

interface QuestRow {
  quest_id: number;
  name: string;
  category: string;
  rank: string;
  stars: number | null;
  guaranteed_json: string;
  rolls_json: string;
  rarity_guaranteed_json: string;
  rarity_roll_json: string;
  score: number;
}

type QtyItem = { item: string; qty: number };
type RollItem = QtyItem & { group: string; pct: number };

function mapQuest(q: QuestRow) {
  return {
    quest_id: q.quest_id,
    name: q.name,
    category: q.category,
    rank: q.rank,
    stars: q.stars,
    guaranteed: JSON.parse(q.guaranteed_json) as QtyItem[],
    rolls: JSON.parse(q.rolls_json) as RollItem[],
    rarity_guaranteed: JSON.parse(q.rarity_guaranteed_json) as Record<string, number>,
    rarity_roll: JSON.parse(q.rarity_roll_json) as Record<string, number>,
  };
}

// Chance (percent) that `qty` items, each turning into this jewel with probability p percent, give at least one.
function atLeastOne(pPct: number, qty: number): number {
  return (1 - Math.pow(1 - pPct / 100, qty)) * 100;
}

const round = (v: number, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

export function getDecoFarming(gameDb: DatabaseSync, decoSlug?: string | null) {
  const feystones = (
    gameDb
      .prepare(
        "SELECT name, item_slug, kind, rank, rates_json, published_json, total, complete, note FROM guides.deco_feystones ORDER BY sort_order",
      )
      .all() as unknown as Array<{
      name: string;
      item_slug: string;
      kind: "feystone" | "ticket";
      rank: string;
      rates_json: string;
      published_json: string | null;
      total: number;
      complete: number;
      note: string | null;
    }>
  ).map((f) => ({
    name: f.name,
    item_slug: f.item_slug,
    kind: f.kind,
    rank: f.rank,
    rates: JSON.parse(f.rates_json) as Record<string, number>,
    published: f.published_json ? (JSON.parse(f.published_json) as Record<string, number>) : null,
    total: f.total,
    complete: f.complete === 1,
    note: f.note,
  }));

  const groups = (
    gameDb.prepare("SELECT * FROM guides.deco_invest_groups ORDER BY sort_order").all() as unknown as Array<{
      id: string;
      rank: string;
      odds_json: string;
      rarity_chance_json: string;
      monsters_json: string;
    }>
  ).map((g) => {
    const odds = JSON.parse(g.odds_json) as Record<string, number>;
    return {
      id: g.id,
      rank: g.rank,
      odds,
      feystone_total: Object.values(odds).reduce((a, b) => a + b, 0),
      rarity_chance: JSON.parse(g.rarity_chance_json) as Record<string, number>,
      monsters: JSON.parse(g.monsters_json) as Array<{ name: string; slug: string }>,
    };
  });

  const phases = (
    gameDb
      .prepare("SELECT stage, title, points_json, group_ids_json FROM guides.deco_phases ORDER BY sort_order")
      .all() as unknown as Array<{ stage: string; title: string; points_json: string; group_ids_json: string }>
  ).map((p) => ({
    stage: p.stage,
    title: p.title,
    points: JSON.parse(p.points_json) as string[],
    group_ids: JSON.parse(p.group_ids_json) as string[],
  }));

  const questRows = gameDb.prepare("SELECT * FROM guides.deco_quests ORDER BY score DESC, name").all() as unknown as QuestRow[];
  const topQuests = (rank: string, limit: number) =>
    questRows.filter((q) => q.rank === rank && q.score > 0).slice(0, limit).map(mapQuest);
  const ticketNames = new Set(feystones.filter((f) => f.kind === "ticket").map((f) => f.name));
  const ticketQuests = questRows
    .map(mapQuest)
    .filter((q) => [...q.guaranteed, ...q.rolls].some((r) => ticketNames.has(r.item)));

  const decorations_index = gameDb
    .prepare("SELECT slug, name, rarity, slot FROM decorations ORDER BY name")
    .all() as unknown as Array<{ slug: string; name: string; rarity: number; slot: number }>;

  let decoration: null | Record<string, unknown> = null;
  if (decoSlug) {
    const d = gameDb
      .prepare("SELECT slug, name, slot, rarity, skill1_name, skill1_level, skill2_name, skill2_level FROM decorations WHERE slug = ?")
      .get(decoSlug) as
      | {
          slug: string;
          name: string;
          slot: number;
          rarity: number;
          skill1_name: string;
          skill1_level: number;
          skill2_name: string | null;
          skill2_level: number | null;
        }
      | undefined;
    if (!d) return null;

    const oddsRows = gameDb
      .prepare("SELECT source, pct FROM guides.deco_jewel_odds WHERE deco_slug = ?")
      .all(d.slug) as unknown as Array<{ source: string; pct: number }>;
    const odds = new Map(oddsRows.map((o) => [o.source, o.pct]));
    const kindOf = new Map(feystones.map((f) => [f.name, f.kind]));
    const order = new Map(feystones.map((f, i) => [f.name, i]));
    const note = gameDb.prepare("SELECT data_source, note FROM guides.deco_jewel_notes WHERE deco_slug = ?").get(d.slug) as
      | { data_source: string; note: string | null }
      | undefined;

    const invest = groups
      .map((g) => ({
        group_id: g.id,
        rank: g.rank,
        chance: round(Object.entries(g.odds).reduce((acc, [f, pct]) => acc + (pct / 100) * (odds.get(f) ?? 0), 0)),
      }))
      .filter((x) => x.chance > 0)
      .sort((a, b) => b.chance - a.chance);

    const quests = questRows
      .map((q) => {
        const m = mapQuest(q);
        const guaranteed = 100 - m.guaranteed.reduce((acc, g) => acc * (1 - atLeastOne(odds.get(g.item) ?? 0, g.qty) / 100), 1) * 100;
        const perRoll = m.rolls.reduce((acc, r) => acc + (r.pct / 100) * atLeastOne(odds.get(r.item) ?? 0, r.qty), 0);
        return { quest_id: m.quest_id, name: m.name, category: m.category, rank: m.rank, stars: m.stars, guaranteed: round(guaranteed), per_roll: round(perRoll, 4) };
      })
      .filter((q) => q.guaranteed > 0 || q.per_roll > 0)
      .sort((a, b) => b.guaranteed - a.guaranteed || b.per_roll - a.per_roll)
      .slice(0, 8);

    decoration = {
      slug: d.slug,
      name: d.name,
      slot: d.slot,
      rarity: d.rarity,
      skills: [
        { name: d.skill1_name, level: d.skill1_level },
        ...(d.skill2_name ? [{ name: d.skill2_name, level: d.skill2_level ?? 1 }] : []),
      ],
      same_rarity_count: decorations_index.filter((x) => x.rarity === d.rarity).length,
      data_source: note?.data_source ?? "none",
      note: note?.note ?? null,
      odds: oddsRows
        .map((o) => ({ source: o.source, kind: kindOf.get(o.source) ?? "feystone", pct: o.pct }))
        .sort((a, b) => (order.get(a.source) ?? 99) - (order.get(b.source) ?? 99)),
      invest,
      quests,
    };
  }

  return {
    feystones,
    groups,
    phases,
    quests: { MR: topQuests("MR", 10), HR: topQuests("HR", 6), tickets: ticketQuests },
    quest_notes: readMeta<{ notes: Record<string, string>; source: string | null }>(gameDb, "deco_quest_notes", { notes: {}, source: null }),
    melder_tips: readMeta<string[]>(gameDb, "deco_melder_tips", []),
    steamworks: readMeta<{ points?: string[]; source?: string }>(gameDb, "deco_steamworks", {}),
    conflicts: readMeta<Array<{ feystone: string; published: Record<string, number>; derived: Record<string, number> }>>(
      gameDb,
      "deco_conflicts",
      [],
    ),
    not_in_game_db: readMeta<Array<{ name: string; rarity: number; note: string }>>(gameDb, "deco_not_in_game_db", []),
    sources: readMeta<string[]>(gameDb, "deco_sources", []),
    decorations_index,
    decoration,
  };
}
