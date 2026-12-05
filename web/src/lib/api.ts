export type ControlScheme = "xbox" | "ps" | "pc";

export type MonsterAura = "fire" | "ice" | "thunder" | "water" | "dragon" | "blast" | "effluvia" | "poison";

export interface WeaponSharpness {
  maxed: number;
  red: number;
  orange: number;
  yellow: number;
  green: number;
  blue: number;
  white: number;
  purple: number;
}

export interface UserProfile {
  hunter_mr: number;
  hunter_hr: number;
  control_scheme: ControlScheme;
  updated_at: string;
}

export interface HealthResponse {
  app: string;
  status: string;
  counts: {
    items: number;
    monsters: number;
    charms: number;
    weapons: number;
    armors: number;
    quests: number;
  };
  guide_counts?: {
    unlock_chains: number;
    canteen_ingredients: number;
    gl_spawn_rows: number;
  };
  lan_urls: string[];
  lan_interfaces?: Array<{ url: string; name: string; virtual: boolean }>;
  profile: UserProfile;
}

export interface SearchHit {
  entity_type: string;
  entity_id: number | string;
  slug: string;
  rank_tag: string;
  title: string;
  subtitle: string;
}

export interface SearchResponse {
  query: string;
  took_ms: number;
  results: SearchHit[];
}

export interface StrategyCard {
  priority: number;
  kind: string;
  badge: string;
  title: string;
  summary: string;
  actions: string[];
  monster_slug?: string;
  rank?: string;
  best_percentage?: number;
}

export interface ItemFarmingPlan {
  item: {
    id: number;
    slug: string;
    name: string;
    description: string;
    category: string;
    rarity: number | null;
    sell_price: number | null;
  };
  strategies: StrategyCard[];
  tactical_notes: string[];
  melder: {
    ticket_name: string;
    ticket_qty: number;
    rank_tier: string;
    how_to_get_ticket: string;
  } | null;
  guiding_lands_gathering: {
    region: string;
    node_type: string;
    node_tier: string;
    tip: string;
  } | null;
  monster_rewards: Array<{
    monster_id: number;
    monster_slug: string;
    monster_name: string;
    rank: string;
    condition: string;
    stack: number;
    percentage: number;
  }>;
  quest_rewards: Array<{
    quest_id: number;
    quest_name: string;
    category: string;
    rank: string;
    stars: number | null;
    reward_group: string;
    stack: number;
    percentage: number;
  }>;
  location_items: Array<{
    location_name: string;
    area: number | null;
    rank: string;
    stack: number;
    percentage: number;
  }>;
  used_in: {
    charms: Array<{ id: number; slug: string; name: string; quantity: number }>;
    weapons: Array<{ id: number; slug: string; name: string; weapon_type: string; quantity: number }>;
    armors: Array<{ id: number; slug: string; name: string; armor_type: string; quantity: number }>;
  };
}

export interface CharmTreeResponse {
  root_id: number;
  root_slug: string;
  requested_slug: string;
  family_name: string;
  max_level: number;
  selected_range: { from_level: number; to_level: number };
  levels: Array<{
    id: number;
    slug: string;
    name: string;
    rarity: number | null;
    level_index: number;
    in_selected_range: boolean;
    skills: Array<{ skill_name: string; level: number }>;
    materials: Array<{
      item_id: number;
      item_slug: string;
      item_name: string;
      rarity: number | null;
      recipe_type: string;
      quantity: number;
      source_hint: string;
    }>;
  }>;
  bill_of_materials: Array<{
    item_id: number;
    item_slug: string;
    item_name: string;
    rarity: number | null;
    total_quantity: number;
    needed_at_levels: number[];
    source_hint: string;
  }>;
}

