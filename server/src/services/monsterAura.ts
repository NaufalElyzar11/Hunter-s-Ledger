export type MonsterAura = "fire" | "ice" | "thunder" | "water" | "dragon" | "blast" | "effluvia" | "poison";

export interface AilmentFlags {
  fireblight?: number | string | null;
  waterblight?: number | string | null;
  thunderblight?: number | string | null;
  iceblight?: number | string | null;
  dragonblight?: number | string | null;
  blastblight?: number | string | null;
  poison?: number | string | null;
  effluvia?: number | string | null;
}

const SLUG_OVERRIDES: Record<string, MonsterAura> = {
  "raging-brachydios": "blast",
  "furious-rajang": "thunder",
  "safi-jiiva": "dragon",
  "alatreon": "dragon",
};

/** Maps a monster's signature blight/ailment to an atmospheric portrait aura. */
export function resolveMonsterAura(slug: string, ailments: AilmentFlags | null | undefined): MonsterAura {
  if (SLUG_OVERRIDES[slug]) return SLUG_OVERRIDES[slug];
  if (!ailments) return "fire";
  if (Number(ailments.effluvia) === 1) return "effluvia";
  if (Number(ailments.iceblight) === 1) return "ice";
  if (Number(ailments.thunderblight) === 1) return "thunder";
  if (Number(ailments.waterblight) === 1) return "water";
  if (Number(ailments.dragonblight) === 1) return "dragon";
  if (Number(ailments.blastblight) === 1) return "blast";
  if (Number(ailments.fireblight) === 1) return "fire";
  if (Number(ailments.poison) === 1) return "poison";
  return "fire";
}
