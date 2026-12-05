import type { DatabaseSync } from "node:sqlite";
import { getCharmTree, getWeaponTree, getArmorDetail } from "./craftingService.js";
import { getCompactSourceHint } from "./farmingAdvisor.js";
import { resolveMonsterAura, type MonsterAura } from "./monsterAura.js";

export type WishlistTargetType = "charm" | "weapon" | "armor" | "item";

export interface WishlistTargetRow {
  id: number;
  target_type: WishlistTargetType;
  target_id: string;
  title: string;
  from_level: number | null;
  to_level: number | null;
  created_at: string;
}

export interface AddWishlistInput {
  target_type: WishlistTargetType;
  target_id: string;
  title?: string;
  from_level?: number | null;
  to_level?: number | null;
}

export interface AggregatedMaterial {
  item_id: number;
  item_slug: string;
  item_name: string;
  rarity: number | null;
  required_qty: number;
  owned_qty: number;
  remaining_qty: number;
  source_hint: string;
  for_targets: string[];
}

export interface HuntSessionGroup {
  group_type: "guiding_lands" | "monster_hunt" | "melder_or_other";
  group_title: string;
  detail: string;
  /** Set for monster_hunt groups so the UI can show the monster's portrait. */
  monster_slug?: string;
  monster_aura?: MonsterAura;
  materials: Array<{
    item_id: number;
    item_slug: string;
    item_name: string;
    remaining_qty: number;
    source_hint: string;
  }>;
}

function resolveTargetMaterials(
  gameDb: DatabaseSync,
  target: WishlistTargetRow
): Array<{ item_id: number; item_slug: string; item_name: string; rarity: number | null; qty: number; source_hint: string }> {
  if (target.target_type === "charm") {
    const tree = getCharmTree(gameDb, target.target_id, target.from_level ?? 0, target.to_level ?? undefined);
    if (!tree) return [];
    return tree.bill_of_materials.map((m) => ({
      item_id: m.item_id,
      item_slug: m.item_slug,
      item_name: m.item_name,
      rarity: m.rarity,
      qty: m.total_quantity,
      source_hint: m.source_hint,
    }));
  }

  if (target.target_type === "weapon") {
    const tree = getWeaponTree(gameDb, target.target_id, target.from_level ?? undefined);
    if (!tree) return [];
    return tree.bill_of_materials.map((m) => ({
      item_id: m.item_id,
      item_slug: m.item_slug,
      item_name: m.item_name,
      rarity: m.rarity,
      qty: m.total_quantity,
      source_hint: m.source_hint,
    }));
  }

  if (target.target_type === "armor") {
    const detail = getArmorDetail(gameDb, target.target_id);
    if (!detail) return [];
    return detail.materials.map((m) => ({
      item_id: m.item_id,
      item_slug: m.item_slug,
      item_name: m.item_name,
      rarity: m.rarity,
      qty: m.quantity,
      source_hint: m.source_hint,
    }));
  }

  const isNum = /^\d+$/.test(target.target_id);
  const item = (
    isNum
      ? gameDb.prepare("SELECT id, slug, name, rarity FROM items WHERE id = ?").get(Number(target.target_id))
      : gameDb.prepare("SELECT id, slug, name, rarity FROM items WHERE slug = ?").get(target.target_id)
  ) as { id: number; slug: string; name: string; rarity: number | null } | undefined;

  if (!item) return [];
  return [
    {
      item_id: item.id,
      item_slug: item.slug,
      item_name: item.name,
      rarity: item.rarity,
      qty: Math.max(1, target.to_level ?? 1),
      source_hint: getCompactSourceHint(gameDb, item.id),
    },
  ];
}

