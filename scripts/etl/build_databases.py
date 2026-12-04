import csv
import json
import pathlib
import re
import sqlite3
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "data" / "raw" / "MHWorldData" / "source_data"
CURATED_DIR = ROOT / "data" / "curated"
STORAGE_DIR = ROOT / "storage"

GAME_DB_PATH = STORAGE_DIR / "game.db"
GUIDES_DB_PATH = STORAGE_DIR / "guides.db"
USER_DB_PATH = STORAGE_DIR / "user.db"


def slugify(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return cleaned or "unknown"


def to_int(val: str | None, default: int | None = None) -> int | None:
    if val is None:
        return default
    s = val.strip()
    if not s:
        return default
    try:
        return int(float(s))
    except ValueError:
        return default


def to_bool_int(val: str | None) -> int:
    if not val:
        return 0
    return 1 if val.strip().lower() in ("true", "1", "yes") else 0


def read_csv(rel_path: str) -> list[dict[str, str]]:
    path = RAW_DIR / rel_path
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def load_json(rel_path: str) -> dict:
    path = CURATED_DIR / rel_path
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def make_unique_slug(base: str, used: set[str], fallback_suffix: str) -> str:
    candidate = slugify(base)
    if candidate not in used:
        used.add(candidate)
        return candidate
    candidate = f"{candidate}-{slugify(fallback_suffix)}"
    counter = 2
    while candidate in used:
        candidate = f"{slugify(base)}-{slugify(fallback_suffix)}-{counter}"
        counter += 1
    used.add(candidate)
    return candidate


def build_game_db() -> tuple[dict[str, int], dict[str, int]]:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    if GAME_DB_PATH.exists():
        GAME_DB_PATH.unlink()

    conn = sqlite3.connect(GAME_DB_PATH)
    conn.execute("PRAGMA journal_mode = OFF")
    conn.execute("PRAGMA synchronous = OFF")
    cur = conn.cursor()

    cur.executescript("""
        CREATE TABLE items (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            category TEXT,
            subcategory TEXT,
            rarity INTEGER,
            buy_price INTEGER,
            sell_price INTEGER,
            carry_limit INTEGER,
            points INTEGER,
            icon_name TEXT,
            icon_color TEXT
        );

        CREATE TABLE item_combinations (
            id INTEGER PRIMARY KEY,
            result_item_id INTEGER NOT NULL,
            first_item_id INTEGER NOT NULL,
            second_item_id INTEGER,
            quantity INTEGER NOT NULL
        );

        CREATE TABLE locations (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL
        );

        CREATE TABLE location_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            location_id INTEGER NOT NULL,
            area INTEGER,
            rank TEXT NOT NULL,
            item_id INTEGER NOT NULL,
            stack INTEGER NOT NULL,
            percentage INTEGER NOT NULL,
            nodes INTEGER
        );

        CREATE TABLE monsters (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            ecology TEXT,
            size TEXT,
            pitfall_trap INTEGER NOT NULL,
            shock_trap INTEGER NOT NULL,
            vine_trap INTEGER NOT NULL
        );

        CREATE TABLE monster_weaknesses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            monster_id INTEGER NOT NULL,
            form TEXT NOT NULL,
            alt_description TEXT,
            fire INTEGER,
            water INTEGER,
            thunder INTEGER,
            ice INTEGER,
            dragon INTEGER,
            poison INTEGER,
            sleep INTEGER,
            paralysis INTEGER,
            blast INTEGER,
            stun INTEGER
        );

        CREATE TABLE monster_hitzones (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            monster_id INTEGER NOT NULL,
            part_name TEXT NOT NULL,
            cut INTEGER,
            impact INTEGER,
            shot INTEGER,
            fire INTEGER,
            water INTEGER,
            thunder INTEGER,
            ice INTEGER,
            dragon INTEGER,
            ko INTEGER
        );

        CREATE TABLE monster_breaks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            monster_id INTEGER NOT NULL,
            part_name TEXT NOT NULL,
            flinch INTEGER,
            wound INTEGER,
            sever INTEGER,
            extract TEXT
        );

        CREATE TABLE monster_ailments (
            monster_id INTEGER PRIMARY KEY,
            roar TEXT,
            wind TEXT,
            tremor TEXT,
            defense_down INTEGER,
            fireblight INTEGER,
            waterblight INTEGER,
            thunderblight INTEGER,
            iceblight INTEGER,
            dragonblight INTEGER,
            blastblight INTEGER,
            regional INTEGER,
            poison INTEGER,
            sleep INTEGER,
            paralysis INTEGER,
            bleed INTEGER,
            stun INTEGER,
            mud INTEGER,
            effluvia INTEGER
        );

        CREATE TABLE monster_habitats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            monster_id INTEGER NOT NULL,
            location_id INTEGER NOT NULL,
            start_area TEXT,
            move_area TEXT,
            rest_area TEXT
        );

        CREATE TABLE monster_rewards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            monster_id INTEGER NOT NULL,
            rank TEXT NOT NULL,
            condition TEXT NOT NULL,
            item_id INTEGER NOT NULL,
            stack INTEGER NOT NULL,
            percentage INTEGER NOT NULL
        );

        CREATE TABLE skills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            icon_color TEXT,
            secret INTEGER NOT NULL,
            unlocks TEXT
        );

        CREATE TABLE skill_levels (
            skill_id INTEGER NOT NULL,
            level INTEGER NOT NULL,
            description TEXT,
            PRIMARY KEY (skill_id, level)
        );

        CREATE TABLE charms (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            previous_id INTEGER,
            rarity INTEGER
        );

        CREATE TABLE charm_skills (
            charm_id INTEGER NOT NULL,
            skill_id INTEGER NOT NULL,
            level INTEGER NOT NULL,
            PRIMARY KEY (charm_id, skill_id)
        );

        CREATE TABLE charm_recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            charm_id INTEGER NOT NULL,
            recipe_type TEXT NOT NULL,
            item_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL
        );

        CREATE TABLE weapons (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            weapon_type TEXT NOT NULL,
            previous_id INTEGER,
            category TEXT,
            rarity INTEGER,
            attack INTEGER,
            affinity INTEGER,
            defense INTEGER,
            element_hidden INTEGER NOT NULL,
            element1 TEXT,
            element1_attack INTEGER,
            element2 TEXT,
            element2_attack INTEGER,
            elderseal TEXT,
            slot_1 INTEGER,
            slot_2 INTEGER,
            slot_3 INTEGER,
            kinsect_bonus TEXT,
            phial TEXT,
            phial_power INTEGER,
            shelling TEXT,
            shelling_level INTEGER,
            notes TEXT,
            ammo_config TEXT,
            skill_name TEXT
        );

        CREATE TABLE weapon_recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            weapon_id INTEGER NOT NULL,
            recipe_type TEXT NOT NULL,
            item_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL
        );

        CREATE TABLE weapon_sharpness (
            weapon_id INTEGER NOT NULL,
            maxed INTEGER NOT NULL,
            red INTEGER,
            orange INTEGER,
            yellow INTEGER,
            green INTEGER,
            blue INTEGER,
            white INTEGER,
            purple INTEGER,
            PRIMARY KEY (weapon_id, maxed)
        );

        CREATE TABLE weapon_ammo_meta (
            ammo_config TEXT PRIMARY KEY,
            deviation INTEGER,
            special TEXT
        );

        CREATE TABLE weapon_ammo (
            ammo_config TEXT NOT NULL,
            ammo TEXT NOT NULL,
            level INTEGER NOT NULL,
            clip INTEGER NOT NULL,
            rapid INTEGER NOT NULL DEFAULT 0,
            recoil INTEGER,
            reload TEXT,
            sort_order INTEGER NOT NULL,
            PRIMARY KEY (ammo_config, ammo, level)
        );

        CREATE TABLE weapon_bow_coatings (
            weapon_id INTEGER PRIMARY KEY REFERENCES weapons(id),
            close INTEGER NOT NULL,
            power INTEGER NOT NULL,
            paralysis INTEGER NOT NULL,
            poison INTEGER NOT NULL,
            sleep INTEGER NOT NULL,
            blast INTEGER NOT NULL
        );

        CREATE TABLE armors (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            armorset_name TEXT,
            rank TEXT,
            rarity INTEGER,
            armor_type TEXT,
            slot_1 INTEGER,
            slot_2 INTEGER,
            slot_3 INTEGER,
            defense_base INTEGER,
            defense_max INTEGER,
            defense_augment_max INTEGER,
            defense_fire INTEGER,
            defense_water INTEGER,
            defense_thunder INTEGER,
            defense_ice INTEGER,
            defense_dragon INTEGER,
            armorset_bonus TEXT
        );

        CREATE TABLE armor_skills (
            armor_id INTEGER NOT NULL,
            skill_id INTEGER NOT NULL,
            level INTEGER NOT NULL,
            PRIMARY KEY (armor_id, skill_id)
        );

        CREATE TABLE armor_recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            armor_id INTEGER NOT NULL,
            item_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL
        );

        CREATE TABLE armorset_bonuses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            skill1_name TEXT,
            skill1_required INTEGER,
            skill2_name TEXT,
            skill2_required INTEGER
        );

        CREATE TABLE decorations (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            slot INTEGER,
            rarity INTEGER,
            skill1_name TEXT,
            skill1_level INTEGER,
            skill2_name TEXT,
            skill2_level INTEGER,
            icon_color TEXT
        );

        CREATE TABLE quests (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            category TEXT,
            rank TEXT,
            stars INTEGER,
            quest_type TEXT,
            location_id INTEGER,
            zenny INTEGER
        );

        CREATE TABLE quest_monsters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            quest_id INTEGER NOT NULL,
            monster_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            is_objective INTEGER NOT NULL
        );

        CREATE TABLE quest_rewards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            quest_id INTEGER NOT NULL,
            reward_group TEXT,
            item_id INTEGER NOT NULL,
            stack INTEGER NOT NULL,
            percentage INTEGER NOT NULL
        );

        CREATE TABLE tools (
            id INTEGER PRIMARY KEY,
            slug TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            tool_type TEXT,
            duration INTEGER,
            duration_upgraded INTEGER,
            recharge INTEGER,
            slot_1 INTEGER,
            slot_2 INTEGER,
            slot_3 INTEGER,
            icon_color TEXT
        );

        CREATE VIRTUAL TABLE search_index USING fts5(
            entity_type UNINDEXED,
            entity_id UNINDEXED,
            slug UNINDEXED,
            rank_tag UNINDEXED,
            title,
            subtitle,
            aliases,
            tokenize='unicode61 remove_diacritics 2'
        );
    """)

    alias_map: dict[tuple[str, str], str] = {}
    aliases_json = load_json("farming_rules/aliases.json")
    for entry in aliases_json.get("entries", []):
        alias_map[(entry["entity_type"], entry["title"])] = entry["aliases"]

    item_desc = {
        r["name_en"]: r.get("description_en", "")
        for r in read_csv("items/item_base_translations.csv")
    }
    item_by_name: dict[str, int] = {}
    used_item_slugs: set[str] = set()
    for r in read_csv("items/item_base.csv"):
        item_id = to_int(r["id"])
        name = r["name_en"].strip()
        if item_id is None or not name:
            continue
        slug = make_unique_slug(name, used_item_slugs, str(item_id))
        item_by_name[name] = item_id
        cur.execute(
            """INSERT INTO items (id, slug, name, description, category, subcategory, rarity,
               buy_price, sell_price, carry_limit, points, icon_name, icon_color)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                item_id, slug, name, item_desc.get(name, ""),
                r.get("category", ""), r.get("subcategory", ""),
                to_int(r.get("rarity")), to_int(r.get("buy_price")),
                to_int(r.get("sell_price")), to_int(r.get("carry_limit")),
                to_int(r.get("points")), r.get("icon_name", ""), r.get("icon_color", ""),
            ),
        )

    for r in read_csv("items/item_combination_list.csv"):
        res_id = item_by_name.get(r["result"].strip())
        first_id = item_by_name.get(r["first"].strip())
        second_id = item_by_name.get(r.get("second", "").strip())
        if res_id and first_id:
            cur.execute(
                "INSERT INTO item_combinations (id, result_item_id, first_item_id, second_item_id, quantity) VALUES (?, ?, ?, ?, ?)",
                (to_int(r["id"]), res_id, first_id, second_id, to_int(r.get("quantity"), 1)),
            )

    location_by_name: dict[str, int] = {}
    used_loc_slugs: set[str] = set()
    for r in read_csv("locations/location_base.csv"):
        loc_id = to_int(r["id"])
        name = r["name_en"].strip()
        if loc_id is None or not name:
            continue
        slug = make_unique_slug(name, used_loc_slugs, str(loc_id))
        location_by_name[name] = loc_id
        cur.execute("INSERT INTO locations (id, slug, name) VALUES (?, ?, ?)", (loc_id, slug, name))

    for r in read_csv("locations/location_items.csv"):
        loc_id = location_by_name.get(r["base_name_en"].strip())
        item_id = item_by_name.get(r["item"].strip())
        if loc_id and item_id:
            cur.execute(
                "INSERT INTO location_items (location_id, area, rank, item_id, stack, percentage, nodes) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    loc_id, to_int(r.get("area")), r.get("rank", "").strip(),
                    item_id, to_int(r.get("stack"), 1), to_int(r.get("percentage"), 0),
                    to_int(r.get("nodes"), 1),
                ),
            )

    monster_desc = {
        r["name_en"]: r.get("description_en", "")
        for r in read_csv("monsters/monster_base_translations.csv")
    }
    monster_by_name: dict[str, int] = {}
    used_monster_slugs: set[str] = set()
    for r in read_csv("monsters/monster_base.csv"):
        m_id = to_int(r["id"])
        name = r["name_en"].strip()
        if m_id is None or not name:
            continue
        slug = make_unique_slug(name, used_monster_slugs, str(m_id))
        monster_by_name[name] = m_id
        cur.execute(
            """INSERT INTO monsters (id, slug, name, description, ecology, size, pitfall_trap, shock_trap, vine_trap)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m_id, slug, name, monster_desc.get(name, ""),
                r.get("ecology_en", ""), r.get("size", ""),
                to_bool_int(r.get("pitfall_trap")),
                to_bool_int(r.get("shock_trap")),
                to_bool_int(r.get("vine_trap")),
            ),
        )

    for r in read_csv("monsters/monster_weaknesses.csv"):
        m_id = monster_by_name.get(r["name_en"].strip())
        if not m_id:
            continue
        cur.execute(
            """INSERT INTO monster_weaknesses (monster_id, form, alt_description, fire, water, thunder, ice, dragon,
               poison, sleep, paralysis, blast, stun) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m_id, r.get("form", "normal").strip() or "normal", r.get("alt_description", ""),
                to_int(r.get("fire")), to_int(r.get("water")), to_int(r.get("thunder")),
                to_int(r.get("ice")), to_int(r.get("dragon")), to_int(r.get("poison")),
                to_int(r.get("sleep")), to_int(r.get("paralysis")), to_int(r.get("blast")),
                to_int(r.get("stun")),
            ),
        )

    for r in read_csv("monsters/monster_hitzones.csv"):
        m_id = monster_by_name.get(r["base_name_en"].strip())
        if not m_id:
            continue
        cur.execute(
            """INSERT INTO monster_hitzones (monster_id, part_name, cut, impact, shot, fire, water, thunder, ice, dragon, ko)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m_id, r["hitzone_en"].strip(),
                to_int(r.get("cut")), to_int(r.get("impact")), to_int(r.get("shot")),
                to_int(r.get("fire")), to_int(r.get("water")), to_int(r.get("thunder")),
                to_int(r.get("ice")), to_int(r.get("dragon")), to_int(r.get("ko")),
            ),
        )

    for r in read_csv("monsters/monster_breaks.csv"):
        m_id = monster_by_name.get(r["base_name_en"].strip())
        if not m_id:
            continue
        cur.execute(
            "INSERT INTO monster_breaks (monster_id, part_name, flinch, wound, sever, extract) VALUES (?, ?, ?, ?, ?, ?)",
            (
                m_id, r["part_en"].strip(), to_int(r.get("flinch")),
                to_int(r.get("wound")), to_int(r.get("sever")), r.get("extract", ""),
            ),
        )

    for r in read_csv("monsters/monster_ailments.csv"):
        m_id = monster_by_name.get(r["base_name_en"].strip())
        if not m_id:
            continue
        cur.execute(
            """INSERT OR REPLACE INTO monster_ailments (monster_id, roar, wind, tremor, defense_down,
               fireblight, waterblight, thunderblight, iceblight, dragonblight, blastblight, regional,
               poison, sleep, paralysis, bleed, stun, mud, effluvia)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m_id, r.get("roar", ""), r.get("wind", ""), r.get("tremor", ""),
                to_bool_int(r.get("defense_down")), to_bool_int(r.get("fireblight")),
                to_bool_int(r.get("waterblight")), to_bool_int(r.get("thunderblight")),
                to_bool_int(r.get("iceblight")), to_bool_int(r.get("dragonblight")),
                to_bool_int(r.get("blastblight")), to_bool_int(r.get("regional")),
                to_bool_int(r.get("poison")), to_bool_int(r.get("sleep")),
                to_bool_int(r.get("paralysis")), to_bool_int(r.get("bleed")),
                to_bool_int(r.get("stun")), to_bool_int(r.get("mud")),
                to_bool_int(r.get("effluvia")),
            ),
        )

    for r in read_csv("monsters/monster_habitats.csv"):
        m_id = monster_by_name.get(r["base_name_en"].strip())
        loc_id = location_by_name.get(r["map_en"].strip())
        if m_id and loc_id:
            cur.execute(
                "INSERT INTO monster_habitats (monster_id, location_id, start_area, move_area, rest_area) VALUES (?, ?, ?, ?, ?)",
                (m_id, loc_id, r.get("start_area", ""), r.get("move_area", ""), r.get("rest_area", "")),
            )

    for r in read_csv("monsters/monster_rewards.csv"):
        m_id = monster_by_name.get(r["base_name_en"].strip())
        item_id = item_by_name.get(r["item_en"].strip())
        if m_id and item_id:
            cur.execute(
                "INSERT INTO monster_rewards (monster_id, rank, condition, item_id, stack, percentage) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    m_id, r["rank"].strip(), r["condition_en"].strip(),
                    item_id, to_int(r.get("stack"), 1), to_int(r.get("percentage"), 0),
                ),
            )

    skill_by_name: dict[str, int] = {}
    used_skill_slugs: set[str] = set()
    for r in read_csv("skills/skill_base.csv"):
        name = r["name_en"].strip()
        if not name:
            continue
        slug = make_unique_slug(name, used_skill_slugs, "skill")
        cur.execute(
            "INSERT INTO skills (slug, name, icon_color, secret, unlocks) VALUES (?, ?, ?, ?, ?)",
            (slug, name, r.get("icon_color", ""), to_int(r.get("secret"), 0), r.get("unlocks", "")),
        )
        skill_by_name[name] = cur.lastrowid

    for r in read_csv("skills/skill_levels.csv"):
        s_id = skill_by_name.get(r["base_name_en"].strip())
        lvl = to_int(r.get("level"))
        if s_id and lvl is not None:
            cur.execute(
                "INSERT OR REPLACE INTO skill_levels (skill_id, level, description) VALUES (?, ?, ?)",
                (s_id, lvl, r.get("description_en", "")),
            )

    charm_rows = read_csv("charms/charm_base.csv")
    charm_by_name: dict[str, int] = {}
    used_charm_slugs: set[str] = set()
    for r in charm_rows:
        c_id = to_int(r["id"])
        name = r["name_en"].strip()
        if c_id is not None and name:
            charm_by_name[name] = c_id

    for r in charm_rows:
        c_id = to_int(r["id"])
        name = r["name_en"].strip()
        if c_id is None or not name:
            continue
        slug = make_unique_slug(name, used_charm_slugs, str(c_id))
        prev_id = charm_by_name.get(r.get("previous_en", "").strip())
        cur.execute(
            "INSERT INTO charms (id, slug, name, previous_id, rarity) VALUES (?, ?, ?, ?, ?)",
            (c_id, slug, name, prev_id, to_int(r.get("rarity"))),
        )
        for idx in ("1", "2"):
            sname = r.get(f"skill{idx}_name", "").strip()
            slvl = to_int(r.get(f"skill{idx}_level"))
            if sname and slvl and sname in skill_by_name:
                cur.execute(
                    "INSERT OR REPLACE INTO charm_skills (charm_id, skill_id, level) VALUES (?, ?, ?)",
                    (c_id, skill_by_name[sname], slvl),
                )

    for r in read_csv("charms/charm_craft.csv"):
        c_id = charm_by_name.get(r["base_name_en"].strip())
        if not c_id:
            continue
        rtype = r.get("type", "Create").strip() or "Create"
        for idx in ("1", "2", "3", "4"):
            iname = r.get(f"item{idx}_name", "").strip()
            qty = to_int(r.get(f"item{idx}_qty"))
            if iname and qty and iname in item_by_name:
                cur.execute(
                    "INSERT INTO charm_recipes (charm_id, recipe_type, item_id, quantity) VALUES (?, ?, ?, ?)",
                    (c_id, rtype, item_by_name[iname], qty),
                )

    # Weapons share names across different weapon classes (e.g., Iron/Bone trees), so key lookups by (name, weapon_type).
    weapon_rows = read_csv("weapons/weapon_base.csv")
    weapon_by_key: dict[tuple[str, str], int] = {}
    used_weapon_slugs: set[str] = set()
    for r in weapon_rows:
        w_id = to_int(r["id"])
        name = r["name_en"].strip()
        wtype = r["weapon_type"].strip()
        if w_id is not None and name:
            weapon_by_key[(name, wtype)] = w_id

    for r in weapon_rows:
        w_id = to_int(r["id"])
        name = r["name_en"].strip()
        wtype = r["weapon_type"].strip()
        if w_id is None or not name:
            continue
        slug = make_unique_slug(name, used_weapon_slugs, f"{wtype}-{w_id}")
        prev_id = weapon_by_key.get((r.get("previous_en", "").strip(), wtype))
        cur.execute(
            """INSERT INTO weapons (id, slug, name, weapon_type, previous_id, category, rarity, attack, affinity, defense,
               element_hidden, element1, element1_attack, element2, element2_attack, elderseal,
               slot_1, slot_2, slot_3, kinsect_bonus, phial, phial_power, shelling, shelling_level, notes, ammo_config, skill_name)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                w_id, slug, name, wtype, prev_id, r.get("category", ""), to_int(r.get("rarity")),
                to_int(r.get("attack")), to_int(r.get("affinity"), 0), to_int(r.get("defense"), 0),
                to_bool_int(r.get("element_hidden")), r.get("element1", ""), to_int(r.get("element1_attack")),
                r.get("element2", ""), to_int(r.get("element2_attack")), r.get("elderseal", ""),
                to_int(r.get("slot_1"), 0), to_int(r.get("slot_2"), 0), to_int(r.get("slot_3"), 0),
                r.get("kinsect_bonus", ""), r.get("phial", ""), to_int(r.get("phial_power")),
                r.get("shelling", ""), to_int(r.get("shelling_level")), r.get("notes", ""),
                r.get("ammo_config", ""), r.get("skill", ""),
            ),
        )

    # Curated fixes for values missing in MHWorldData (each entry carries its sources).
    overrides = json.loads((CURATED_DIR / "fixes" / "weapon_overrides.json").read_text(encoding="utf-8"))
    for ov in overrides["weapons"]:
        assert ov.get("sources"), f"Override {ov['name']} has no sources"
        w_id = weapon_by_key.get((ov["name"], ov["weapon_type"]))
        assert w_id, f"Override target not found: {ov['name']}"
        for col, val in ov["set"].items():
            assert col in ("shelling", "shelling_level", "phial", "phial_power", "kinsect_bonus"), col
            current = cur.execute(f"SELECT {col} FROM weapons WHERE id = ?", (w_id,)).fetchone()[0]
            assert current in (None, ""), f"Override {ov['name']}.{col} would replace dataset value {current!r}"
            cur.execute(f"UPDATE weapons SET {col} = ? WHERE id = ?", (val, w_id))

    for r in read_csv("weapons/weapon_craft.csv"):
        w_id = weapon_by_key.get((r["base_name_en"].strip(), r["weapon_type"].strip()))
        if not w_id:
            continue
        rtype = r.get("type", "Create").strip() or "Create"
        for idx in ("1", "2", "3", "4"):
            iname = r.get(f"item{idx}_name", "").strip()
            qty = to_int(r.get(f"item{idx}_qty"))
            if iname and qty and iname in item_by_name:
                cur.execute(
                    "INSERT INTO weapon_recipes (weapon_id, recipe_type, item_id, quantity) VALUES (?, ?, ?, ?)",
                    (w_id, rtype, item_by_name[iname], qty),
                )

    for r in read_csv("weapons/weapon_sharpness.csv"):
        w_id = weapon_by_key.get((r["base_name_en"].strip(), r["weapon_type"].strip()))
        if not w_id:
            continue
        cur.execute(
            """INSERT OR REPLACE INTO weapon_sharpness (weapon_id, maxed, red, orange, yellow, green, blue, white, purple)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                w_id, to_bool_int(r.get("maxed")), to_int(r.get("red"), 0), to_int(r.get("orange"), 0),
                to_int(r.get("yellow"), 0), to_int(r.get("green"), 0), to_int(r.get("blue"), 0),
                to_int(r.get("white"), 0), to_int(r.get("purple"), 0),
            ),
        )

    # Bowgun ammo tables (one row per ammo type and level with clip > 0) and bow coatings.
    ammo_cols = None
    for r in read_csv("weapons/weapon_ammo.csv"):
        key = r["key"].strip()
        if ammo_cols is None:
            ammo_cols = []
            for col in r.keys():
                if col.endswith("_clip"):
                    base = col[: -len("_clip")]
                    level = int(base[-1]) if base[-1].isdigit() else 1
                    ammo = base[:-1] if base[-1].isdigit() else base
                    ammo_cols.append((base, ammo, level))
        cur.execute(
            "INSERT OR REPLACE INTO weapon_ammo_meta (ammo_config, deviation, special) VALUES (?, ?, ?)",
            (key, to_int(r.get("deviation")), (r.get("special") or "").strip() or None),
        )
        for order, (base, ammo, level) in enumerate(ammo_cols):
            clip = to_int(r.get(f"{base}_clip"), 0) or 0
            if clip <= 0:
                continue
            cur.execute(
                "INSERT OR REPLACE INTO weapon_ammo VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (key, ammo, level, clip, to_bool_int(r.get(f"{base}_rapid")), to_int(r.get(f"{base}_recoil")),
                 (r.get(f"{base}_reload") or "").strip() or None, order),
            )
    for r in read_csv("weapons/weapon_bow_ext.csv"):
        w_id = weapon_by_key.get((r["base_name_en"].strip(), r["weapon_type"].strip()))
        if not w_id:
            continue
        cur.execute(
            "INSERT OR REPLACE INTO weapon_bow_coatings VALUES (?, ?, ?, ?, ?, ?, ?)",
            (w_id, to_bool_int(r.get("close")), to_bool_int(r.get("power")), to_bool_int(r.get("paralysis")),
             to_bool_int(r.get("poison")), to_bool_int(r.get("sleep")), to_bool_int(r.get("blast"))),
        )

    armor_piece_meta: dict[str, tuple[str, str, str]] = {}
    for r in read_csv("armors/armorset_base.csv"):
        set_name = r["name_en"].strip()
        rank = r.get("rank", "").strip()
        bonus = r.get("bonus", "").strip()
        for slot in ("head", "chest", "arms", "waist", "legs"):
            piece = r.get(slot, "").strip()
            if piece:
                armor_piece_meta[piece] = (set_name, rank, bonus)

    armor_by_name: dict[str, int] = {}
    used_armor_slugs: set[str] = set()
    for r in read_csv("armors/armor_base.csv"):
        a_id = to_int(r["id"])
        name = r["name_en"].strip()
        if a_id is None or not name:
            continue
        slug = make_unique_slug(name, used_armor_slugs, str(a_id))
        armor_by_name[name] = a_id
        set_name, rank, set_bonus = armor_piece_meta.get(name, ("", "", ""))
        cur.execute(
            """INSERT INTO armors (id, slug, name, armorset_name, rank, rarity, armor_type, slot_1, slot_2, slot_3,
               defense_base, defense_max, defense_augment_max, defense_fire, defense_water, defense_thunder, defense_ice, defense_dragon,
               armorset_bonus)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                a_id, slug, name, set_name, rank, to_int(r.get("rarity")), r.get("type", ""),
                to_int(r.get("slot_1"), 0), to_int(r.get("slot_2"), 0), to_int(r.get("slot_3"), 0),
                to_int(r.get("defense_base")), to_int(r.get("defense_max")), to_int(r.get("defense_augment_max")),
                to_int(r.get("defense_fire"), 0), to_int(r.get("defense_water"), 0),
                to_int(r.get("defense_thunder"), 0), to_int(r.get("defense_ice"), 0),
                to_int(r.get("defense_dragon"), 0),
                set_bonus or None,
            ),
        )

    for r in read_csv("armors/armor_skills_ext.csv"):
        a_id = armor_by_name.get(r["base_name_en"].strip())
        if not a_id:
            continue
        for idx in ("1", "2"):
            sname = r.get(f"skill{idx}_name", "").strip()
            slvl = to_int(r.get(f"skill{idx}_level"))
            if sname and slvl and sname in skill_by_name:
                cur.execute(
                    "INSERT OR REPLACE INTO armor_skills (armor_id, skill_id, level) VALUES (?, ?, ?)",
                    (a_id, skill_by_name[sname], slvl),
                )

    for r in read_csv("armors/armor_craft_ext.csv"):
        a_id = armor_by_name.get(r["base_name_en"].strip())
        if not a_id:
            continue
        for idx in ("1", "2", "3", "4"):
            iname = r.get(f"item{idx}_name", "").strip()
            qty = to_int(r.get(f"item{idx}_qty"))
            if iname and qty and iname in item_by_name:
                cur.execute(
                    "INSERT INTO armor_recipes (armor_id, item_id, quantity) VALUES (?, ?, ?)",
                    (a_id, item_by_name[iname], qty),
                )

    for r in read_csv("armors/armorset_bonus_base.csv"):
        name = r["name_en"].strip()
        if not name:
            continue
        cur.execute(
            "INSERT OR REPLACE INTO armorset_bonuses (name, skill1_name, skill1_required, skill2_name, skill2_required) VALUES (?, ?, ?, ?, ?)",
            (
                name, r.get("skill1_name", ""), to_int(r.get("skill1_required")),
                r.get("skill2_name", ""), to_int(r.get("skill2_required")),
            ),
        )

    used_deco_slugs: set[str] = set()
    for r in read_csv("decorations/decoration_base.csv"):
        d_id = to_int(r["id"])
        name = r["name_en"].strip()
        if d_id is None or not name:
            continue
        slug = make_unique_slug(name, used_deco_slugs, str(d_id))
        cur.execute(
            """INSERT INTO decorations (id, slug, name, slot, rarity, skill1_name, skill1_level, skill2_name, skill2_level, icon_color)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                d_id, slug, name, to_int(r.get("slot")), to_int(r.get("rarity")),
                r.get("skill1_name", ""), to_int(r.get("skill1_level")),
                r.get("skill2_name", ""), to_int(r.get("skill2_level")),
                r.get("icon_color", ""),
            ),
        )

    used_quest_slugs: set[str] = set()
    for r in read_csv("quests/quest_base.csv"):
        q_id = to_int(r["id"])
        name = r["name_en"].strip()
        if q_id is None or not name:
            continue
        slug = make_unique_slug(name, used_quest_slugs, str(q_id))
        loc_id = location_by_name.get(r.get("location_en", "").strip())
        cur.execute(
            "INSERT INTO quests (id, slug, name, category, rank, stars, quest_type, location_id, zenny) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                q_id, slug, name, r.get("category", ""), r.get("rank", ""),
                to_int(r.get("stars")), r.get("quest_type", ""), loc_id, to_int(r.get("zenny"), 0),
            ),
        )

    for r in read_csv("quests/quest_monsters.csv"):
        q_id = to_int(r.get("base_id"))
        m_id = monster_by_name.get(r.get("monster_en", "").strip())
        if q_id and m_id:
            cur.execute(
                "INSERT INTO quest_monsters (quest_id, monster_id, quantity, is_objective) VALUES (?, ?, ?, ?)",
                (q_id, m_id, to_int(r.get("quantity"), 1), to_bool_int(r.get("is_objective"))),
            )

    for r in read_csv("quests/quest_rewards.csv"):
        q_id = to_int(r.get("base_id"))
        item_id = item_by_name.get(r.get("item_en", "").strip())
        if q_id and item_id:
            cur.execute(
                "INSERT INTO quest_rewards (quest_id, reward_group, item_id, stack, percentage) VALUES (?, ?, ?, ?, ?)",
                (q_id, r.get("group", ""), item_id, to_int(r.get("stack"), 1), to_int(r.get("percentage"), 0)),
            )

    tool_desc = {}
    tool_trans_path = RAW_DIR / "tools/tool_base_translations.csv"
    if tool_trans_path.exists():
        for r in read_csv("tools/tool_base_translations.csv"):
            tool_desc[r["name_en"].strip()] = r.get("description_en", "")

    used_tool_slugs: set[str] = set()
    for r in read_csv("tools/tool_base.csv"):
        t_id = to_int(r["id"])
        name = r["name_en"].strip()
        if t_id is None or not name:
            continue
        slug = make_unique_slug(name, used_tool_slugs, str(t_id))
        cur.execute(
            """INSERT INTO tools (id, slug, name, description, tool_type, duration, duration_upgraded, recharge, slot_1, slot_2, slot_3, icon_color)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                t_id, slug, name, tool_desc.get(name, ""), r.get("tool_type", ""),
                to_int(r.get("duration")), to_int(r.get("duration_upgraded")), to_int(r.get("recharge")),
                to_int(r.get("slot_1"), 0), to_int(r.get("slot_2"), 0), to_int(r.get("slot_3"), 0),
                r.get("icon_color", ""),
            ),
        )

    cur.executescript("""
        CREATE INDEX idx_monster_rewards_item ON monster_rewards(item_id);
        CREATE INDEX idx_monster_rewards_monster ON monster_rewards(monster_id);
        CREATE INDEX idx_monster_hitzones_monster ON monster_hitzones(monster_id);
        CREATE INDEX idx_monster_weaknesses_monster ON monster_weaknesses(monster_id);
        CREATE INDEX idx_location_items_item ON location_items(item_id);
        CREATE INDEX idx_quest_rewards_item ON quest_rewards(item_id);
        CREATE INDEX idx_charm_recipes_charm ON charm_recipes(charm_id);
        CREATE INDEX idx_charm_recipes_item ON charm_recipes(item_id);
        CREATE INDEX idx_charms_previous ON charms(previous_id);
        CREATE INDEX idx_weapon_recipes_weapon ON weapon_recipes(weapon_id);
        CREATE INDEX idx_weapon_recipes_item ON weapon_recipes(item_id);
        CREATE INDEX idx_weapons_type ON weapons(weapon_type);
        CREATE INDEX idx_armor_recipes_armor ON armor_recipes(armor_id);
        CREATE INDEX idx_armor_recipes_item ON armor_recipes(item_id);
    """)

    # Populate unified FTS5 index across searchable game entities.
    search_rows: list[tuple[str, int, str, str, str, str, str]] = []

    for row in cur.execute("SELECT id, slug, name, category, rarity FROM items"):
        rank_tag = "MR" if (row[4] or 0) >= 9 else ("HR" if (row[4] or 0) >= 5 else "LR")
        subtitle = f"Material - {row[3] or 'Item'} (Rarity {row[4] or '?'})"
        search_rows.append(("item", row[0], row[1], rank_tag, row[2], subtitle, alias_map.get(("item", row[2]), "")))

    for row in cur.execute("SELECT id, slug, name, ecology, size FROM monsters"):
        subtitle = f"Monster - {row[3] or 'Unknown'} ({row[4] or 'large'})"
        search_rows.append(("monster", row[0], row[1], "", row[2], subtitle, alias_map.get(("monster", row[2]), "")))

    for row in cur.execute("""
        SELECT c.id, c.slug, c.name, c.rarity, GROUP_CONCAT(s.name || ' Lv ' || cs.level, ', ')
        FROM charms c
        LEFT JOIN charm_skills cs ON cs.charm_id = c.id
        LEFT JOIN skills s ON s.id = cs.skill_id
        GROUP BY c.id
    """):
        rank_tag = "MR" if (row[3] or 0) >= 9 else "HR/LR"
        subtitle = f"Charm - {row[4] or 'Equipment'}"
        extra_aliases = f"{alias_map.get(('charm', row[2]), '')} {row[4] or ''}".strip()
        search_rows.append(("charm", row[0], row[1], rank_tag, row[2], subtitle, extra_aliases))

    for row in cur.execute("SELECT id, slug, name, weapon_type, rarity FROM weapons"):
        rank_tag = "MR" if (row[4] or 0) >= 9 else ("HR" if (row[4] or 0) >= 5 else "LR")
        subtitle = f"Weapon - {row[3]} (Rarity {row[4] or '?'})"
        search_rows.append(("weapon", row[0], row[1], rank_tag, row[2], subtitle, alias_map.get(("weapon", row[2]), "")))

    for row in cur.execute("SELECT id, slug, name, armor_type, rank, rarity FROM armors"):
        rank_tag = row[4] or ("MR" if (row[5] or 0) >= 9 else "")
        subtitle = f"Armor ({row[3]}) - {rank_tag or 'Base'}"
        search_rows.append(("armor", row[0], row[1], rank_tag, row[2], subtitle, alias_map.get(("armor", row[2]), "")))

    for row in cur.execute("SELECT id, slug, name, unlocks FROM skills"):
        subtitle = f"Skill{f' ({row[3]})' if row[3] else ''}"
        search_rows.append(("skill", row[0], row[1], "", row[2], subtitle, alias_map.get(("skill", row[2]), "")))

    for row in cur.execute("SELECT id, slug, name, rank, stars, category FROM quests"):
        subtitle = f"Quest - {row[5]} {row[3]} {row[4]}*"
        search_rows.append(("quest", row[0], row[1], row[3] or "", row[2], subtitle, alias_map.get(("quest", row[2]), "")))

    for row in cur.execute("SELECT id, slug, name, tool_type FROM tools"):
        subtitle = f"Specialized Tool - {row[3]}"
        search_rows.append(("tool", row[0], row[1], "", row[2], subtitle, alias_map.get(("tool", row[2]), "")))

    cur.executemany(
        "INSERT INTO search_index (entity_type, entity_id, slug, rank_tag, title, subtitle, aliases) VALUES (?, ?, ?, ?, ?, ?, ?)",
        search_rows,
    )

    conn.commit()
    conn.close()
    return item_by_name, monster_by_name


