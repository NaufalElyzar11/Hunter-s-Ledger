"""Loadout calculator for curated builds (Fase 3).

Computes total skill levels and checks that every decoration fits the slots of the chosen
weapon and armor, using only game.db. The ETL uses it to reject curated builds that do not
work in-game, and stores the computed totals so the app never shows hand-typed skill numbers.
"""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass, field

ARMOR_PARTS = ("head", "chest", "arms", "waist", "legs")


@dataclass
class LoadoutResult:
    skills: dict[str, dict] = field(default_factory=dict)  # name -> {level, cap, raw, sources}
    set_bonuses: list[dict] = field(default_factory=list)  # {bonus, skill, pieces, required, active}
    slots_total: list[int] = field(default_factory=list)
    slots_free: list[int] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


class LoadoutCalculator:
    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn
        self.skill_max = {
            name: lvl
            for name, lvl in conn.execute(
                "SELECT s.name, MAX(l.level) FROM skills s JOIN skill_levels l ON l.skill_id = s.id GROUP BY s.id"
            )
        }
        # Secret skills raise the cap of the skill they unlock; Inheritance unlocks every secret.
        self.secret_unlocks = {
            name: unlocks for name, unlocks in conn.execute("SELECT name, unlocks FROM skills WHERE unlocks IS NOT NULL AND unlocks != ''")
        }
        self.unlockable = set(self.secret_unlocks.values())
        self.bonus_rows = {
            r[0]: r for r in conn.execute(
                "SELECT name, skill1_name, skill1_required, skill2_name, skill2_required FROM armorset_bonuses"
            )
        }

    # Lookups -------------------------------------------------------------
    def weapon(self, name: str):
        return self.conn.execute(
            "SELECT id, slug, name, weapon_type, rarity, slot_1, slot_2, slot_3, skill_name FROM weapons WHERE name = ?",
            (name,),
        ).fetchone()

    def armor(self, name: str):
        return self.conn.execute(
            "SELECT id, slug, name, armor_type, rarity, slot_1, slot_2, slot_3, armorset_bonus FROM armors WHERE name = ?",
            (name,),
        ).fetchone()

    def charm(self, name: str):
        return self.conn.execute("SELECT id, slug, name, rarity FROM charms WHERE name = ?", (name,)).fetchone()

    def decoration(self, name: str):
        return self.conn.execute(
            "SELECT id, slug, name, slot, skill1_name, skill1_level, skill2_name, skill2_level FROM decorations WHERE name = ?",
            (name,),
        ).fetchone()

    def base_cap(self, skill: str) -> int:
        mx = self.skill_max.get(skill, 0)
        if skill in self.unlockable and mx >= 5:
            return mx - 2
        return mx

    # Calculation ---------------------------------------------------------
    def compute(
        self,
        weapon_name: str,
        weapon_type: str | None,
        armor: dict[str, str],
        charm_name: str | None,
        decorations: list[dict],
        context: str,
    ) -> LoadoutResult:
        res = LoadoutResult()
        raw: dict[str, int] = {}
        sources: dict[str, list[str]] = {}
        bonus_pieces: dict[str, int] = {}
        slots: list[int] = []

        def add(skill: str, lvl: int, src: str) -> None:
            if skill not in self.skill_max:
                res.errors.append(f"{context}: skill '{skill}' tidak ada di game.db")
                return
            raw[skill] = raw.get(skill, 0) + lvl
            sources.setdefault(skill, []).append(src)

        w = self.weapon(weapon_name)
        if not w:
            res.errors.append(f"{context}: senjata '{weapon_name}' tidak ada di game.db")
        else:
            if weapon_type and w[3] != weapon_type:
                res.errors.append(f"{context}: senjata '{weapon_name}' bertipe {w[3]}, bukan {weapon_type}")
            slots += [s for s in (w[5], w[6], w[7]) if s]
            if w[8]:
                if w[8] in self.bonus_rows:
                    bonus_pieces[w[8]] = bonus_pieces.get(w[8], 0) + 1
                else:
                    add(w[8], 1, w[2])

        for part in ARMOR_PARTS:
            name = armor.get(part)
            if not name:
                res.errors.append(f"{context}: armor bagian {part} kosong")
                continue
            a = self.armor(name)
            if not a:
                res.errors.append(f"{context}: armor '{name}' tidak ada di game.db")
                continue
            if a[3] != part:
                res.errors.append(f"{context}: armor '{name}' adalah bagian {a[3]}, bukan {part}")
            slots += [s for s in (a[5], a[6], a[7]) if s]
            for skill, lvl in self.conn.execute(
                "SELECT s.name, x.level FROM armor_skills x JOIN skills s ON s.id = x.skill_id WHERE x.armor_id = ?",
                (a[0],),
            ):
                add(skill, lvl, name)
            if a[8]:
                bonus_pieces[a[8]] = bonus_pieces.get(a[8], 0) + 1

        if charm_name:
            c = self.charm(charm_name)
            if not c:
                res.errors.append(f"{context}: charm '{charm_name}' tidak ada di game.db")
            else:
                for skill, lvl in self.conn.execute(
                    "SELECT s.name, x.level FROM charm_skills x JOIN skills s ON s.id = x.skill_id WHERE x.charm_id = ?",
                    (c[0],),
                ):
                    add(skill, lvl, charm_name)

        deco_sizes: list[tuple[int, str]] = []
        for d in decorations:
            row = self.decoration(d["name"])
            count = int(d.get("count", 1))
            if not row:
                res.errors.append(f"{context}: dekorasi '{d['name']}' tidak ada di game.db")
                continue
            if count < 1:
                res.errors.append(f"{context}: jumlah dekorasi '{d['name']}' harus >= 1")
                continue
            for _ in range(count):
                deco_sizes.append((row[3], row[2]))
            add(row[4], row[5] * count, row[2])
            if row[6]:
                add(row[6], (row[7] or 0) * count, row[2])

        for bonus, pieces in sorted(bonus_pieces.items()):
            row = self.bonus_rows.get(bonus)
            if not row:
                continue
            for skill, required in ((row[1], row[2]), (row[3], row[4])):
                if not skill or not required:
                    continue
                active = pieces >= required
                res.set_bonuses.append(
                    {"bonus": bonus, "skill": skill, "pieces": pieces, "required": required, "active": active}
                )
                if active:
                    add(skill, 1, f"{bonus} ({required} bagian)")

        # Slot fitting: largest decoration first into the smallest slot that holds it (optimal for nested sizes).
        free = sorted(slots)
        res.slots_total = sorted(slots, reverse=True)
        for size, name in sorted(deco_sizes, key=lambda x: -x[0]):
            fit = next((i for i, s in enumerate(free) if s >= size), None)
            if fit is None:
                res.errors.append(f"{context}: dekorasi '{name}' (slot {size}) tidak muat di slot yang tersisa")
                continue
            free.pop(fit)
        res.slots_free = sorted(free, reverse=True)

        unlocked: set[str] = set()
        has_inheritance = raw.get("Inheritance", 0) > 0
        for skill in raw:
            target = self.secret_unlocks.get(skill)
            if target:
                unlocked.add(target)
        for skill, total in raw.items():
            if skill in self.secret_unlocks or skill == "Inheritance":
                cap = 1
            elif skill in self.unlockable and (skill in unlocked or has_inheritance):
                cap = self.skill_max[skill]
            else:
                cap = self.base_cap(skill)
            res.skills[skill] = {"level": min(total, cap), "raw": total, "cap": cap, "sources": sources[skill]}
        return res