export interface WeaponTreeResponse {
  weapon: {
    id: number;
    slug: string;
    name: string;
    weapon_type: string;
    rarity: number | null;
    attack: number | null;
    affinity: number | null;
    defense: number | null;
    element_hidden: number;
    element1: string;
    element1_attack: number | null;
    elderseal: string;
    slot_1: number;
    slot_2: number;
    slot_3: number;
    phial: string;
    shelling: string;
    shelling_level: number | null;
    skill_name: string;
  };
  sharpness: WeaponSharpness[];
  ranged: RangedProfile | null;
  selected_from_step: number;
  steps: Array<{
    step_number: number;
    id: number;
    slug: string;
    name: string;
    rarity: number | null;
    attack: number | null;
    included_in_bom: boolean;
    can_direct_craft: boolean;
    create_materials: Array<{ item_id: number; item_slug: string; item_name: string; quantity: number; source_hint: string }>;
    upgrade_materials: Array<{ item_id: number; item_slug: string; item_name: string; quantity: number; source_hint: string }>;
  }>;
  next_upgrades: Array<{ id: number; slug: string; name: string; rarity: number | null; attack: number | null }>;
  bill_of_materials: Array<{
    item_id: number;
    item_slug: string;
    item_name: string;
    rarity: number | null;
    total_quantity: number;
    needed_at_steps: string[];
    source_hint: string;
  }>;
}

export interface ArmorDetailResponse {
  armor: {
    id: number;
    slug: string;
    name: string;
    armorset_name: string;
    rank: string;
    rarity: number | null;
    armor_type: string;
    slot_1: number;
    slot_2: number;
    slot_3: number;
    defense_base: number | null;
    defense_max: number | null;
    defense_fire: number;
    defense_water: number;
    defense_thunder: number;
    defense_ice: number;
    defense_dragon: number;
  };
  skills: Array<{ skill_name: string; level: number }>;
  materials: Array<{
    item_id: number;
    item_slug: string;
    item_name: string;
    rarity: number | null;
    quantity: number;
    source_hint: string;
  }>;
  set_pieces: Array<{ id: number; slug: string; name: string; armor_type: string; slot_1: number; slot_2: number; slot_3: number }>;
}

export interface MonsterDetailResponse {
  monster: {
    id: number;
    slug: string;
    name: string;
    description: string;
    ecology: string;
    size: string;
    pitfall_trap: number;
    shock_trap: number;
    vine_trap: number;
    capturable: boolean;
    aura?: MonsterAura;
  };
  weaknesses: Array<{
    form: string;
    alt_description: string;
    fire: number | null;
    water: number | null;
    thunder: number | null;
    ice: number | null;
    dragon: number | null;
    poison: number | null;
    sleep: number | null;
    paralysis: number | null;
    blast: number | null;
    stun: number | null;
  }>;
  ailments: Record<string, string | number | null> | null;
  breaks: Array<{ part_name: string; flinch: number | null; wound: number | null; sever: number | null; extract: string }>;
  habitats: Array<{ location_name: string; start_area: string; move_area: string; rest_area: string }>;
  guiding_lands: Array<{
    region: string;
    normal_min_level: number | null;
    tempered_min_level: number | null;
    normal_levels: number[];
    tempered_levels: number[];
  }>;
  hitzone_phases: Array<{
    phase: string;
    parts: Array<{
      part_name: string;
      cut: number | null;
      cut_tenderized: number | null;
      cut_wex: boolean;
      cut_tend_wex: boolean;
      impact: number | null;
      impact_tenderized: number | null;
      impact_wex: boolean;
      impact_tend_wex: boolean;
      shot: number | null;
      shot_tenderized: number | null;
      shot_wex: boolean;
      shot_tend_wex: boolean;
      fire: number | null;
      water: number | null;
      thunder: number | null;
      ice: number | null;
      dragon: number | null;
      ko: number | null;
    }>;
  }>;
  notable_drops: Array<{ id: number; slug: string; name: string; rarity: number | null; rank: string; max_percentage: number }>;
}