CHAIN_SEARCH_TAG = {"specialized_tool": "Tool", "progression": "MR", "facility": "Fasilitas"}
UNLOCK_CATEGORIES = set(CHAIN_SEARCH_TAG)
GL_REGION_ORDER = ("Forest", "Wildspire", "Coral", "Rotted", "Volcanic", "Tundra")
CANTEEN_TYPES = ("Meat", "Fish", "Veggie", "Drink")


class GameRefs:
    """Name lookups against game.db so curated files can be validated without the raw dataset."""

    def __init__(self, game_db_path: pathlib.Path) -> None:
        if not game_db_path.exists():
            raise FileNotFoundError(f"game.db tidak ditemukan di {game_db_path}. Jalankan ETL penuh terlebih dahulu.")
        conn = sqlite3.connect(game_db_path)
        # Insertion order mirrors the CSV order used by build_game_db, so duplicate names resolve identically.
        self.item_by_name = {name: item_id for item_id, name in conn.execute("SELECT id, name FROM items ORDER BY rowid")}
        self.monster_by_name = {name: m_id for m_id, name in conn.execute("SELECT id, name FROM monsters ORDER BY rowid")}
        self.tool_by_name = {name: t_id for t_id, name in conn.execute("SELECT id, name FROM tools ORDER BY rowid")}
        self.quests: dict[str, list[int]] = {}
        self.quest_lower: dict[str, list[int]] = {}
        for q_id, name in conn.execute("SELECT id, name FROM quests ORDER BY rowid"):
            self.quests.setdefault(name, []).append(q_id)
            self.quest_lower.setdefault(name.lower(), []).append(q_id)
        conn.close()

    def quest_id(self, name: str, errors: list[str], context: str) -> int | None:
        ids = self.quests.get(name) or self.quest_lower.get(name.lower())
        if not ids:
            errors.append(f"{context}: quest '{name}' tidak ada di game.db")
            return None
        return ids[0]

    def item_id(self, name: str, errors: list[str], context: str) -> int | None:
        item_id = self.item_by_name.get(name)
        if item_id is None:
            errors.append(f"{context}: item '{name}' tidak ada di game.db")
        return item_id

    def monster_id(self, name: str, errors: list[str], context: str) -> int | None:
        m_id = self.monster_by_name.get(name)
        if m_id is None:
            errors.append(f"{context}: monster '{name}' tidak ada di game.db")
        return m_id


