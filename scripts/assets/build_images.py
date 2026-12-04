"""Builds web/public/img from the MHWorldData image set (Fase 5: tampilan).

- Monster icons (PNG 512px) are resized to 256px and named by game.db slug.
- Item icons are line-art SVGs (black outline + white fill); each (icon, colour) pair used by an
  item in game.db gets its own copy with the white fill replaced by that colour.
- Weapon / armour / UI / element / location SVGs are copied, line-art ones tinted for the dark theme.
- web/public/img/manifest.json maps game.db slugs to files so the frontend never guesses paths.

Usage: python scripts/assets/build_images.py   (needs data/raw/MHWorldData; output is committed)
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import sqlite3
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw" / "MHWorldData" / "images"
GAME_DB = ROOT / "storage" / "game.db"
OUT = ROOT / "web" / "public" / "img"

# Item colour names from MHWorldData -> tints tuned for the dark leather theme.
ITEM_COLORS = {
    "White": "#EFEAE0", "Gray": "#A9A39A", "Beige": "#D8C29B", "LightBeige": "#EDE0C0", "DarkBeige": "#A88E66",
    "Red": "#DE4E3D", "DarkRed": "#A8352C", "Pink": "#E58BB8", "Orange": "#E8893C", "Yellow": "#EDD24E",
    "Gold": "#E0B444", "Lime": "#B6D84C", "Green": "#6CC152", "DarkGreen": "#3F8A44", "Cyan": "#4FC9DA",
    "Blue": "#5A8FE6", "DarkBlue": "#3D5CB8", "Violet": "#A879E0", "DarkPurple": "#7446A0",
}
LINE_TINT = "#DCC48E"  # brass-light fill for weapon / armour line art

ITEM_ICON_FILES = {
    "Ammo": "items/ic_items_ammo_base.svg", "Bait": "items/ic_items_bait_base.svg",
    "Barrel": "items/ic_items_barrel_base.svg", "BarrelBomb": "items/ic_items_barrel_bomb_base.svg",
    "Binoculars": "items/ic_items_binoculars_base.svg", "Body": "items/ic_items_body_base.svg",
    "Bone": "items/ic_items_bone_base.svg", "Book": "items/ic_items_book_base.svg",
    "Boomerang": "items/ic_items_boomerang_base.svg", "Bottle": "items/ic_items_bottle_base.svg",
    "Bug": "items/ic_items_bug_base.svg", "Carapace": "items/ic_items_carapace_base.svg",
    "Charm": "equipment/ic_equipment_charm_base.svg", "CharmOre": "items/ic_items_charm_ore_base.svg",
    "Coin": "items/ic_items_coin_base.svg", "Decoration": "ui/ic_ui_decoration_1_base.svg",
    "Dung": "items/ic_items_dung_base.svg", "EmptyBottle": "items/ic_items_empty_bottle_base.svg",
    "Fang": "items/ic_items_claw_base.svg", "Feystone": "items/ic_items_feystone_base.svg",
    "Gem": "items/ic_items_gem_base.svg", "Herb": "items/ic_items_herb_base.svg",
    "Hide": "items/ic_items_hide_base.svg", "Husk": "items/ic_items_husk_base.svg",
    "Jaw": "items/ic_items_monster_jaw_base.svg", "Knife": "items/ic_items_knife_base.svg",
    "Liquid": "items/ic_items_liquid_base.svg", "Mantle": "equipment/ic_equipment_mantle_base.svg",
    "Meat": "items/ic_items_meat_base.svg", "Mushroom": "items/ic_items_mushroom_base.svg",
    "Ore": "items/ic_items_ore_base.svg", "Pellets": "items/ic_items_pellets_base.svg",
    "Plate": "items/ic_items_plate_base.svg", "Question": "ui/ic_ui_question_mark_paper.svg",
    "Sac": "items/ic_items_sac_base.svg", "Scale": "items/ic_items_scale_base.svg",
    "Seed": "items/ic_items_seed_base.svg", "Slinger": "items/ic_items_slinger_base.svg",
    "Smoke": "items/ic_items_smoke_base.svg", "Sphere": "items/ic_items_sphere_base.svg",
    "Streamstone": "items/ic_items_streamstone_base.svg", "Tail": "items/ic_items_tail_base.svg",
    "Trap": "items/ic_items_trap_base.svg", "TrapTool": "items/ic_items_trap_tool_base.svg",
    "Voucher": "items/ic_items_voucher_base.svg", "Vocuher": "items/ic_items_voucher_base.svg",
    "Web": "items/ic_items_web_base.svg", "Webbing": "items/ic_items_web_base.svg",
    "Wing": "items/ic_items_wing_base.svg",
}

WEAPON_FILES = {
    "great-sword": "greatsword", "long-sword": "longsword", "sword-and-shield": "sword_and_shield",
    "dual-blades": "dual_blades", "hammer": "hammer", "hunting-horn": "hunting_horn", "lance": "lance",
    "gunlance": "gunlance", "switch-axe": "switch_axe", "charge-blade": "charge_blade",
    "insect-glaive": "insect_glaive", "light-bowgun": "light_bowgun", "heavy-bowgun": "heavy_bowgun", "bow": "bow",
}
ARMOR_FILES = {"head": "head", "chest": "chest", "arms": "arm", "waist": "waist", "legs": "leg", "charm": "charm",
               "mantle": "mantle", "armorset": "armor_set"}
UI_COPY = [
    "ic_element_fire", "ic_element_water", "ic_element_thunder", "ic_element_ice", "ic_element_dragon",
    "ic_status_poison", "ic_status_sleep", "ic_status_paralysis", "ic_status_blast", "ic_status_stun",
    "ic_ui_slot_1_empty", "ic_ui_slot_2_empty", "ic_ui_slot_3_empty", "ic_ui_slot_4_empty", "ic_ui_slot_none",
    "ic_ui_decoration_1_base", "ic_ui_decoration_2_base", "ic_ui_decoration_3_base", "ic_ui_decoration_4_base",
    "ic_ui_quest_hunt", "ic_ui_quest_slay", "ic_ui_quest_capture", "ic_ui_quest_deliver", "ic_ui_quest_assignment",
    "ic_ui_hunter_rank_on_dark", "ic_ui_zenny", "ic_ui_research_points", "ic_ui_affinity", "ic_ui_attack",
    "ic_ui_defense", "ic_ui_elderseal", "ic_ui_secret_skill", "ic_ui_armor_skill_base", "ic_ui_map", "ic_ui_camp",
    "ic_ui_crafting_base", "ic_ui_notes", "ic_ui_quest_star_base", "ic_ui_quest_star_mr", "ic_ui_whetstone",
    "ic_ui_shelling", "ic_ui_phials", "ic_ui_special_ammo", "ic_ui_kinsect_white",
]
GL_REGION_FILES = {
    "Forest": "ic_location_ancient_forest", "Wildspire": "ic_locations_wildspire_waste",
    "Coral": "ic_locations_coral_highlands", "Rotted": "ic_locations_rotten_vale", "Volcanic": "ic_locations_elders_recess",
}

# Light fills that act as the "body" colour of line-art icons (a few files use off-white or grey).
WHITE_FILL = re.compile(r'fill="#(?:FFFFFF|FFF|FFFDFD|CFCFCF)"', re.I)


def tint(svg: str, color: str) -> str:
    out, n = WHITE_FILL.subn(f'fill="{color}"', svg)
    if n == 0:
        # Single-colour glyphs (e.g. the question mark) are drawn in black: colour the glyph itself.
        out, n = re.subn(r'fill="#000000"', f'fill="{color}"', svg)
    if n == 0:
        raise ValueError("SVG has no fill to tint")
    # Drop editor metadata to keep files small.
    out = re.sub(r"<!--.*?-->\s*", "", out, flags=re.S)
    return re.sub(r"<desc>.*?</desc>\s*", "", out, flags=re.S)


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def main() -> int:
    if not RAW.exists():
        print(f"Dataset gambar tidak ditemukan: {RAW}", file=sys.stderr)
        return 1
    if OUT.exists():
        shutil.rmtree(OUT)
    for sub in ("monsters", "items", "equipment", "ui", "locations"):
        (OUT / sub).mkdir(parents=True)
    db = sqlite3.connect(GAME_DB)
    manifest: dict = {"monsters": {}, "items": {}, "weapons": {}, "armor": {}, "ui": {}, "regions": {}}

    for mid, slug in db.execute("SELECT id, slug FROM monsters"):
        src = RAW / "monster" / f"{mid}.png"
        if not src.exists():
            continue
        im = Image.open(src).convert("RGBA").resize((256, 256), Image.LANCZOS)
        im.save(OUT / "monsters" / f"{slug}.png", optimize=True)
        manifest["monsters"][slug] = f"monsters/{slug}.png"

    made: set[tuple[str, str]] = set()
    missing_icons: dict[str, int] = {}
    for slug, icon, color in db.execute("SELECT slug, icon_name, icon_color FROM items"):
        rel = ITEM_ICON_FILES.get(icon or "")
        hexc = ITEM_COLORS.get(color or "")
        if not rel or not hexc:
            missing_icons[f"{icon}/{color}"] = missing_icons.get(f"{icon}/{color}", 0) + 1
            continue
        fname = f"{slugify(icon)}-{slugify(color)}.svg"
        if (icon, color) not in made:
            (OUT / "items" / fname).write_text(tint((RAW / rel).read_text(encoding="utf-8"), hexc), encoding="utf-8")
            made.add((icon, color))
        manifest["items"][slug] = f"items/{fname}"

    for wt, name in WEAPON_FILES.items():
        svg = (RAW / "equipment" / f"ic_equipment_{name}_base.svg").read_text(encoding="utf-8")
        (OUT / "equipment" / f"{wt}.svg").write_text(tint(svg, LINE_TINT), encoding="utf-8")
        manifest["weapons"][wt] = f"equipment/{wt}.svg"
    for part, name in ARMOR_FILES.items():
        svg = (RAW / "equipment" / f"ic_equipment_{name}_base.svg").read_text(encoding="utf-8")
        (OUT / "equipment" / f"{part}.svg").write_text(tint(svg, LINE_TINT), encoding="utf-8")
        manifest["armor"][part] = f"equipment/{part}.svg"

    for name in UI_COPY:
        src = RAW / "ui" / f"{name}.svg"
        key = name.replace("ic_ui_", "").replace("ic_", "").replace("_base", "")
        svg = src.read_text(encoding="utf-8")
        try:
            svg = tint(svg, LINE_TINT) if "slot" not in name and "element" not in name and "status" not in name else svg
        except ValueError:
            pass
        (OUT / "ui" / f"{key}.svg").write_text(svg, encoding="utf-8")
        manifest["ui"][key] = f"ui/{key}.svg"

    for region, name in GL_REGION_FILES.items():
        svg = (RAW / "locations" / f"{name}.svg").read_text(encoding="utf-8")  # already coloured
        (OUT / "locations" / f"{region.lower()}.svg").write_text(svg, encoding="utf-8")
        manifest["regions"][region] = f"locations/{region.lower()}.svg"

    (OUT / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
    total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(json.dumps({k: len(v) for k, v in manifest.items()}), f"{total / 1024:.0f} KB")
    if missing_icons:
        print("Item tanpa ikon:", missing_icons)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
