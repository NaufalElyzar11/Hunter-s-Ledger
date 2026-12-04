"""Decoration farming guide.

Per-jewel odds (percent per feystone or Melding Ticket) come from
data/curated/decorations/jewel_odds.json. Rarity totals per feystone are derived from those
odds and each decoration's rarity in game.db, so every number on the page comes from one data set.
High Rank totals must equal the official table in farming.json; Master Rank differences against the
published Game8 table are stored as source conflicts.

The odds of each feystone per purple investigation box come from game.db monster_rewards, and quest
rewards (guaranteed rows and random rows) come from game.db quest_rewards.
"""

from __future__ import annotations

import json
import pathlib
import sqlite3
from collections import defaultdict

SCHEMA = """
    CREATE TABLE deco_feystones (
        name TEXT PRIMARY KEY,
        item_slug TEXT NOT NULL,
        kind TEXT NOT NULL,
        rank TEXT NOT NULL,
        rates_json TEXT NOT NULL,
        published_json TEXT,
        total REAL NOT NULL,
        complete INTEGER NOT NULL,
        note TEXT,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE deco_jewel_odds (
        deco_slug TEXT NOT NULL,
        source TEXT NOT NULL,
        pct REAL NOT NULL,
        PRIMARY KEY (deco_slug, source)
    );

    CREATE TABLE deco_jewel_notes (
        deco_slug TEXT PRIMARY KEY,
        data_source TEXT NOT NULL,
        note TEXT
    );

    CREATE TABLE deco_invest_groups (
        id TEXT PRIMARY KEY,
        rank TEXT NOT NULL,
        odds_json TEXT NOT NULL,
        rarity_chance_json TEXT NOT NULL,
        monsters_json TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );

    CREATE TABLE deco_quests (
        quest_id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        rank TEXT NOT NULL,
        stars INTEGER,
        guaranteed_json TEXT NOT NULL,
        rolls_json TEXT NOT NULL,
        rarity_guaranteed_json TEXT NOT NULL,
        rarity_roll_json TEXT NOT NULL,
        score REAL NOT NULL
    );

    CREATE TABLE deco_phases (
        stage TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        points_json TEXT NOT NULL,
        group_ids_json TEXT NOT NULL,
        sort_order INTEGER NOT NULL
    );
"""

FEYSTONES = ["Mysterious Feystone", "Glowing Feystone", "Worn Feystone", "Warped Feystone",
             "Ancient Feystone", "Carved Feystone", "Sealed Feystone"]


def _rarity_key(r: int) -> str:
    return str(r)


