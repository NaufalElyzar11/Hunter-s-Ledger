"""Fase 3 content: Contextual Build Explorer (F3) and Weapon Playbook (F5).

Every equipment name in data/curated/builds and data/curated/playbooks is validated against
game.db, and every build is run through the loadout calculator so the stored skill totals and
slot usage come from game data, not from hand-typed numbers.
"""

from __future__ import annotations

import json
import pathlib
import sqlite3

from build_calc import ARMOR_PARTS, LoadoutCalculator

WEAPON_TYPES = [
    ("great-sword", "Great Sword"),
    ("long-sword", "Long Sword"),
    ("sword-and-shield", "Sword & Shield"),
    ("dual-blades", "Dual Blades"),
    ("hammer", "Hammer"),
    ("hunting-horn", "Hunting Horn"),
    ("lance", "Lance"),
    ("gunlance", "Gunlance"),
    ("switch-axe", "Switch Axe"),
    ("charge-blade", "Charge Blade"),
    ("insect-glaive", "Insect Glaive"),
    ("light-bowgun", "Light Bowgun"),
    ("heavy-bowgun", "Heavy Bowgun"),
    ("bow", "Bow"),
]

STAGES = [
    ("low-rank", "Low Rank"),
    ("high-rank", "High Rank"),
    ("early-mr", "Awal MR (MR 1-6)"),
    ("mid-mr", "Pertengahan Story (Barioth sampai Velkhana)"),
    ("pre-shara", "Menjelang Shara Ishvalda"),
    ("post-story", "Post-Story (MR 24-69)"),
    ("pre-fatalis", "Pre-Alatreon / Pre-Fatalis (MR 70-99+)"),
    ("endgame", "Endgame (Fatalis / AT Velkhana)"),
]

CONTEXTS = [
    ("general", "Berburu Umum"),
    ("anti-alatreon-fire", "Anti-Alatreon (Fire Active)"),
    ("anti-alatreon-ice", "Anti-Alatreon (Ice Active)"),
    ("anti-fatalis", "Anti-Fatalis"),
]

SITUATIONS = {"neutral", "max-dps", "wake-up", "maintain"}
POSITIONS = {"stick", "hit-run", "mid", "long"}
COMMITMENTS = {"low", "mid", "high"}
DEFENSES = {"guard", "counter", "evade", "iframe", "mobility"}

SCHEMA = """
    CREATE TABLE control_tokens (
        token TEXT PRIMARY KEY,
        xbox TEXT NOT NULL,
        ps TEXT NOT NULL,
        pc TEXT NOT NULL
    );

    CREATE TABLE pb_weapons (
        weapon_type TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        summary TEXT NOT NULL,
        clutch_weight TEXT NOT NULL,
        clutch_hits INTEGER NOT NULL,
        clutch_note TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE pb_archetypes (
        id TEXT PRIMARY KEY,
        weapon_type TEXT NOT NULL,
        name TEXT NOT NULL,
        summary TEXT NOT NULL,
        position TEXT NOT NULL,
        commitment TEXT NOT NULL,
        defense_json TEXT NOT NULL,
        core_mechanic TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE pb_skills (
        archetype_id TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('required', 'comfort')),
        skill_name TEXT NOT NULL,
        level INTEGER NOT NULL,
        reason TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE pb_combos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        archetype_id TEXT NOT NULL,
        situation TEXT NOT NULL,
        name TEXT NOT NULL,
        note TEXT NOT NULL,
        steps_json TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE build_loadouts (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        notes TEXT NOT NULL
    );

    CREATE TABLE builds (
        id TEXT PRIMARY KEY,
        weapon_type TEXT NOT NULL,
        stage TEXT NOT NULL,
        archetype_id TEXT,
        title TEXT NOT NULL,
        weapon_id INTEGER NOT NULL,
        weapon_slug TEXT NOT NULL,
        weapon_name TEXT NOT NULL,
        loadout_id TEXT NOT NULL,
        charm_id INTEGER,
        charm_slug TEXT,
        charm_name TEXT,
        why_json TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        focus_ammo TEXT,
        focus_ammo_level INTEGER,
        coating TEXT
    );

    CREATE TABLE build_contexts (
        build_id TEXT NOT NULL,
        context TEXT NOT NULL,
        PRIMARY KEY (build_id, context)
    );

    CREATE TABLE build_armor (
        build_id TEXT NOT NULL,
        part TEXT NOT NULL,
        armor_id INTEGER NOT NULL,
        armor_slug TEXT NOT NULL,
        armor_name TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE build_tools (
        build_id TEXT NOT NULL,
        tool_name TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE build_decos (
        build_id TEXT NOT NULL,
        variant TEXT NOT NULL CHECK (variant IN ('meta', 'budget')),
        deco_id INTEGER NOT NULL,
        deco_slug TEXT NOT NULL,
        deco_name TEXT NOT NULL,
        slot INTEGER NOT NULL,
        count INTEGER NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE build_skills (
        build_id TEXT NOT NULL,
        variant TEXT NOT NULL,
        skill_name TEXT NOT NULL,
        level INTEGER NOT NULL,
        cap INTEGER NOT NULL,
        raw INTEGER NOT NULL,
        sources_json TEXT NOT NULL
    );

    CREATE TABLE build_set_bonuses (
        build_id TEXT NOT NULL,
        bonus TEXT NOT NULL,
        skill TEXT NOT NULL,
        pieces INTEGER NOT NULL,
        required INTEGER NOT NULL,
        active INTEGER NOT NULL
    );

    CREATE TABLE build_slots (
        build_id TEXT NOT NULL,
        variant TEXT NOT NULL,
        slots_total_json TEXT NOT NULL,
        slots_free_json TEXT NOT NULL,
        PRIMARY KEY (build_id, variant)
    );

    CREATE TABLE matchups (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        skill TEXT NOT NULL,
        level INTEGER NOT NULL,
        note TEXT NOT NULL,
        monsters_json TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE matchup_decos (
        matchup_id TEXT NOT NULL,
        deco_id INTEGER NOT NULL,
        deco_slug TEXT NOT NULL,
        deco_name TEXT NOT NULL,
        slot INTEGER NOT NULL,
        count INTEGER NOT NULL,
        sort_order INTEGER NOT NULL
    );
"""


