"""Affinity / Effective Raw calculator data and the skill threshold reference (Fase 4).

Skill numbers are parsed from the in-game level descriptions in game.db using the patterns in
data/curated/calculator/calc.json, so nothing is typed by hand. Weapon class multipliers are
cross-checked against MHWorldData's cfg.py whenever the raw dataset is present.
"""

from __future__ import annotations

import json
import pathlib
import re
import sqlite3
from decimal import Decimal

SCHEMA = """
    CREATE TABLE calc_skills (
        name TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        condition TEXT NOT NULL,
        label TEXT NOT NULL,
        max_level INTEGER NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE calc_skill_levels (
        skill TEXT NOT NULL,
        level INTEGER NOT NULL,
        attack INTEGER NOT NULL DEFAULT 0,
        affinity INTEGER NOT NULL DEFAULT 0,
        affinity_wound INTEGER NOT NULL DEFAULT 0,
        crit_bonus INTEGER,
        description TEXT NOT NULL,
        PRIMARY KEY (skill, level)
    );

    CREATE TABLE calc_weapon_classes (
        weapon_type TEXT PRIMARY KEY,
        multiplier REAL NOT NULL
    );

    CREATE TABLE calc_reference (
        skill TEXT NOT NULL,
        slug TEXT NOT NULL,
        level INTEGER NOT NULL,
        description TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        PRIMARY KEY (skill, level)
    );
"""

CFG_TYPE_NAMES = {
    "GREAT_SWORD": "great-sword", "LONG_SWORD": "long-sword", "SWORD_AND_SHIELD": "sword-and-shield",
    "DUAL_BLADES": "dual-blades", "HAMMER": "hammer", "HUNTING_HORN": "hunting-horn", "LANCE": "lance",
    "GUNLANCE": "gunlance", "SWITCH_AXE": "switch-axe", "CHARGE_BLADE": "charge-blade",
    "INSECT_GLAIVE": "insect-glaive", "LIGHT_BOWGUN": "light-bowgun", "HEAVY_BOWGUN": "heavy-bowgun", "BOW": "bow",
}


def build_calc(cur, game_db_path: pathlib.Path, curated_dir: pathlib.Path, raw_root: pathlib.Path,
               errors: list[str], put_meta) -> dict:
    cur.executescript(SCHEMA)
    cfg = json.loads((curated_dir / "calculator" / "calc.json").read_text(encoding="utf-8"))
    game = sqlite3.connect(game_db_path)

    # Weapon class multipliers.
    types_in_db = {t for (t,) in game.execute("SELECT DISTINCT weapon_type FROM weapons")}
    mult = cfg["weapon_multipliers"]
    if set(mult) != types_in_db:
        errors.append(f"calc: tipe senjata multiplier {sorted(set(mult) ^ types_in_db)} tidak cocok dengan game.db")
    cfg_py = raw_root / "mhdata" / "cfg.py"
    if cfg_py.exists():
        text = cfg_py.read_text(encoding="utf-8")
        block = text[text.index("weapon_multiplier"):]
        block = block[: block.index("}")]
        for key, val in re.findall(r"(\w+):\s*Decimal\(\"([\d.]+)\"\)", block):
            wt = CFG_TYPE_NAMES.get(key)
            if wt and Decimal(val) != Decimal(str(mult.get(wt))):
                errors.append(f"calc: multiplier {wt} {mult.get(wt)} berbeda dari MHWorldData {val}")
    for wt, m in mult.items():
        cur.execute("INSERT INTO calc_weapon_classes VALUES (?, ?)", (wt, m))

    # Skills: parse every level description.
    n_levels = 0
    for idx, sk in enumerate(cfg["skills"]):
        row = game.execute("SELECT id, slug FROM skills WHERE name = ?", (sk["name"],)).fetchone()
        if not row:
            errors.append(f"calc: skill '{sk['name']}' tidak ada di game.db")
            continue
        levels = game.execute(
            "SELECT level, description FROM skill_levels WHERE skill_id = ? ORDER BY level", (row[0],)
        ).fetchall()
        if not levels:
            errors.append(f"calc: skill '{sk['name']}' tanpa level")
            continue
        cur.execute("INSERT INTO calc_skills VALUES (?, ?, ?, ?, ?, ?)",
                    (sk["name"], row[1], sk["condition"], sk["label"], len(levels), idx))
        for level, desc in levels:
            vals = {"attack": 0, "affinity": 0, "affinity_wound": 0, "crit_bonus": None}
            for field, pattern in sk["fields"].items():
                optional = field.endswith("?")
                key = field.rstrip("?")
                m = re.search(pattern, desc)
                if m:
                    vals[key] = int(m.group(1))
                elif not optional:
                    errors.append(f"calc: {sk['name']} Lv{level} tidak cocok dengan pola {key}: {desc!r}")
            cur.execute("INSERT INTO calc_skill_levels VALUES (?, ?, ?, ?, ?, ?, ?)",
                        (sk["name"], level, vals["attack"], vals["affinity"], vals["affinity_wound"], vals["crit_bonus"], desc))
            n_levels += 1

    # Threshold reference: in-game text per level.
    for idx, name in enumerate(cfg["reference"]["skills"]):
        row = game.execute("SELECT id, slug FROM skills WHERE name = ?", (name,)).fetchone()
        if not row:
            errors.append(f"calc: skill referensi '{name}' tidak ada di game.db")
            continue
        for level, desc in game.execute(
            "SELECT level, description FROM skill_levels WHERE skill_id = ? ORDER BY level", (row[0],)
        ):
            cur.execute("INSERT INTO calc_reference VALUES (?, ?, ?, ?, ?)", (name, row[1], level, desc, idx))

    put_meta("calc_config", {
        "crit": cfg["crit"],
        "conditions": cfg["conditions"],
        "sources": cfg["_sources"],
        "reference_note": cfg["reference"]["note"],
    })
    game.close()
    return {"skills": len(cfg["skills"]), "levels": n_levels, "reference": len(cfg["reference"]["skills"])}