function classifyMaterialSession(gameDb: DatabaseSync, itemId: number): {
  key: string;
  group_type: HuntSessionGroup["group_type"];
  group_title: string;
  detail: string;
  monster_slug?: string;
  monster_aura?: MonsterAura;
} {
  const glGather = gameDb
    .prepare("SELECT region, node_type FROM guides.gl_gathering WHERE item_id = ?")
    .get(itemId) as { region: string; node_type: string } | undefined;
  if (glGather) {
    return {
      key: `gl:${glGather.region}`,
      group_type: "guiding_lands",
      group_title: `Guiding Lands: ${glGather.region} Region`,
      detail: "Gabungkan berburu monster dan gathering node dalam satu ekspedisi.",
    };
  }

  const topReward = gameDb
    .prepare(
      `SELECT m.id AS monster_id, m.name AS monster_name, m.slug AS monster_slug, mr.rank, mr.condition, mr.percentage
       FROM monster_rewards mr
       JOIN monsters m ON m.id = mr.monster_id
       WHERE mr.item_id = ?
       ORDER BY mr.percentage DESC
       LIMIT 1`
    )
    .get(itemId) as
    | { monster_id: number; monster_name: string; monster_slug: string; rank: string; condition: string; percentage: number }
    | undefined;

  if (topReward) {
    if (topReward.condition.startsWith("Guiding Lands")) {
      const spawn = gameDb
        .prepare("SELECT region FROM guides.gl_monster_spawns WHERE monster_id = ? LIMIT 1")
        .get(topReward.monster_id) as { region: string } | undefined;
      const region = spawn?.region ?? "Umum";
      return {
        key: `gl:${region}`,
        group_type: "guiding_lands",
        group_title: `Guiding Lands: ${region} Region`,
        detail: "Pasang Geology Lv 1 agar setiap shiny drop monster dapat diambil 2 kali.",
      };
    }

    const ailments = gameDb
      .prepare(
        `SELECT fireblight, waterblight, thunderblight, iceblight, dragonblight, blastblight, poison, effluvia
         FROM monster_ailments WHERE monster_id = ?`
      )
      .get(topReward.monster_id) as Record<string, number | string | null> | undefined;

    return {
      key: `hunt:${topReward.rank}:${topReward.monster_name}`,
      group_type: "monster_hunt",
      monster_slug: topReward.monster_slug,
      monster_aura: resolveMonsterAura(topReward.monster_slug, ailments),
      group_title: `Hunt ${topReward.rank}: ${topReward.monster_name}`,
      detail: `Peluang terbaik ${topReward.percentage}% (${topReward.condition}).`,
    };
  }

  return {
    key: "other:gathering-quest",
    group_type: "melder_or_other",
    group_title: "Quest Reward & Gathering Map Reguler",
    detail: "Bisa diselesaikan melalui quest atau gathering biasa sambil berjalan.",
  };
}