def build_deco_farming(cur, game_db_path: pathlib.Path, curated_dir: pathlib.Path, errors: list[str], put_meta, search_rows: list) -> dict:
    cur.executescript(SCHEMA)
    data = json.loads((curated_dir / "decorations" / "farming.json").read_text(encoding="utf-8"))
    jo = json.loads((curated_dir / "decorations" / "jewel_odds.json").read_text(encoding="utf-8"))
    game = sqlite3.connect(game_db_path)

    deco_rows = {n: (slug, rarity) for n, slug, rarity in game.execute("SELECT name, slug, rarity FROM decorations")}
    ticket_of = jo["ticket_tables"]  # internal melding table name -> ticket item name
    tables = FEYSTONES + list(ticket_of)

    # 1. Per-jewel odds: every game.db decoration must be covered, every source must be a known table.
    missing = sorted(set(deco_rows) - set(jo["jewels"]))
    if missing:
        errors.append(f"deco farming: {len(missing)} dekorasi game.db tanpa data peluang, misalnya {missing[:3]}")
    per_table_rarity: dict[str, dict[int, float]] = {t: defaultdict(float) for t in tables}
    for name, odds in jo["jewels"].items():
        if name not in deco_rows:
            errors.append(f"deco farming: dekorasi '{name}' tidak ada di game.db")
            continue
        slug, rarity = deco_rows[name]
        cur.execute("INSERT INTO deco_jewel_notes VALUES (?, ?, ?)",
                    (slug, jo["jewel_source"][name], jo.get("no_feystone_source_notes", {}).get(name)))
        for src, pct in odds.items():
            if src not in tables:
                errors.append(f"deco farming: sumber '{src}' pada {name} bukan feystone atau tabel Melding Ticket")
                continue
            display = ticket_of.get(src, src)
            cur.execute("INSERT INTO deco_jewel_odds VALUES (?, ?, ?)", (slug, display, pct))
            per_table_rarity[src][rarity] += pct
    for name, extra in jo.get("not_in_game_db", {}).items():
        for src, pct in extra["odds"].items():
            per_table_rarity[src][extra["rarity"]] += pct

    # 2. Rarity totals per feystone / ticket, derived from per-jewel odds.
    published = {f["name"]: f["rates"] for f in data["feystones"]}
    rates: dict[str, dict[str, float]] = {}
    conflicts = []
    order = 0
    for table in tables:
        by_r = per_table_rarity[table]
        total = sum(by_r.values())
        item_name = ticket_of.get(table, table)
        item = game.execute("SELECT slug FROM items WHERE name = ?", (item_name,)).fetchone()
        if not item:
            errors.append(f"deco farming: item '{item_name}' tidak ada di game.db")
            continue
        is_ticket = table in ticket_of
        complete = table not in jo.get("incomplete_tickets", {})
        if complete and abs(total - 100) > 0.1:
            errors.append(f"deco farming: peluang per jewel untuk {table} berjumlah {total:.3f}, bukan 100")
        rank = "HR" if table in FEYSTONES[:4] else "MR"
        r: dict[str, float] = {_rarity_key(k): round(v, 2) for k, v in sorted(by_r.items())}
        if rank == "MR" and not is_ticket:
            r["hr"] = round(sum(v for k, v in by_r.items() if k <= 8), 2)
        rates[item_name] = r
        pub = published.get(table)
        if pub and rank == "HR":
            for k, v in pub.items():
                if abs(r.get(k, 0) - v) > 0.05:
                    errors.append(f"deco farming: {table} Rarity {k} turunan {r.get(k, 0)} berbeda dari tabel resmi {v}")
        elif pub:
            derived_view = {"hr": r.get("hr", 0), **{k: v for k, v in r.items() if k != "hr" and int(k) >= 9}}
            diff = {k: (pub.get(k, 0), derived_view.get(k, 0)) for k in sorted(set(pub) | set(derived_view), key=lambda x: (x != "hr", x.zfill(2)))
                    if abs(pub.get(k, 0) - derived_view.get(k, 0)) >= 0.5}
            if diff:
                conflicts.append({"feystone": table, "published": pub, "derived": derived_view})
        cur.execute(
            "INSERT INTO deco_feystones VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (item_name, item[0], "ticket" if is_ticket else "feystone", rank, json.dumps(r),
             json.dumps(pub) if pub else None, round(total, 3), 1 if complete else 0,
             jo.get("incomplete_tickets", {}).get(table), order),
        )
        order += 1

    # 3. Purple investigation boxes, grouped by identical feystone odds per rank.
    rows = game.execute(
        """SELECT mr.rank, m.name, m.slug, i.name, mr.percentage
           FROM monster_rewards mr JOIN items i ON i.id = mr.item_id JOIN monsters m ON m.id = mr.monster_id
           WHERE mr.condition = 'Investigation (Purple)' AND i.name LIKE '%Feystone'
           ORDER BY mr.rank, m.id"""
    ).fetchall()
    per_monster: dict[tuple[str, str, str], dict[str, int]] = defaultdict(dict)
    for rank, mon, slug, feystone, pct in rows:
        if feystone in FEYSTONES:
            per_monster[(rank, mon, slug)][feystone] = pct
    groups: dict[tuple, list] = defaultdict(list)
    for (rank, mon, slug), odds in per_monster.items():
        groups[(rank, tuple(sorted(odds.items())))].append({"name": mon, "slug": slug})

    def chance_of(odds) -> dict[str, float]:
        chance: dict[str, float] = defaultdict(float)
        for feystone, pct in odds:
            for rarity, v in rates[feystone].items():
                chance[rarity] += pct * v / 100.0
        return chance

    group_ids: dict[tuple[str, str], str] = {}
    fey_order = {f: i for i, f in enumerate(FEYSTONES)}
    ordered = sorted(groups.items(), key=lambda g: (g[0][0] != "HR", sum(chance_of(g[0][1]).get(k, 0) for k in ("8", "12"))))
    counters = defaultdict(int)
    for idx, ((rank, odds), monsters) in enumerate(ordered):
        counters[rank] += 1
        gid = f"{rank.lower()}-{counters[rank]}"
        chance = chance_of(odds)
        cur.execute(
            "INSERT INTO deco_invest_groups VALUES (?, ?, ?, ?, ?, ?)",
            (gid, rank, json.dumps(dict(sorted(odds, key=lambda o: fey_order[o[0]]))),
             json.dumps({k: round(v, 2) for k, v in sorted(chance.items())}),
             json.dumps(monsters, ensure_ascii=False), idx),
        )
        for m in monsters:
            group_ids[(rank, m["name"])] = gid

    # 4. Quests that reward feystones or Melding Tickets. A reward group holds guaranteed rows (100%)
    #    and a random table whose rows are rolled; the number of rolls per clear is not in the data.
    q_rows = game.execute(
        """SELECT q.id, q.name, q.category, q.rank, q.stars, qr.reward_group, i.name, qr.stack, qr.percentage
           FROM quest_rewards qr JOIN quests q ON q.id = qr.quest_id JOIN items i ON i.id = qr.item_id
           ORDER BY q.id, qr.reward_group, qr.id"""
    ).fetchall()
    quests: dict[int, dict] = {}
    for qid, qname, cat, rank, stars, grp, item, stack, pct in q_rows:
        q = quests.setdefault(qid, {"name": qname, "category": cat, "rank": rank, "stars": stars, "g": [], "r": []})
        if item not in rates:
            continue
        if pct == 100:
            q["g"].append({"item": item, "qty": stack})
        else:
            q["r"].append({"group": grp, "item": item, "qty": stack, "pct": pct})
    n_quests = 0
    for qid, q in quests.items():
        if not q["g"] and not q["r"]:
            continue
        rg: dict[str, float] = defaultdict(float)
        rr: dict[str, float] = defaultdict(float)
        for g in q["g"]:
            for k, v in rates[g["item"]].items():
                if k != "hr":
                    rg[k] += g["qty"] * v / 100.0
        for r_ in q["r"]:
            for k, v in rates[r_["item"]].items():
                if k != "hr":
                    rr[k] += r_["pct"] / 100.0 * r_["qty"] * v / 100.0
        top = ("11", "12") if q["rank"] == "MR" else ("7", "8")
        score = sum(rg.get(k, 0) for k in top) * 1000 + sum(rr.get(k, 0) for k in top)
        cur.execute(
            "INSERT INTO deco_quests VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (qid, q["name"], q["category"], q["rank"], q["stars"], json.dumps(q["g"]), json.dumps(q["r"]),
             json.dumps({k: round(v, 3) for k, v in sorted(rg.items(), key=lambda x: int(x[0]))}),
             json.dumps({k: round(v, 4) for k, v in sorted(rr.items(), key=lambda x: int(x[0]))}), score),
        )
        n_quests += 1

    # 5. Farming plan per stage.
    for idx, ph in enumerate(data["phases"]):
        gids = []
        ph_rank = "HR" if ph["stage"] == "high-rank" else "MR"
        for mon in ph["group_of"]:
            gid = group_ids.get((ph_rank, mon))
            if not gid:
                errors.append(f"deco farming fase {ph['stage']}: monster '{mon}' tidak punya data investigasi ungu")
            elif gid not in gids:
                gids.append(gid)
        cur.execute(
            "INSERT INTO deco_phases VALUES (?, ?, ?, ?, ?)",
            (ph["stage"], ph["title"], json.dumps(ph["points"], ensure_ascii=False), json.dumps(gids), idx),
        )
    put_meta("deco_melder_tips", data.get("melder_tips", []))
    put_meta("deco_steamworks", data.get("steamworks", {}))
    qnotes = {k: v for k, v in data.get("quest_notes", {}).items() if not k.startswith("_")}
    known_q = {q["name"] for q in quests.values()}
    for qn in qnotes:
        if qn not in known_q:
            errors.append(f"deco farming: catatan quest '{qn}' tidak cocok dengan quest di game.db")
    put_meta("deco_quest_notes", {"notes": qnotes, "source": data.get("quest_notes", {}).get("_source")})
    put_meta("deco_sources", data.get("_sources", []) + [f"Peluang per jewel: {s}" for s in jo["_sources"]])
    put_meta("deco_conflicts", conflicts)
    put_meta("deco_not_in_game_db", [{"name": k, **{kk: vv for kk, vv in v.items() if kk != "odds"}} for k, v in jo.get("not_in_game_db", {}).items()])

    # Decorations become searchable and open the farming page.
    for deco_id, slug, name, slot, rarity, s1, s2 in game.execute(
        "SELECT id, slug, name, slot, rarity, skill1_name, skill2_name FROM decorations"
    ):
        skills = " ".join(x for x in (s1, s2) if x)
        search_rows.append(("decoration", slug, slug, f"R{rarity}", name, f"Dekorasi slot {slot} · {skills}",
                            f"jewel dekorasi deco {skills.lower()}"))
    game.close()
    return {"tables": len(rates), "jewels": len(jo["jewels"]), "groups": len(groups), "quests": n_quests,
            "phases": len(data["phases"]), "conflicts": len(conflicts)}