def validate_chain_graph(chain: dict, errors: list[str]) -> None:
    ids = [s["step_id"] for s in chain["steps"]]
    if len(ids) != len(set(ids)):
        errors.append(f"chain {chain['id']}: step_id duplikat")
    known = set(ids)
    deps = {s["step_id"]: list(s.get("depends_on", [])) for s in chain["steps"]}
    for sid, dlist in deps.items():
        for d in dlist:
            if d not in known:
                errors.append(f"chain {chain['id']}: step {sid} bergantung pada step tidak dikenal '{d}'")
    # Cycle detection (DFS) so the prerequisite tree always has a valid order.
    state: dict[str, int] = {}

    def visit(node: str) -> bool:
        if state.get(node) == 1:
            return False
        if state.get(node) == 2:
            return True
        state[node] = 1
        for nxt in deps.get(node, []):
            if nxt in known and not visit(nxt):
                return False
        state[node] = 2
        return True

    for sid in ids:
        if not visit(sid):
            errors.append(f"chain {chain['id']}: ditemukan siklus dependensi")
            break


def build_guides_db() -> None:
    refs = GameRefs(GAME_DB_PATH)

    if GUIDES_DB_PATH.exists():
        GUIDES_DB_PATH.unlink()

    conn = sqlite3.connect(GUIDES_DB_PATH)
    cur = conn.cursor()
    cur.executescript("""
        CREATE TABLE melder_recipes (
            item_id INTEGER PRIMARY KEY,
            item_name TEXT NOT NULL,
            ticket_name TEXT NOT NULL,
            ticket_qty INTEGER NOT NULL,
            rank_tier TEXT NOT NULL,
            how_to_get_ticket TEXT NOT NULL
        );

        CREATE TABLE material_tactical_notes (
            item_id INTEGER PRIMARY KEY,
            item_name TEXT NOT NULL,
            meldable_override INTEGER,
            notes_json TEXT NOT NULL
        );

        CREATE TABLE gl_gathering (
            item_id INTEGER PRIMARY KEY,
            item_name TEXT NOT NULL,
            region TEXT NOT NULL,
            node_type TEXT NOT NULL,
            node_tier TEXT NOT NULL,
            tip TEXT NOT NULL
        );

        CREATE TABLE gl_monster_spawns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            monster_id INTEGER NOT NULL,
            monster_name TEXT NOT NULL,
            region TEXT NOT NULL,
            normal_min_level INTEGER,
            tempered_min_level INTEGER
        );

        CREATE TABLE gl_spawn_table (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            region TEXT NOT NULL,
            level INTEGER NOT NULL,
            monster_id INTEGER NOT NULL,
            monster_name TEXT NOT NULL,
            tempered INTEGER NOT NULL,
            freq INTEGER NOT NULL
        );

        CREATE TABLE gl_regions (
            region TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            sort_order INTEGER NOT NULL,
            unlock_quest_id INTEGER,
            unlock_quest_name TEXT NOT NULL,
            unlock_note TEXT NOT NULL
        );

        CREATE TABLE gl_level_caps (
            max_level INTEGER PRIMARY KEY,
            quest_id INTEGER,
            quest_name TEXT NOT NULL,
            note TEXT NOT NULL
        );

        CREATE TABLE guide_meta (
            key TEXT PRIMARY KEY,
            value_json TEXT NOT NULL
        );

        CREATE TABLE augment_weapon_slots (
            rarity INTEGER PRIMARY KEY,
            default_slots INTEGER NOT NULL
        );

        CREATE TABLE augment_weapon_costs (
            augment TEXT PRIMARY KEY,
            level1_cost INTEGER NOT NULL,
            effect TEXT NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE TABLE augment_weapon_recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rarity INTEGER NOT NULL,
            augment TEXT NOT NULL,
            level INTEGER NOT NULL,
            slot_cost INTEGER,
            slots_added INTEGER,
            research_points INTEGER,
            sort_order INTEGER NOT NULL,
            UNIQUE (rarity, augment, level)
        );

        CREATE TABLE augment_weapon_recipe_items (
            recipe_id INTEGER NOT NULL REFERENCES augment_weapon_recipes(id),
            item_id INTEGER NOT NULL,
            item_name TEXT NOT NULL,
            qty INTEGER NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE TABLE augment_armor_recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rarity INTEGER NOT NULL,
            item_id INTEGER NOT NULL,
            item_name TEXT NOT NULL,
            qty INTEGER NOT NULL,
            zenny INTEGER NOT NULL
        );

        CREATE TABLE unlock_chains (
            id TEXT PRIMARY KEY,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            reward_name TEXT NOT NULL,
            summary TEXT NOT NULL,
            tool_id INTEGER,
            availability_note TEXT NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE TABLE unlock_steps (
            step_id TEXT PRIMARY KEY,
            chain_id TEXT NOT NULL,
            step_order INTEGER NOT NULL,
            kind TEXT NOT NULL,
            title TEXT NOT NULL,
            detail TEXT NOT NULL,
            milestone TEXT NOT NULL,
            quest_id INTEGER,
            depends_on_json TEXT NOT NULL,
            items_json TEXT NOT NULL
        );

        CREATE TABLE canteen_groups (
            key TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            drink_only INTEGER NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE TABLE canteen_skills (
            name TEXT PRIMARY KEY,
            group_key TEXT NOT NULL,
            tier INTEGER NOT NULL,
            effect TEXT NOT NULL
        );

        CREATE TABLE canteen_ingredients (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            food_type TEXT NOT NULL,
            group_key TEXT NOT NULL,
            unlock_kind TEXT NOT NULL,
            unlock_label TEXT NOT NULL,
            quest_id INTEGER,
            account_item_id INTEGER,
            locale TEXT NOT NULL,
            node TEXT NOT NULL,
            special_condition INTEGER NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE VIRTUAL TABLE guide_search USING fts5(
            entity_type UNINDEXED,
            entity_id UNINDEXED,
            slug UNINDEXED,
            rank_tag UNINDEXED,
            title,
            subtitle,
            aliases,
            tokenize='unicode61 remove_diacritics 2'
        );

        CREATE INDEX idx_gl_spawns_monster ON gl_monster_spawns(monster_id);
        CREATE INDEX idx_gl_spawns_region ON gl_monster_spawns(region);
        CREATE INDEX idx_gl_spawn_table_region ON gl_spawn_table(region, level);
        CREATE INDEX idx_gl_spawn_table_monster ON gl_spawn_table(monster_id);
        CREATE INDEX idx_unlock_steps_chain ON unlock_steps(chain_id, step_order);
        CREATE INDEX idx_canteen_ing_group ON canteen_ingredients(group_key);
    """)

    errors: list[str] = []
    search_rows: list[tuple[str, str, str, str, str, str, str]] = []

    def put_meta(key: str, value: object) -> None:
        cur.execute("INSERT OR REPLACE INTO guide_meta (key, value_json) VALUES (?, ?)", (key, json.dumps(value, ensure_ascii=False)))

    # Elder Melder shortcuts + tactical notes (Fase 1).
    melder_data = load_json("farming_rules/melder_and_overrides.json")
    for name in melder_data.get("celestial_wyverian_print_items", []):
        item_id = refs.item_id(name, errors, "melder celestial")
        if item_id:
            cur.execute(
                "INSERT OR REPLACE INTO melder_recipes VALUES (?, ?, ?, ?, ?, ?)",
                (
                    item_id, name, "Celestial Wyverian Print", 1, "MR",
                    "Bonus mingguan Steamworks Overdrive (1x per minggu) atau selesaikan Limited Bounties mingguan.",
                ),
            )

    for name in melder_data.get("gold_wyverian_print_items", []):
        item_id = refs.item_id(name, errors, "melder gold")
        if item_id:
            cur.execute(
                "INSERT OR REPLACE INTO melder_recipes VALUES (?, ?, ?, ?, ?, ?)",
                (
                    item_id, name, "Gold Wyverian Print", 1, "HR",
                    "Selesaikan Limited Bounties mingguan atau bantu hunter Low/High Rank melalui SOS Helper.",
                ),
            )

    for ov in melder_data.get("tactical_overrides", []):
        name = ov["item_name"]
        item_id = refs.item_id(name, errors, "tactical override")
        if item_id:
            meld_val = None if ov.get("meldable_override") is None else (1 if ov["meldable_override"] else 0)
            cur.execute(
                "INSERT OR REPLACE INTO material_tactical_notes VALUES (?, ?, ?, ?)",
                (item_id, name, meld_val, json.dumps(ov.get("notes", []), ensure_ascii=False)),
            )

    # Guiding Lands gathering nodes (Fase 1).
    gl_gather = load_json("guiding_lands/gathering.json")
    for entry in gl_gather.get("entries", []):
        name = entry["item_name"]
        item_id = refs.item_id(name, errors, "gl_gathering")
        if entry["region"] not in GL_REGION_ORDER:
            errors.append(f"gl_gathering {name}: region tidak dikenal '{entry['region']}'")
        if item_id:
            cur.execute(
                "INSERT OR REPLACE INTO gl_gathering VALUES (?, ?, ?, ?, ?, ?)",
                (item_id, name, entry["region"], entry["node_type"], entry["node_tier"], entry["tip"]),
            )

    # Guiding Lands spawn matrix (Fase 2). gl_monster_spawns is derived from it so Fase 1 hints stay consistent.
    spawn_data = load_json("guiding_lands/spawn_table.json")
    min_levels: dict[tuple[str, str], list[int | None]] = {}
    for region in GL_REGION_ORDER:
        levels = spawn_data.get("regions", {}).get(region)
        if not levels:
            errors.append(f"spawn_table: region {region} tidak ada")
            continue
        for lvl in range(1, 8):
            for entry in levels.get(str(lvl), []):
                m_name = entry["monster"]
                m_id = refs.monster_id(m_name, errors, f"spawn_table {region} Lv {lvl}")
                freq = int(entry.get("freq", 1))
                if freq not in (1, 2, 3):
                    errors.append(f"spawn_table {region} Lv {lvl} {m_name}: freq harus 1-3")
                if not m_id:
                    continue
                tempered = 1 if entry.get("tempered") else 0
                cur.execute(
                    "INSERT INTO gl_spawn_table (region, level, monster_id, monster_name, tempered, freq) VALUES (?, ?, ?, ?, ?, ?)",
                    (region, lvl, m_id, m_name, tempered, freq),
                )
                key = (m_name, region)
                current = min_levels.setdefault(key, [None, None])
                slot = 1 if tempered else 0
                if current[slot] is None or lvl < current[slot]:
                    current[slot] = lvl

    region_rank = {r: i for i, r in enumerate(GL_REGION_ORDER)}
    for (m_name, region), (normal_min, tempered_min) in sorted(min_levels.items(), key=lambda kv: (kv[0][0], region_rank[kv[0][1]])):
        cur.execute(
            "INSERT INTO gl_monster_spawns (monster_id, monster_name, region, normal_min_level, tempered_min_level) VALUES (?, ?, ?, ?, ?)",
            (refs.monster_by_name[m_name], m_name, region, normal_min, tempered_min),
        )

    regions_data = load_json("guiding_lands/regions.json")
    for idx, reg in enumerate(regions_data.get("regions", [])):
        if reg["region"] not in GL_REGION_ORDER:
            errors.append(f"regions.json: region tidak dikenal '{reg['region']}'")
        q_id = refs.quest_id(reg["unlock_quest"], errors, f"region {reg['region']}")
        cur.execute(
            "INSERT INTO gl_regions VALUES (?, ?, ?, ?, ?, ?)",
            (reg["region"], reg["label"], idx, q_id, reg["unlock_quest"], reg["unlock_note"]),
        )
        search_rows.append((
            "gl_region", reg["region"], reg["region"].lower(), "MR", f"Guiding Lands {reg['label']}",
            "Guiding Lands - Matriks spawn Lv 1-7 & perencana level",
            f"guiding lands gl region {reg['region'].lower()} level spawn tempered",
        ))
    for cap in regions_data.get("level_caps", []):
        q_id = refs.quest_id(cap["quest"], errors, f"level cap Lv {cap['max_level']}")
        cur.execute("INSERT INTO gl_level_caps VALUES (?, ?, ?, ?)", (cap["max_level"], q_id, cap["quest"], cap["note"]))
    put_meta("gl_default_total_cap", regions_data.get("default_total_cap", 27))
    put_meta("gl_total_cap_note", regions_data.get("total_cap_note", ""))
    put_meta("gl_leveling_tips", regions_data.get("leveling_tips", []))
    put_meta("gl_sources", regions_data.get("_source", []) + spawn_data.get("_source", "").split("\n"))

    # Augments (Fase 2): only verified structural facts + armor recipes.
    aug = load_json("guiding_lands/augments.json")
    for row in aug["weapon"]["slots_by_rarity"]:
        cur.execute("INSERT INTO augment_weapon_slots VALUES (?, ?)", (row["rarity"], row["default_slots"]))
    for idx, row in enumerate(aug["weapon"]["level1_slot_cost"]):
        cur.execute("INSERT INTO augment_weapon_costs VALUES (?, ?, ?, ?)", (row["augment"], row["cost"], row["effect"], idx))
    for rec in aug.get("armor", []):
        for mat in rec["materials"]:
            item_id = refs.item_id(mat["item"], errors, f"augment armor R{rec['rarity']}")
            if item_id:
                cur.execute(
                    "INSERT INTO augment_armor_recipes (rarity, item_id, item_name, qty, zenny) VALUES (?, ?, ?, ?, ?)",
                    (rec["rarity"], item_id, mat["item"], mat["qty"], rec["zenny"]),
                )
    for idx, rec in enumerate(aug["weapon"].get("recipes", [])):
        cur.execute(
            "INSERT INTO augment_weapon_recipes (rarity, augment, level, slot_cost, slots_added, research_points, sort_order)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (rec["rarity"], rec["augment"], rec["level"], rec.get("slot_cost"), rec.get("slots_added"),
             rec.get("research_points"), idx),
        )
        recipe_id = cur.lastrowid
        for m_idx, mat in enumerate(rec["materials"]):
            item_id = refs.item_id(mat["item"], errors, f"augment senjata R{rec['rarity']} {rec['augment']} Lv {rec['level']}")
            if item_id:
                cur.execute(
                    "INSERT INTO augment_weapon_recipe_items VALUES (?, ?, ?, ?, ?)",
                    (recipe_id, item_id, mat["item"], mat["qty"], m_idx),
                )
    put_meta("augment_weapon_conflicts", aug["weapon"].get("recipe_conflicts", []))
    put_meta("augment_weapon_notes", aug["weapon"].get("notes", []))
    put_meta("augment_sources", aug.get("_source", []))

    # Unlock chains (Fase 2 F4).
    all_step_ids: set[str] = set()
    chain_sort = 0
    for rel in ("unlocks/progression.json", "unlocks/specialized_tools.json", "unlocks/facilities.json"):
        payload = load_json(rel)
        if rel.endswith("specialized_tools.json"):
            put_meta("tools_general_note", payload.get("general_note", ""))
        for chain in payload.get("chains", []):
            validate_chain_graph(chain, errors)
            if chain["category"] not in UNLOCK_CATEGORIES:
                errors.append(f"chain {chain['id']}: kategori tidak dikenal '{chain['category']}'")
            tool_id = None
            if chain.get("tool"):
                tool_id = refs.tool_by_name.get(chain["tool"])
                if tool_id is None:
                    errors.append(f"chain {chain['id']}: tool '{chain['tool']}' tidak ada di game.db")
            cur.execute(
                "INSERT INTO unlock_chains VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    chain["id"], chain["category"], chain["title"], chain["reward_name"],
                    chain.get("summary", ""), tool_id, chain.get("availability_note", ""), chain_sort,
                ),
            )
            chain_sort += 1
            quest_names: list[str] = []
            for order, step in enumerate(chain["steps"], start=1):
                sid = step["step_id"]
                if sid in all_step_ids:
                    errors.append(f"step_id '{sid}' dipakai lebih dari sekali")
                all_step_ids.add(sid)
                quest_id = None
                title = step.get("title", "")
                if step["kind"] == "quest":
                    quest_id = refs.quest_id(step["quest"], errors, f"chain {chain['id']} step {sid}")
                    title = title or step["quest"]
                    quest_names.append(step["quest"])
                if not title:
                    errors.append(f"chain {chain['id']} step {sid}: judul kosong")
                items = []
                for it in step.get("items", []):
                    item_id = refs.item_id(it["item"], errors, f"chain {chain['id']} step {sid}")
                    if item_id:
                        items.append({"item_id": item_id, "item_name": it["item"], "qty": it["qty"]})
                cur.execute(
                    "INSERT INTO unlock_steps VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        sid, chain["id"], order, step["kind"], title, step.get("detail", ""),
                        step.get("milestone", ""), quest_id,
                        json.dumps(step.get("depends_on", [])), json.dumps(items, ensure_ascii=False),
                    ),
                )
            base_name = chain["reward_name"].rstrip("+")
            search_rows.append((
                "unlock", chain["id"], chain["id"],
                CHAIN_SEARCH_TAG.get(chain["category"], "MR"),
                chain["title"],
                f"Unlock - {len(chain['steps'])} langkah prasyarat",
                f"unlock cara dapat buka {base_name.lower()} {chain['reward_name'].lower()} prasyarat "
                + " ".join(q.lower() for q in quest_names)
                + (" fasilitas kebun tanam palico gadget grimalkyne" if chain["category"] == "facility" else ""),
            ))

    # Canteen (Fase 2 F4).
    canteen = load_json("unlocks/canteen.json")
    group_keys: set[str] = set()
    for idx, grp in enumerate(canteen.get("groups", [])):
        group_keys.add(grp["key"])
        cur.execute("INSERT INTO canteen_groups VALUES (?, ?, ?, ?)", (grp["key"], grp["label"], 1 if grp["drink_only"] else 0, idx))
        tiers = sorted(s["tier"] for s in grp["skills"])
        if tiers != [2, 4, 6]:
            errors.append(f"canteen group {grp['key']}: tier skill harus 2/4/6")
        for sk in grp["skills"]:
            cur.execute("INSERT INTO canteen_skills VALUES (?, ?, ?, ?)", (sk["name"], grp["key"], sk["tier"], sk["effect"]))
            search_rows.append((
                "canteen_skill", sk["name"], slugify(sk["name"]), f"x{sk['tier']}", sk["name"],
                f"Canteen - {grp['label']} x{sk['tier']}: {sk['effect']}",
                f"canteen makanan masakan chef felyne skill {sk['name'].lower()} {grp['key'].lower()}",
            ))
    used_ing_ids: set[str] = set()
    for idx, ing in enumerate(canteen.get("ingredients", [])):
        ing_id = slugify(ing["name"])
        if ing_id in used_ing_ids:
            errors.append(f"canteen ingredient duplikat: {ing['name']}")
        used_ing_ids.add(ing_id)
        if ing["group"] not in group_keys:
            errors.append(f"canteen ingredient {ing['name']}: kelompok tidak dikenal '{ing['group']}'")
        if ing["type"] not in CANTEEN_TYPES:
            errors.append(f"canteen ingredient {ing['name']}: tipe tidak dikenal '{ing['type']}'")
        u = ing["unlock"]
        quest_id = None
        account_item_id = None
        locale = node = ""
        special = 0
        if u["kind"] == "quest":
            quest_id = refs.quest_id(u["quest"], errors, f"canteen {ing['name']}")
            label = u["quest"]
        elif u["kind"] == "delivery":
            label = u["delivery"]
        elif u["kind"] == "bounty":
            label = u["bounty"]
        elif u["kind"] == "gathering":
            account_item_id = refs.item_id(u["account_item"], errors, f"canteen {ing['name']}")
            label = u["account_item"]
            locale = u["locale"]
            node = u["node"]
            special = 1 if u.get("special_condition") else 0
        else:
            errors.append(f"canteen ingredient {ing['name']}: unlock kind tidak dikenal '{u['kind']}'")
            label = ""
        cur.execute(
            "INSERT INTO canteen_ingredients VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (ing_id, ing["name"], ing["type"], ing["group"], u["kind"], label, quest_id, account_item_id, locale, node, special, idx),
        )
        search_rows.append((
            "canteen_ingredient", ing_id, ing_id, ing["type"], ing["name"],
            f"Bahan Canteen - {ing['type']} {ing['group']}",
            f"canteen bahan makanan {ing['group'].lower()} {ing['type'].lower()}",
        ))
    put_meta("canteen_meal_rules", canteen.get("meal_rules", []))
    put_meta("canteen_sources", canteen.get("_source", []))

    # Fase 3: Build Explorer (F3) + Weapon Playbook (F5).
    from phase3_content import build_phase3

    phase3_counts = build_phase3(
        cur, GAME_DB_PATH, CURATED_DIR, errors, put_meta, search_rows, set(refs.monster_by_name)
    )
    print(f"Fase 3 content: {json.dumps(phase3_counts)}")

    from deco_farming import build_deco_farming

    deco_counts = build_deco_farming(cur, GAME_DB_PATH, CURATED_DIR, errors, put_meta, search_rows)
    print(f"Decoration farming: {json.dumps(deco_counts)}")

    from calc_content import build_calc

    calc_counts = build_calc(cur, GAME_DB_PATH, CURATED_DIR, RAW_DIR.parent, errors, put_meta)
    print(f"Calculator: {json.dumps(calc_counts)}")

    cur.executemany(
        "INSERT INTO guide_search (entity_type, entity_id, slug, rank_tag, title, subtitle, aliases) VALUES (?, ?, ?, ?, ?, ?, ?)",
        search_rows,
    )

    if errors:
        conn.close()
        GUIDES_DB_PATH.unlink(missing_ok=True)
        raise ValueError("Referential integrity error in curated files:\n  - " + "\n  - ".join(errors))

    conn.commit()
    conn.close()