export function getWishlistSummary(gameDb: DatabaseSync, userDb: DatabaseSync) {
  const targets = userDb
    .prepare("SELECT id, target_type, target_id, title, from_level, to_level, created_at FROM wishlist_targets ORDER BY created_at DESC")
    .all() as unknown as WishlistTargetRow[];

  const progressRows = userDb
    .prepare("SELECT item_id, owned_qty FROM wishlist_material_progress")
    .all() as unknown as Array<{ item_id: number; owned_qty: number }>;

  const ownedMap = new Map<number, number>();
  for (const p of progressRows) {
    ownedMap.set(p.item_id, p.owned_qty);
  }

  const matMap = new Map<number, AggregatedMaterial>();

  const enrichedTargets = targets.map((t) => {
    const mats = resolveTargetMaterials(gameDb, t);
    let doneCount = 0;
    for (const m of mats) {
      const owned = ownedMap.get(m.item_id) ?? 0;
      if (owned >= m.qty) doneCount++;

      const existing = matMap.get(m.item_id);
      if (existing) {
        existing.required_qty += m.qty;
        existing.remaining_qty = Math.max(0, existing.required_qty - existing.owned_qty);
        if (!existing.for_targets.includes(t.title)) {
          existing.for_targets.push(t.title);
        }
      } else {
        matMap.set(m.item_id, {
          item_id: m.item_id,
          item_slug: m.item_slug,
          item_name: m.item_name,
          rarity: m.rarity,
          required_qty: m.qty,
          owned_qty: owned,
          remaining_qty: Math.max(0, m.qty - owned),
          source_hint: m.source_hint,
          for_targets: [t.title],
        });
      }
    }

    return {
      ...t,
      material_count: mats.length,
      completed_material_count: doneCount,
    };
  });

  const materials = Array.from(matMap.values()).sort(
    (a, b) => (b.remaining_qty > 0 ? 1 : 0) - (a.remaining_qty > 0 ? 1 : 0) || (b.rarity ?? 0) - (a.rarity ?? 0) || a.item_name.localeCompare(b.item_name)
  );

  const sessionMap = new Map<string, HuntSessionGroup>();
  for (const m of materials) {
    if (m.remaining_qty <= 0) continue;
    const cls = classifyMaterialSession(gameDb, m.item_id);
    const group = sessionMap.get(cls.key);
    const entry = {
      item_id: m.item_id,
      item_slug: m.item_slug,
      item_name: m.item_name,
      remaining_qty: m.remaining_qty,
      source_hint: m.source_hint,
    };
    if (group) {
      group.materials.push(entry);
    } else {
      sessionMap.set(cls.key, {
        group_type: cls.group_type,
        group_title: cls.group_title,
        detail: cls.detail,
        ...(cls.monster_slug ? { monster_slug: cls.monster_slug } : {}),
        ...(cls.monster_aura ? { monster_aura: cls.monster_aura } : {}),
        materials: [entry],
      });
    }
  }

  const huntPlan = Array.from(sessionMap.values()).sort((a, b) => b.materials.length - a.materials.length);

  return {
    targets: enrichedTargets,
    materials,
    hunt_plan: huntPlan,
  };
}

export function addWishlistTarget(gameDb: DatabaseSync, userDb: DatabaseSync, input: AddWishlistInput) {
  let title = input.title?.trim();
  if (!title) {
    if (input.target_type === "charm") {
      const tree = getCharmTree(gameDb, input.target_id, input.from_level ?? 0, input.to_level ?? undefined);
      title = tree
        ? `${tree.family_name} (Lv ${tree.selected_range.from_level} -> Lv ${tree.selected_range.to_level})`
        : input.target_id;
    } else if (input.target_type === "weapon") {
      const tree = getWeaponTree(gameDb, input.target_id, input.from_level ?? undefined);
      title = tree ? `${tree.weapon.name} (${tree.weapon.weapon_type})` : input.target_id;
    } else if (input.target_type === "armor") {
      const detail = getArmorDetail(gameDb, input.target_id);
      title = detail ? String(detail.armor.name) : input.target_id;
    } else {
      const item = gameDb.prepare("SELECT name FROM items WHERE slug = ? OR id = ?").get(input.target_id, input.target_id) as
        | { name: string }
        | undefined;
      title = item ? `${item.name} x${Math.max(1, input.to_level ?? 1)}` : input.target_id;
    }
  }

  const res = userDb
    .prepare(
      `INSERT INTO wishlist_targets (target_type, target_id, title, from_level, to_level)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(input.target_type, input.target_id, title, input.from_level ?? null, input.to_level ?? null);

  return { id: Number(res.lastInsertRowid), title };
}

export function removeWishlistTarget(userDb: DatabaseSync, id: number): boolean {
  const res = userDb.prepare("DELETE FROM wishlist_targets WHERE id = ?").run(id);
  return res.changes > 0;
}

export function setMaterialOwnedQty(userDb: DatabaseSync, itemId: number, ownedQty: number) {
  const clamped = Math.max(0, Math.min(999, Math.floor(ownedQty)));
  userDb
    .prepare(
      `INSERT INTO wishlist_material_progress (item_id, owned_qty, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(item_id) DO UPDATE SET owned_qty = excluded.owned_qty, updated_at = datetime('now')`
    )
    .run(itemId, clamped);

  return { item_id: itemId, owned_qty: clamped };
}