export interface WishlistSummaryResponse {
  targets: Array<{
    id: number;
    target_type: "charm" | "weapon" | "armor" | "item";
    target_id: string;
    title: string;
    from_level: number | null;
    to_level: number | null;
    material_count: number;
    completed_material_count: number;
  }>;
  materials: Array<{
    item_id: number;
    item_slug: string;
    item_name: string;
    rarity: number | null;
    required_qty: number;
    owned_qty: number;
    remaining_qty: number;
    source_hint: string;
    for_targets: string[];
  }>;
  hunt_plan: Array<{
    group_type: "guiding_lands" | "monster_hunt" | "melder_or_other";
    group_title: string;
    detail: string;
    monster_slug?: string;
    monster_aura?: MonsterAura;
    materials: Array<{
      item_id: number;
      item_slug: string;
      item_name: string;
      remaining_qty: number;
      source_hint: string;
    }>;
  }>;
}

export interface QuestMeta {
  id: number;
  slug: string;
  name: string;
  category: string;
  rank: string;
  stars: number | null;
  location: string;
  objective_monsters: Array<{ name: string; slug: string }>;
}

export type StepStatus = "done" | "next" | "locked";

export interface UnlockStep {
  step_id: string;
  order: number;
  kind: string;
  title: string;
  detail: string;
  milestone: string;
  depends_on: string[];
  items: Array<{ item_id: number; item_slug: string; item_name: string; qty: number }>;
  quest: QuestMeta | null;
  completed: boolean;
  status: StepStatus;
}

export interface UnlockChain {
  id: string;
  category: string;
  title: string;
  reward_name: string;
  summary: string;
  availability_note: string;
  tool: { id: number; slug: string; name: string; description: string; tool_type: string } | null;
  steps: UnlockStep[];
  completed_count: number;
  total_steps: number;
  next_step_ids: string[];
}

export interface UnlockOverviewResponse {
  general_note: string;
  summary: { chains: number; chains_completed: number; steps_total: number; steps_completed: number };
  chains: UnlockChain[];
}