def init_user_db() -> None:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(USER_DB_PATH)
    conn.execute("PRAGMA journal_mode = WAL")
    cur = conn.cursor()
    cur.executescript("""
        CREATE TABLE IF NOT EXISTS user_profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            hunter_mr INTEGER NOT NULL DEFAULT 1,
            hunter_hr INTEGER NOT NULL DEFAULT 1,
            control_scheme TEXT NOT NULL DEFAULT 'xbox' CHECK (control_scheme IN ('xbox', 'ps', 'pc')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        INSERT OR IGNORE INTO user_profile (id, hunter_mr, hunter_hr, control_scheme)
        VALUES (1, 1, 1, 'xbox');

        CREATE TABLE IF NOT EXISTS wishlist_targets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            target_type TEXT NOT NULL CHECK (target_type IN ('charm', 'weapon', 'armor', 'item', 'build')),
            target_id TEXT NOT NULL,
            title TEXT NOT NULL,
            from_level INTEGER,
            to_level INTEGER,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS wishlist_material_progress (
            item_id INTEGER PRIMARY KEY,
            owned_qty INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS unlock_progress (
            step_id TEXT PRIMARY KEY,
            completed INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS canteen_progress (
            ingredient_id TEXT PRIMARY KEY,
            unlocked INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS guiding_lands_levels (
            region TEXT PRIMARY KEY,
            level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 7)
        );

        CREATE TABLE IF NOT EXISTS user_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
    """)

    for region in ("Forest", "Wildspire", "Coral", "Rotted", "Volcanic", "Tundra"):
        cur.execute("INSERT OR IGNORE INTO guiding_lands_levels (region, level) VALUES (?, 1)", (region,))

    conn.commit()
    conn.close()