def _load(path: pathlib.Path) -> dict:
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def _parse_input(text: str, tokens: set[str]) -> list[str]:
    """'hold R2', 'release R2', 'R2+C' -> list of tokens; raises ValueError on unknown tokens."""
    body = text
    for prefix in ("hold ", "release "):
        if body.startswith(prefix):
            body = body[len(prefix):]
    parts = body.split("+")
    for p in parts:
        if p not in tokens:
            raise ValueError(f"token input '{p}' tidak dikenal")
    return parts


def build_phase3(
    cur: sqlite3.Cursor,
    game_db_path: pathlib.Path,
    curated_dir: pathlib.Path,
    errors: list[str],
    put_meta,
    search_rows: list,
    monster_names: set[str],
) -> dict[str, int]:
    cur.executescript(SCHEMA)
    game = sqlite3.connect(game_db_path)
    calc = LoadoutCalculator(game)
    weapon_types = {k for k, _ in WEAPON_TYPES}
    stage_keys = {k for k, _ in STAGES}
    context_keys = {k for k, _ in CONTEXTS}
    tool_names = {r[0] for r in game.execute("SELECT name FROM tools")}
    skill_names = set(calc.skill_max)

    put_meta("build_stages", [{"key": k, "label": v} for k, v in STAGES])
    put_meta("build_contexts", [{"key": k, "label": v} for k, v in CONTEXTS])
    put_meta("weapon_types", [{"key": k, "label": v} for k, v in WEAPON_TYPES])

    # Controls ------------------------------------------------------------
    pb_dir = curated_dir / "playbooks"
    controls = _load(pb_dir / "_controls.json")
    for token, m in controls["tokens"].items():
        cur.execute("INSERT INTO control_tokens VALUES (?, ?, ?, ?)", (token, m["xbox"], m["ps"], m["pc"]))
    put_meta("controls_note", controls.get("_note", ""))
    put_meta("controls_sources", controls.get("sources", []))
    token_set = set(controls["tokens"])

    # Playbooks -----------------------------------------------------------
    archetype_weapon: dict[str, str] = {}
    order = {k: i for i, (k, _) in enumerate(WEAPON_TYPES)}
    for path in sorted(pb_dir.glob("*.json")):
        if path.name.startswith("_"):
            continue
        pb = _load(path)
        wt = pb["weapon_type"]
        ctx = f"playbook {path.name}"
        if wt not in weapon_types:
            errors.append(f"{ctx}: weapon_type '{wt}' tidak dikenal")
            continue
        clutch = pb["clutch"]
        if clutch["weight"] not in ("light", "heavy") or clutch["tenderize_hits"] not in (1, 2):
            errors.append(f"{ctx}: data clutch tidak valid")
        cur.execute(
            "INSERT INTO pb_weapons VALUES (?, ?, ?, ?, ?, ?, ?)",
            (wt, pb["label"], pb["summary"], clutch["weight"], clutch["tenderize_hits"], clutch["note"], order[wt]),
        )
        search_rows.append(("playbook", wt, wt, "Playbook", f"Playbook {pb['label']}",
                            "Arketipe, posisi, combo, dan skill prioritas", f"playbook panduan cara main {pb['label'].lower()} combo"))
        for a_idx, arch in enumerate(pb["archetypes"]):
            aid = arch["id"]
            actx = f"{ctx} arketipe {aid}"
            if aid in archetype_weapon:
                errors.append(f"{actx}: id arketipe duplikat")
            archetype_weapon[aid] = wt
            if arch["position"] not in POSITIONS:
                errors.append(f"{actx}: posisi '{arch['position']}' tidak dikenal")
            if arch["commitment"] not in COMMITMENTS:
                errors.append(f"{actx}: komitmen '{arch['commitment']}' tidak dikenal")
            bad_def = [d for d in arch["defense"] if d not in DEFENSES]
            if bad_def:
                errors.append(f"{actx}: mekanik bertahan tidak dikenal {bad_def}")
            cur.execute(
                "INSERT INTO pb_archetypes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (aid, wt, arch["name"], arch["summary"], arch["position"], arch["commitment"],
                 json.dumps(arch["defense"]), arch["core_mechanic"], a_idx),
            )
            for kind in ("required", "comfort"):
                for s_idx, sk in enumerate(arch.get(f"skills_{kind}", [])):
                    if sk["skill"] not in skill_names:
                        errors.append(f"{actx}: skill '{sk['skill']}' tidak ada di game.db")
                    elif sk["level"] > calc.skill_max[sk["skill"]]:
                        errors.append(f"{actx}: {sk['skill']} Lv {sk['level']} melebihi batas {calc.skill_max[sk['skill']]}")
                    cur.execute(
                        "INSERT INTO pb_skills VALUES (?, ?, ?, ?, ?, ?)",
                        (aid, kind, sk["skill"], sk["level"], sk["reason"], s_idx),
                    )
            for c_idx, combo in enumerate(arch["combos"]):
                if combo["situation"] not in SITUATIONS:
                    errors.append(f"{actx}: situasi combo '{combo['situation']}' tidak dikenal")
                steps = []
                for st in combo["steps"]:
                    try:
                        toks = _parse_input(st["input"], token_set)
                    except ValueError as exc:
                        errors.append(f"{actx} combo '{combo['name']}': {exc}")
                        toks = []
                    mode = "hold" if st["input"].startswith("hold ") else "release" if st["input"].startswith("release ") else "press"
                    steps.append({"tokens": toks, "mode": mode, "move": st["move"]})
                cur.execute(
                    "INSERT INTO pb_combos (archetype_id, situation, name, note, steps_json, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
                    (aid, combo["situation"], combo["name"], combo.get("note", ""), json.dumps(steps, ensure_ascii=False), c_idx),
                )

    # Builds --------------------------------------------------------------
    b_dir = curated_dir / "builds"
    loadouts = {lo["id"]: lo for lo in _load(b_dir / "loadouts.json")["loadouts"]}
    for lo in loadouts.values():
        cur.execute("INSERT INTO build_loadouts VALUES (?, ?, ?)", (lo["id"], lo["label"], lo.get("notes", "")))
        for t in lo.get("tools", []):
            if t not in tool_names:
                errors.append(f"loadout {lo['id']}: tool '{t}' tidak ada di game.db")

    seen_ids: set[str] = set()
    counts = {"builds": 0}
    sort_idx = 0
    for path in sorted(b_dir.glob("*.json")):
        if path.name in ("loadouts.json", "matchups.json"):
            continue
        data = _load(path)
        wt = data["weapon_type"]
        if wt not in weapon_types:
            errors.append(f"builds {path.name}: weapon_type '{wt}' tidak dikenal")
            continue
        for b in data["builds"]:
            bid = b["id"]
            ctx = f"build {bid}"
            if bid in seen_ids:
                errors.append(f"{ctx}: id duplikat")
            seen_ids.add(bid)
            if b["stage"] not in stage_keys:
                errors.append(f"{ctx}: tahap '{b['stage']}' tidak dikenal")
            bad_ctx = [c for c in b["contexts"] if c not in context_keys]
            if bad_ctx or not b["contexts"]:
                errors.append(f"{ctx}: konteks tidak dikenal {bad_ctx}")
            arch = b.get("archetype")
            if arch and archetype_weapon.get(arch) != wt:
                errors.append(f"{ctx}: arketipe '{arch}' bukan milik {wt}")
            lo = loadouts.get(b["loadout"])
            if not lo:
                errors.append(f"{ctx}: loadout '{b['loadout']}' tidak ada")
                continue
            charm_name = b.get("charm", lo.get("charm"))
            w = calc.weapon(b["weapon"])
            if not w:
                errors.append(f"{ctx}: senjata '{b['weapon']}' tidak ada di game.db")
                continue
            charm_row = calc.charm(charm_name) if charm_name else None

            # Ranged: the focus ammo must exist on this bowgun, the coating on this bow.
            focus_ammo = focus_level = None
            if b.get("focus_ammo"):
                fa = b["focus_ammo"]
                focus_ammo, focus_level = (fa[:-1], int(fa[-1])) if fa[-1].isdigit() else (fa, 1)
                cfg = game.execute("SELECT ammo_config FROM weapons WHERE id = ?", (w[0],)).fetchone()[0]
                hit = game.execute(
                    "SELECT clip FROM weapon_ammo WHERE ammo_config = ? AND ammo = ? AND level = ?",
                    (cfg, focus_ammo, focus_level),
                ).fetchone()
                if not hit:
                    errors.append(f"{ctx}: ammo '{fa}' tidak tersedia di {b['weapon']}")
            elif wt in ("light-bowgun", "heavy-bowgun"):
                errors.append(f"{ctx}: build bowgun wajib punya focus_ammo")
            coating = b.get("coating")
            if coating:
                if coating not in ("close", "power", "paralysis", "poison", "sleep", "blast"):
                    errors.append(f"{ctx}: coating '{coating}' tidak dikenal")
                else:
                    ok = game.execute(
                        f"SELECT {coating} FROM weapon_bow_coatings WHERE weapon_id = ?", (w[0],)
                    ).fetchone()
                    if not ok or not ok[0]:
                        errors.append(f"{ctx}: {b['weapon']} tidak mendukung coating {coating}")

            variant_results = {}
            for variant in ("meta", "budget"):
                decos = b["decorations"][variant]
                res = calc.compute(b["weapon"], wt, lo["armor"], charm_name, decos, f"{ctx} ({variant})")
                errors.extend(res.errors)
                variant_results[variant] = res
                if variant == "budget":
                    for d in decos:
                        row = calc.decoration(d["name"])
                        if row and row[3] >= 4:
                            errors.append(f"{ctx}: opsi budget tidak boleh memakai dekorasi Lv 4 ({d['name']})")
                for d_idx, d in enumerate(decos):
                    row = calc.decoration(d["name"])
                    if row:
                        cur.execute(
                            "INSERT INTO build_decos VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                            (bid, variant, row[0], row[1], row[2], row[3], int(d["count"]), d_idx),
                        )
                for skill, info in res.skills.items():
                    cur.execute(
                        "INSERT INTO build_skills VALUES (?, ?, ?, ?, ?, ?, ?)",
                        (bid, variant, skill, info["level"], info["cap"], info["raw"], json.dumps(info["sources"], ensure_ascii=False)),
                    )
                cur.execute(
                    "INSERT INTO build_slots VALUES (?, ?, ?, ?)",
                    (bid, variant, json.dumps(res.slots_total), json.dumps(res.slots_free)),
                )

            # Rank gates: Low Rank builds use LR gear and no decorations; High Rank builds stay within HR gear and jewels.
            if wt == "gunlance" and b["archetype"] in ("gl-normal", "gl-long", "gl-wide"):
                shell = game.execute("SELECT shelling FROM weapons WHERE id = ?", (w[0],)).fetchone()[0]
                if shell != b["archetype"].split("-", 1)[1]:
                    errors.append(f"{ctx}: arketipe {b['archetype']} tidak cocok dengan shelling {shell or 'kosong'} pada {b['weapon']}")
            if b["stage"] in ("low-rank", "high-rank"):
                rank = "LR" if b["stage"] == "low-rank" else "HR"
                lo_rar = (1, 4) if rank == "LR" else (5, 8)
                if not (lo_rar[0] <= (w[4] or 0) <= lo_rar[1]):
                    errors.append(f"{ctx}: senjata {b['weapon']} Rarity {w[4]} bukan gear {rank}")
                for part in ARMOR_PARTS:
                    arow = game.execute("SELECT rank FROM armors WHERE name = ?", (lo["armor"][part],)).fetchone()
                    if not arow or arow[0] != rank:
                        errors.append(f"{ctx}: armor {lo['armor'][part]} bukan armor {rank}")
                for variant in ("meta", "budget"):
                    for d in b["decorations"][variant]:
                        rar = game.execute("SELECT rarity FROM decorations WHERE name = ?", (d["name"],)).fetchone()
                        if rank == "LR":
                            errors.append(f"{ctx}: build Low Rank tidak boleh memakai dekorasi ({d['name']})")
                        elif rar and rar[0] > (8 if variant == "meta" else 6):
                            errors.append(f"{ctx}: dekorasi {d['name']} Rarity {rar[0]} melebihi batas High Rank {variant}")

            for skill, lvl in (b.get("expect") or {}).items():
                got = variant_results["meta"].skills.get(skill, {}).get("level", 0)
                if got < lvl:
                    errors.append(f"{ctx}: skill {skill} hanya Lv {got}, diharapkan minimal Lv {lvl}")

            for sb in variant_results["meta"].set_bonuses:
                cur.execute(
                    "INSERT INTO build_set_bonuses VALUES (?, ?, ?, ?, ?, ?)",
                    (bid, sb["bonus"], sb["skill"], sb["pieces"], sb["required"], 1 if sb["active"] else 0),
                )
            for p_idx, part in enumerate(ARMOR_PARTS):
                a = calc.armor(lo["armor"][part])
                if a:
                    cur.execute(
                        "INSERT INTO build_armor VALUES (?, ?, ?, ?, ?, ?)",
                        (bid, part, a[0], a[1], a[2], p_idx),
                    )
            for t_idx, t in enumerate(lo.get("tools", [])):
                cur.execute("INSERT INTO build_tools VALUES (?, ?, ?)", (bid, t, t_idx))
            for c in b["contexts"]:
                cur.execute("INSERT INTO build_contexts VALUES (?, ?)", (bid, c))
            cur.execute(
                "INSERT INTO builds VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (bid, wt, b["stage"], arch, b["title"], w[0], w[1], w[2], lo["id"],
                 charm_row[0] if charm_row else None, charm_row[1] if charm_row else None,
                 charm_row[2] if charm_row else None, json.dumps(b["why"], ensure_ascii=False), sort_idx,
                 focus_ammo, focus_level, coating),
            )
            sort_idx += 1
            counts["builds"] += 1
            search_rows.append(("build", bid, bid, "Build", b["title"],
                                f"Build {dict(STAGES).get(b['stage'], b['stage'])}",
                                f"build loadout set {wt.replace('-', ' ')} {' '.join(b['contexts']).replace('-', ' ')} {b['weapon'].lower()}"))

    # Matchups ------------------------------------------------------------
    for m_idx, m in enumerate(_load(b_dir / "matchups.json")["matchups"]):
        ctx = f"matchup {m['id']}"
        for mon in m["monsters"]:
            if mon not in monster_names:
                errors.append(f"{ctx}: monster '{mon}' tidak ada di game.db")
        total = 0
        for d_idx, d in enumerate(m["decorations"]):
            row = calc.decoration(d["name"])
            if not row:
                errors.append(f"{ctx}: dekorasi '{d['name']}' tidak ada di game.db")
                continue
            if row[4] == m["skill"]:
                total += row[5] * d["count"]
            elif row[6] == m["skill"]:
                total += (row[7] or 0) * d["count"]
            cur.execute(
                "INSERT INTO matchup_decos VALUES (?, ?, ?, ?, ?, ?, ?)",
                (m["id"], row[0], row[1], row[2], row[3], d["count"], d_idx),
            )
        if total != m["level"]:
            errors.append(f"{ctx}: dekorasi memberi {m['skill']} Lv {total}, bukan Lv {m['level']}")
        cur.execute(
            "INSERT INTO matchups VALUES (?, ?, ?, ?, ?, ?, ?)",
            (m["id"], m["title"], m["skill"], m["level"], m["note"], json.dumps(m["monsters"]), m_idx),
        )

    game.close()
    counts["playbooks"] = cur.execute("SELECT COUNT(*) FROM pb_weapons").fetchone()[0]
    counts["archetypes"] = cur.execute("SELECT COUNT(*) FROM pb_archetypes").fetchone()[0]
    return counts