export interface CanteenIngredient {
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

export interface CanteenGroup {
  key: string;
  label: string;
  drink_only: boolean;
  ingredient_total: number;
  unlocked_count: number;
  skills: Array<{ name: string; tier: number; effect: string }>;
}

export interface CanteenOverviewResponse {
  meal_rules: string[];
  meal_slots: number;
  summary: { total: number; unlocked: number };
  groups: CanteenGroup[];
  ingredients: CanteenIngredient[];
}

export interface PlatterPlanResponse {
  meal_slots: number;
  requested: Array<{ name: string; group_key: string; tier: number }>;
  total_required: number;
  fits: boolean;
  ready: boolean;
  free_slots: number;
  picks: Array<{
    skill: { name: string; group_key: string; tier: number; effect: string };
    group_label: string;
    drink_only: boolean;
    ingredients: Array<{ id: string; name: string; food_type: string }>;
    missing_count: number;
    unlock_next: Array<{ id: string; name: string; food_type: string; unlock: CanteenIngredient["unlock"] }>;
    ready: boolean;
  }>;
  stat_bonus: {
    attack: "S" | "M" | "L" | null;
    defense: "S" | "M" | "L" | null;
    elemental_res: "S" | "M" | "L" | null;
    counts: Record<string, number>;
  };
  warnings: string[];
}

export type GlRegionName = "Forest" | "Wildspire" | "Coral" | "Rotted" | "Volcanic" | "Tundra";

export interface GlSpawnMonster {
  name: string;
  slug: string;
  tempered: boolean;
  freq: number;
}

export interface GuidingLandsOverviewResponse {
  regions: Array<{
    region: GlRegionName;
    label: string;
    unlock_quest: string;
    unlock_note: string;
    unlocked_in_progress: boolean;
    current_level: number;
    exclusive_monsters: Array<{ name: string; slug: string }>;
    spawn_levels: Array<{ level: number; monsters: GlSpawnMonster[] }>;
  }>;
  level_caps: Array<{ max_level: number; quest_name: string; note: string; done: boolean }>;
  max_region_level: number;
  max_region_level_from_progress: boolean;
  total_cap: number;
  total_cap_is_default: boolean;
  default_total_cap: number;
  total_cap_note: string;
  current_total: number;
  leveling_tips: string[];
  augments: {
    weapon_slots: Array<{ rarity: number; default_slots: number }>;
    weapon_level1_costs: Array<{ augment: string; level1_cost: number; effect: string }>;
    weapon_recipes: WeaponAugmentRecipe[];
    weapon_conflicts: string[];
    weapon_notes: string[];
    armor_recipes: Array<{
      rarity: number;
      zenny: number;
      materials: Array<{ item_id: number; item_slug: string; item_name: string; qty: number }>;
    }>;
  };
}

export interface WeaponAugmentRecipe {
  rarity: number;
  augment: string;
  level: number;
  slot_cost: number | null;
  slots_added: number | null;
  research_points: number | null;
  materials: Array<{ item_id: number; item_slug: string; item_name: string; qty: number }>;
}

export interface GlPlanSource {
  region: GlRegionName;
  min_level: number;
  source: "gathering" | "monster";
  label: string;
  monster_slug?: string;
  tempered?: boolean;
  percentage?: number;
}

export interface GuidingLandsPlanResponse {
  materials: Array<{
    item_id: number;
    item_slug: string;
    item_name: string;
    remaining_qty: number;
    options: GlPlanSource[];
    best: GlPlanSource | null;
  }>;
  regions: Array<{
    region: GlRegionName;
    required_level: number;
    current_level: number;
    meets: boolean;
    above_progress_cap: boolean;
    materials: string[];
  }>;
  planned_minimum_total: number;
  total_cap: number;
  fits_cap: boolean;
  max_region_level: number;
}

// Fase 3: Build Explorer (F3) + Weapon Playbook (F5).
export interface RangedProfile {
  kind: "bowgun" | "bow";
  deviation: number | null;
  special_ammo: string | null;
  ammo: Array<{ ammo: string; level: number; clip: number; rapid: boolean; recoil: number | null; reload: string | null }>;
  coatings: string[];
}

export interface KeyLabel {
  key: string;
  label: string;
}

export interface BuildVariant {
  decorations: Array<{ deco_slug: string; deco_name: string; slot: number; count: number }>;
  skills: Array<{ skill_name: string; level: number; cap: number; raw: number }>;
  slots_total: number[];
  slots_free: number[];
}

export interface BuildDetail {
  id: string;
  weapon_type: string;
  stage: string;
  contexts: string[];
  title: string;
  archetype: { id: string; name: string } | null;
  weapon: {
    slug: string;
    name: string;
    rarity: number | null;
    attack: number | null;
    affinity: number | null;
    element: string | null;
    element_attack: number | null;
    element_hidden: boolean;
    slots: number[];
    phial: string | null;
    shelling: string | null;
    kinsect_bonus: string | null;
    sharpness?: WeaponSharpness | null;
    ranged: RangedProfile | null;
  };
  focus_ammo: { ammo: string; level: number } | null;
  coating: string | null;
  armor: Array<{ part: string; armor_slug: string; armor_name: string }>;
  charm: { slug: string; name: string | null } | null;
  loadout: { id: string; label: string; notes: string };
  tools: Array<{ name: string; unlock_chain_id: string | null }>;
  set_bonuses: Array<{ bonus: string; skill: string; pieces: number; required: number; active: boolean }>;
  why: string[];
  meta: BuildVariant;
  budget: BuildVariant;
}

export interface BuildCatalogResponse {
  stages: KeyLabel[];
  contexts: KeyLabel[];
  weapon_types: Array<KeyLabel & { build_count: number; has_playbook: boolean; stages_covered: string[] }>;
  matchups: Array<{
    id: string;
    title: string;
    skill: string;
    level: number;
    note: string;
    monsters: Array<{ name: string; slug: string | null }>;
    decorations: Array<{ deco_slug: string; deco_name: string; slot: number; count: number }>;
  }>;
}

export interface BuildListResponse {
  weapon_type: string;
  progression: Array<{ stage: string; stage_label: string; build_id: string; weapon: BuildDetail["weapon"] }>;
  builds: BuildDetail[];
  total_for_weapon: number;
}

export interface ComboStep {
  tokens: string[];
  mode: "press" | "hold" | "release";
  move: string;
}

export interface PlaybookArchetype {
  id: string;
  name: string;
  summary: string;
  position: string;
  commitment: string;
  defense: string[];
  core_mechanic: string;
  skills_required: Array<{ skill_name: string; level: number; reason: string; skill_slug: string | null }>;
  skills_comfort: Array<{ skill_name: string; level: number; reason: string; skill_slug: string | null }>;
  combos: Array<{ situation: string; name: string; note: string; steps: ComboStep[] }>;
  builds: Array<{ id: string; title: string; stage: string }>;
}

export interface PlaybookResponse {
  weapon_type: string;
  label: string;
  summary: string;
  clutch: { weight: string; tenderize_hits: number; note: string };
  archetypes: PlaybookArchetype[];
  control_tokens: Array<{ token: string; xbox: string; ps: string; pc: string }>;
  controls_note: string;
  controls_sources: string[];
}

export interface DecoQuest {
  quest_id: number;
  name: string;
  category: string;
  rank: string;
  stars: number | null;
  guaranteed: Array<{ item: string; qty: number }>;
  rolls: Array<{ group: string; item: string; qty: number; pct: number }>;
  rarity_guaranteed: Record<string, number>;
  rarity_roll: Record<string, number>;
}

export interface DecoFarmingResponse {
  feystones: Array<{
    name: string;
    item_slug: string;
    kind: "feystone" | "ticket";
    rank: string;
    rates: Record<string, number>;
    published: Record<string, number> | null;
    total: number;
    complete: boolean;
    note: string | null;
  }>;
  groups: Array<{
    id: string;
    rank: string;
    odds: Record<string, number>;
    feystone_total: number;
    rarity_chance: Record<string, number>;
    monsters: Array<{ name: string; slug: string }>;
  }>;
  phases: Array<{ stage: string; title: string; points: string[]; group_ids: string[] }>;
  quests: { MR: DecoQuest[]; HR: DecoQuest[]; tickets: DecoQuest[] };
  quest_notes: { notes: Record<string, string>; source: string | null };
  melder_tips: string[];
  steamworks: { points?: string[]; source?: string };
  conflicts: Array<{ feystone: string; published: Record<string, number>; derived: Record<string, number> }>;
  not_in_game_db: Array<{ name: string; rarity: number; note: string }>;
  sources: string[];
  decorations_index: Array<{ slug: string; name: string; rarity: number; slot: number }>;
  decoration: null | {
    slug: string;
    name: string;
    slot: number;
    rarity: number;
    skills: Array<{ name: string; level: number }>;
    same_rarity_count: number;
    data_source: string;
    note: string | null;
    odds: Array<{ source: string; kind: "feystone" | "ticket"; pct: number }>;
    invest: Array<{ group_id: string; rank: string; chance: number }>;
    quests: Array<{ quest_id: number; name: string; category: string; rank: string; stars: number | null; guaranteed: number; per_roll: number }>;
  };
}

export interface CalcSkillLevel {
  level: number;
  attack: number;
  affinity: number;
  affinity_wound: number;
  crit_bonus: number | null;
  description: string;
}

export interface CalcReferenceResponse {
  crit: { positive_bonus_pct: number; negative_penalty_pct: number };
  conditions: Record<string, string>;
  sources: string[];
  reference_note: string;
  weapon_classes: Array<{ key: string; label: string; multiplier: number }>;
  skills: Array<{ name: string; slug: string; condition: string; label: string; max_level: number; levels: CalcSkillLevel[] }>;
  reference: Array<{ skill: string; slug: string; levels: Array<{ level: number; description: string }> }>;
}

export interface CalcWeapon {
  slug: string;
  name: string;
  weapon_type: string;
  rarity: number | null;
  attack: number;
  affinity: number;
}

export interface BackupFile {
  format: string;
  version: number;
  exported_at: string;
  tables: Record<string, Array<Record<string, string | number | null>>>;
}

export interface PlaybookIndexResponse {
  weapons: Array<KeyLabel & { available: boolean; summary: string | null; archetypes: Array<{ id: string; name: string }> }>;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Permintaan gagal (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getHealth: () => fetchJson<HealthResponse>("/api/health"),
  search: (q: string, type?: string) => {
    const params = new URLSearchParams({ q });
    if (type) params.set("type", type);
    return fetchJson<SearchResponse>(`/api/search?${params.toString()}`);
  },
  browseMaterials: (q = "", rank = "") => {
    const params = new URLSearchParams({ q, rank });
    return fetchJson<{ items: Array<{ id: number; slug: string; name: string; rarity: number | null; description: string }> }>(
      `/api/browse/materials?${params.toString()}`
    );
  },
  browseCharms: (q = "") => {
    const params = new URLSearchParams({ q });
    return fetchJson<{ items: Array<{ id: number; slug: string; name: string; rarity: number | null; skills_summary: string; max_levels: number }> }>(
      `/api/browse/charms?${params.toString()}`
    );
  },
  browseWeapons: (weaponType = "", q = "", rank = "") => {
    const params = new URLSearchParams({ weapon_type: weaponType, q, rank });
    return fetchJson<{
      items: Array<{
        id: number;
        slug: string;
        name: string;
        weapon_type: string;
        rarity: number | null;
        attack: number | null;
        affinity: number | null;
        element1: string;
        element1_attack: number | null;
        shelling: string;
        shelling_level: number | null;
      }>;
    }>(`/api/browse/weapons?${params.toString()}`);
  },
  browseArmors: (rank = "", armorType = "", q = "") => {
    const params = new URLSearchParams({ rank, armor_type: armorType, q });
    return fetchJson<{
      items: Array<{
        id: number;
        slug: string;
        name: string;
        armorset_name: string;
        rank: string;
        rarity: number | null;
        armor_type: string;
        slot_1: number;
        slot_2: number;
        slot_3: number;
        defense_base: number | null;
        skills_summary: string;
      }>;
    }>(`/api/browse/armors?${params.toString()}`);
  },
  browseMonsters: (size = "large", q = "") => {
    const params = new URLSearchParams({ size, q });
    return fetchJson<{
      items: Array<{
        id: number;
        slug: string;
        name: string;
        ecology: string;
        size: string;
        pitfall_trap: number;
        shock_trap: number;
        fire: number | null;
        water: number | null;
        thunder: number | null;
        ice: number | null;
        dragon: number | null;
        aura?: MonsterAura;
      }>;
    }>(`/api/browse/monsters?${params.toString()}`);
  },
  getItemFarmingPlan: (idOrSlug: string) => fetchJson<ItemFarmingPlan>(`/api/items/${encodeURIComponent(idOrSlug)}/farming-plan`),
  getCharmTree: (idOrSlug: string, from?: number, to?: number) => {
    const params = new URLSearchParams();
    if (from !== undefined) params.set("from", String(from));
    if (to !== undefined) params.set("to", String(to));
    const qs = params.toString();
    return fetchJson<CharmTreeResponse>(`/api/charms/${encodeURIComponent(idOrSlug)}/tree${qs ? `?${qs}` : ""}`);
  },
  getWeaponTree: (idOrSlug: string, from?: number) => {
    const qs = from !== undefined ? `?from=${from}` : "";
    return fetchJson<WeaponTreeResponse>(`/api/weapons/${encodeURIComponent(idOrSlug)}/tree${qs}`);
  },
  getArmorDetail: (idOrSlug: string) => fetchJson<ArmorDetailResponse>(`/api/armors/${encodeURIComponent(idOrSlug)}`),
  getMonsterDetail: (idOrSlug: string) => fetchJson<MonsterDetailResponse>(`/api/monsters/${encodeURIComponent(idOrSlug)}`),
  updateProfile: (patch: Partial<Pick<UserProfile, "hunter_mr" | "hunter_hr" | "control_scheme">>) =>
    fetchJson<UserProfile>("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }),
  getWishlist: () => fetchJson<WishlistSummaryResponse>("/api/wishlist"),
  addWishlistTarget: (payload: {
    target_type: "charm" | "weapon" | "armor" | "item";
    target_id: string;
    title?: string;
    from_level?: number | null;
    to_level?: number | null;
  }) =>
    fetchJson<{ id: number; title: string }>("/api/wishlist/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  removeWishlistTarget: (id: number) =>
    fetchJson<{ deleted: boolean }>(`/api/wishlist/targets/${id}`, { method: "DELETE" }),
  setMaterialOwnedQty: (itemId: number, ownedQty: number) =>
    fetchJson<{ item_id: number; owned_qty: number }>(`/api/wishlist/materials/${itemId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ owned_qty: ownedQty }),
    }),
  getUnlocks: () => fetchJson<UnlockOverviewResponse>("/api/unlocks"),
  setUnlockStep: (stepId: string, completed: boolean) =>
    fetchJson<{ changed_step_ids: string[]; chain: UnlockChain }>(`/api/unlocks/steps/${encodeURIComponent(stepId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    }),
  getCanteen: () => fetchJson<CanteenOverviewResponse>("/api/canteen"),
  setCanteenIngredients: (ids: string[], unlocked: boolean) =>
    fetchJson<{ updated: string[] }>("/api/canteen/ingredients", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, unlocked }),
    }),
  planPlatter: (skills: string[]) =>
    fetchJson<PlatterPlanResponse>(`/api/canteen/platter?skills=${encodeURIComponent(skills.join(","))}`),
  getGuidingLands: () => fetchJson<GuidingLandsOverviewResponse>("/api/guiding-lands"),
  getGuidingLandsPlan: () => fetchJson<GuidingLandsPlanResponse>("/api/guiding-lands/plan"),
  setGuidingLandsLevels: (levels: Partial<Record<GlRegionName, number>>) =>
    fetchJson<{ levels: Record<GlRegionName, number> }>("/api/guiding-lands/levels", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ levels }),
    }),
  setGuidingLandsCap: (totalCap: number) =>
    fetchJson<{ total_cap: number }>("/api/guiding-lands/cap", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ total_cap: totalCap }),
    }),
  getBuildCatalog: () => fetchJson<BuildCatalogResponse>("/api/builds/catalog"),
  getBuilds: (weapon: string, stage?: string, context?: string) => {
    const params = new URLSearchParams({ weapon });
    if (stage) params.set("stage", stage);
    if (context) params.set("context", context);
    return fetchJson<BuildListResponse>(`/api/builds?${params.toString()}`);
  },
  getBuild: (id: string) => fetchJson<BuildDetail>(`/api/builds/${encodeURIComponent(id)}`),
  addBuildToWishlist: (id: string) =>
    fetchJson<{ build_id: string; added: string[] }>(`/api/builds/${encodeURIComponent(id)}/wishlist`, { method: "POST" }),
  getPlaybookIndex: () => fetchJson<PlaybookIndexResponse>("/api/playbooks"),
  getPlaybook: (weapon: string) => fetchJson<PlaybookResponse>(`/api/playbooks/${encodeURIComponent(weapon)}`),
  getDecoFarming: (deco?: string) =>
    fetchJson<DecoFarmingResponse>(`/api/decorations/farming${deco ? `?deco=${encodeURIComponent(deco)}` : ""}`),
  getCalcReference: () => fetchJson<CalcReferenceResponse>("/api/calc/reference"),
  searchCalcWeapons: (params: { q?: string; slug?: string }) =>
    fetchJson<{ weapons: CalcWeapon[] }>(
      `/api/calc/weapons?${params.slug ? `slug=${encodeURIComponent(params.slug)}` : `q=${encodeURIComponent(params.q ?? "")}`}`,
    ),
  restoreBackup: (file: BackupFile) =>
    fetchJson<{ ok: true; counts: Record<string, number>; safety_copy: string }>("/api/backup/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(file),
    }),
};