def verify_databases() -> None:
    conn = sqlite3.connect(GAME_DB_PATH)
    conn.execute(f"ATTACH DATABASE '{GUIDES_DB_PATH.as_posix()}' AS guides")
    cur = conn.cursor()

    counts = {
        tbl: cur.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
        for tbl in ("items", "monsters", "monster_rewards", "monster_hitzones", "charms", "weapons", "armors", "quests", "tools", "search_index")
    }
    print("game.db row counts:", json.dumps(counts))
    guide_counts = {
        tbl: cur.execute(f"SELECT COUNT(*) FROM guides.{tbl}").fetchone()[0]
        for tbl in ("gl_spawn_table", "gl_monster_spawns", "unlock_chains", "unlock_steps", "canteen_ingredients", "canteen_skills", "builds", "pb_archetypes", "guide_search")
    }
    print("guides.db row counts:", json.dumps(guide_counts))

    # Canonical checks from PRD.
    rm_rows = cur.execute("""
        SELECT m.name, mr.rank, mr.condition, mr.percentage
        FROM monster_rewards mr
        JOIN items i ON i.id = mr.item_id
        JOIN monsters m ON m.id = mr.monster_id
        WHERE i.name = 'Rathian Mantle'
        ORDER BY mr.percentage DESC
    """).fetchall()
    assert len(rm_rows) >= 10, f"Expected Rathian Mantle drops, got {len(rm_rows)}"
    assert rm_rows[0][3] == 18, f"Expected top Rathian Mantle drop 18%, got {rm_rows[0]}"

    fc_rows = cur.execute("""
        WITH RECURSIVE chain(id, name, previous_id, depth) AS (
            SELECT id, name, previous_id, 1 FROM charms WHERE name = 'Frost Charm I'
            UNION ALL
            SELECT c.id, c.name, c.previous_id, chain.depth + 1
            FROM charms c JOIN chain ON c.previous_id = chain.id
        )
        SELECT name FROM chain ORDER BY depth
    """).fetchall()
    assert [r[0] for r in fc_rows] == [
        "Frost Charm I", "Frost Charm II", "Frost Charm III", "Frost Charm IV", "Frost Charm V"
    ], f"Unexpected Frost Charm chain: {fc_rows}"

    gl_crystal = cur.execute("""
        SELECT g.region, g.node_type FROM guides.gl_gathering g
        JOIN items i ON i.id = g.item_id WHERE i.name = 'Guiding Reef Crystal'
    """).fetchone()
    assert gl_crystal == ("Coral", "Giant Mining Outcrop"), f"Unexpected Guiding Reef Crystal: {gl_crystal}"

    ala_hz = cur.execute("""
        SELECT COUNT(*) FROM monster_hitzones mh
        JOIN monsters m ON m.id = mh.monster_id WHERE m.name = 'Alatreon'
    """).fetchone()[0]
    assert ala_hz >= 14, f"Expected Alatreon multi-phase hitzones, got {ala_hz}"

    fts_hits = cur.execute("SELECT title FROM search_index WHERE search_index MATCH 'charm es*'").fetchall()
    assert any("Frost Charm" in r[0] for r in fts_hits), f"Indonesian alias FTS failed: {fts_hits}"

    # Fase 2 checks.
    legiana = cur.execute(
        "SELECT region, tempered_min_level FROM guides.gl_monster_spawns WHERE monster_name = 'Legiana' ORDER BY id"
    ).fetchall()
    assert ("Coral", 5) in legiana and ("Tundra", 5) in legiana, f"Unexpected Legiana GL spawns: {legiana}"
    rajang_volcanic = cur.execute(
        "SELECT normal_min_level, tempered_min_level FROM guides.gl_monster_spawns WHERE monster_name = 'Rajang' AND region = 'Volcanic'"
    ).fetchone()
    assert rajang_volcanic == (3, 7), f"Unexpected Rajang Volcanic spawn: {rajang_volcanic}"
    temporal = cur.execute(
        "SELECT COUNT(*) FROM guides.unlock_steps WHERE chain_id = 'tool-temporal-mantle'"
    ).fetchone()[0]
    assert temporal == 5, f"Expected 5 Temporal Mantle steps, got {temporal}"
    prep = cur.execute(
        "SELECT COUNT(*) FROM guides.canteen_ingredients WHERE group_key = 'Preparation' AND food_type = 'Drink'"
    ).fetchone()[0]
    assert prep == 6, f"Expected 6 Preparation drinks, got {prep}"
    total_ing = cur.execute("SELECT COUNT(*) FROM guides.canteen_ingredients").fetchone()[0]
    assert total_ing == 114, f"Expected 114 canteen ingredients, got {total_ing}"

    facility_steps = cur.execute(
        "SELECT COUNT(*) FROM guides.unlock_steps WHERE chain_id = 'facility-botanical-research'"
    ).fetchone()[0]
    assert facility_steps == 13, f"Expected 13 Botanical Research steps, got {facility_steps}"

    aug_r10_attack = cur.execute(
        """SELECT i.item_name, i.qty FROM guides.augment_weapon_recipe_items i
           JOIN guides.augment_weapon_recipes r ON r.id = i.recipe_id
           WHERE r.rarity = 10 AND r.augment = 'Attack Increase' AND r.level = 1 ORDER BY i.sort_order"""
    ).fetchall()
    assert aug_r10_attack == [("Flickering Flamepelt", 9), ("Fierce Dragonvein Bone", 3), ("Wasteland Cragbone", 5)], (
        f"Unexpected R10 Attack Lv 1 augment: {aug_r10_attack}"
    )
    aug_counts = cur.execute(
        "SELECT rarity, COUNT(*) FROM guides.augment_weapon_recipes GROUP BY rarity ORDER BY rarity"
    ).fetchall()
    assert aug_counts == [(10, 27), (11, 25), (12, 19)], f"Unexpected weapon augment recipe counts: {aug_counts}"

    gs_end = cur.execute(
        "SELECT level FROM guides.build_skills WHERE build_id = 'gs-endgame' AND variant = 'meta' AND skill_name = 'Agitator'"
    ).fetchone()
    assert gs_end and gs_end[0] == 7, f"Expected Agitator 7 (Inheritance) on gs-endgame, got {gs_end}"
    free_budget_lv4 = cur.execute(
        "SELECT COUNT(*) FROM guides.build_decos WHERE variant = 'budget' AND slot >= 4"
    ).fetchone()[0]
    assert free_budget_lv4 == 0, "Budget variants must not use Lv 4 decorations"
    pb_count = cur.execute("SELECT COUNT(*) FROM guides.pb_weapons").fetchone()[0]
    assert pb_count == 14, f"Expected 14 weapon playbooks, got {pb_count}"
    stage_cov = cur.execute(
        "SELECT COUNT(DISTINCT weapon_type || stage) FROM guides.builds WHERE stage IN ('low-rank', 'high-rank')"
    ).fetchone()[0]
    assert stage_cov == 28, f"Expected LR and HR builds for 14 weapons, got {stage_cov}"
    sealed_grp = cur.execute(
        "SELECT odds_json FROM guides.deco_invest_groups WHERE monsters_json LIKE '%Velkhana%'"
    ).fetchone()
    assert sealed_grp and json.loads(sealed_grp[0]) == {"Carved Feystone": 60, "Sealed Feystone": 40}, sealed_grp
    wex3 = cur.execute(
        "SELECT affinity, affinity_wound FROM guides.calc_skill_levels WHERE skill = 'Weakness Exploit' AND level = 3"
    ).fetchone()
    assert wex3 == (30, 20), f"Expected Weakness Exploit 3 = 30% + 20% on wounds, got {wex3}"
    cb3 = cur.execute("SELECT crit_bonus FROM guides.calc_skill_levels WHERE skill = 'Critical Boost' AND level = 3").fetchone()
    assert cb3 == (40,), cb3
    hr_phase = json.loads(cur.execute("SELECT group_ids_json FROM guides.deco_phases WHERE stage = 'high-rank'").fetchone()[0])
    assert all(g.startswith("hr-") for g in hr_phase), hr_phase
    ammo_rows = cur.execute("SELECT COUNT(*) FROM weapon_ammo").fetchone()[0]
    assert ammo_rows > 3000, f"Expected bowgun ammo rows, got {ammo_rows}"
    vor = cur.execute(
        """SELECT a.clip FROM weapon_ammo a JOIN weapons w ON w.ammo_config = a.ammo_config
           WHERE w.name = 'Vor Buster' AND a.ammo = 'normal' AND a.level = 3"""
    ).fetchone()
    assert vor and vor[0] == 8, f"Expected Vor Buster Normal 3 clip 8, got {vor}"
    tf_gl = cur.execute(
        "SELECT shelling, shelling_level FROM weapons WHERE name = 'True Fatalis Gunlance'"
    ).fetchone()
    assert tf_gl == ("normal", 7), f"Expected True Fatalis Gunlance Normal Lv 7, got {tf_gl}"

    print("Verification PASSED: Rathian Mantle, Frost Charm I-V, Guiding Reef Crystal, Alatreon HZV, FTS5 alias, GL spawn matrix, unlock chains, canteen, weapon augments, builds, playbooks, decoration farming, calculator.")
    conn.close()


def main() -> None:
    guides_only = "--guides-only" in sys.argv
    if guides_only:
        # Rebuild guides.db from curated JSON against the existing game.db (raw dataset not required).
        build_guides_db()
        init_user_db()
        verify_databases()
        return

    if not RAW_DIR.exists():
        print(f"ERROR: Raw dataset directory not found at {RAW_DIR}", file=sys.stderr)
        print("Tip: jalankan 'python scripts/etl/build_databases.py --guides-only' untuk membangun ulang guides.db saja.", file=sys.stderr)
        sys.exit(1)

    build_game_db()
    build_guides_db()
    init_user_db()
    verify_databases()


if __name__ == "__main__":
    main()
