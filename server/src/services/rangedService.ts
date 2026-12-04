import type { DatabaseSync } from "node:sqlite";

// Bowgun ammo tables and bow coatings, imported from MHWorldData into game.db.

export interface AmmoRow {
  ammo: string;
  level: number;
  clip: number;
  rapid: boolean;
  recoil: number | null;
  reload: string | null;
}

export interface RangedProfile {
  kind: "bowgun" | "bow";
  deviation: number | null;
  special_ammo: string | null;
  ammo: AmmoRow[];
  coatings: string[];
}

const COATINGS = ["close", "power", "paralysis", "poison", "sleep", "blast"] as const;

export function getRangedProfile(gameDb: DatabaseSync, weaponId: number): RangedProfile | null {
  const w = gameDb.prepare("SELECT weapon_type, ammo_config FROM weapons WHERE id = ?").get(weaponId) as
    | { weapon_type: string; ammo_config: string | null }
    | undefined;
  if (!w) return null;
  if (w.weapon_type === "bow") {
    const row = gameDb.prepare("SELECT * FROM weapon_bow_coatings WHERE weapon_id = ?").get(weaponId) as
      | Record<string, number>
      | undefined;
    return {
      kind: "bow",
      deviation: null,
      special_ammo: null,
      ammo: [],
      coatings: row ? COATINGS.filter((c) => row[c] === 1) : [],
    };
  }
  if ((w.weapon_type !== "light-bowgun" && w.weapon_type !== "heavy-bowgun") || !w.ammo_config) return null;
  const meta = gameDb
    .prepare("SELECT deviation, special FROM weapon_ammo_meta WHERE ammo_config = ?")
    .get(w.ammo_config) as { deviation: number | null; special: string | null } | undefined;
  const ammo = (
    gameDb
      .prepare("SELECT ammo, level, clip, rapid, recoil, reload FROM weapon_ammo WHERE ammo_config = ? ORDER BY sort_order")
      .all(w.ammo_config) as unknown as Array<{
      ammo: string;
      level: number;
      clip: number;
      rapid: number;
      recoil: number | null;
      reload: string | null;
    }>
  ).map((a) => ({ ...a, rapid: a.rapid === 1 }));
  return { kind: "bowgun", deviation: meta?.deviation ?? null, special_ammo: meta?.special ?? null, ammo, coatings: [] };
}
