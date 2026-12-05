import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { ArmorIcon, ElementIcon, ItemIcon, SlotRow, WeaponIcon } from "../components/GameIcon";

type BrowseTab = "materials" | "charms" | "weapons" | "armors";

const WEAPON_TYPES = [
  { id: "", label: "Semua Senjata" },
  { id: "great-sword", label: "Great Sword" },
  { id: "long-sword", label: "Long Sword" },
  { id: "sword-and-shield", label: "Sword & Shield" },
  { id: "dual-blades", label: "Dual Blades" },
  { id: "hammer", label: "Hammer" },
  { id: "hunting-horn", label: "Hunting Horn" },
  { id: "lance", label: "Lance" },
  { id: "gunlance", label: "Gunlance" },
  { id: "switch-axe", label: "Switch Axe" },
  { id: "charge-blade", label: "Charge Blade" },
  { id: "insect-glaive", label: "Insect Glaive" },
  { id: "light-bowgun", label: "Light Bowgun" },
  { id: "heavy-bowgun", label: "Heavy Bowgun" },
  { id: "bow", label: "Bow" },
];

export function CraftingBrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { openMaterialDrawer } = useLedger();

  const initialTab = (searchParams.get("tab") as BrowseTab) || "charms";
  const [tab, setTab] = useState<BrowseTab>(
    ["materials", "charms", "weapons", "armors"].includes(initialTab) ? initialTab : "charms"
  );
  const [q, setQ] = useState("");
  const [rank, setRank] = useState("MR");
  const [weaponType, setWeaponType] = useState("gunlance");
  const [armorType, setArmorType] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);

  const changeTab = (next: BrowseTab) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const loadList = () => {
    setLoading(true);
    setError(null);
    let req: Promise<{ items: Array<Record<string, unknown>> }>;

    if (tab === "materials") {
      req = api.browseMaterials(q, rank);
    } else if (tab === "charms") {
      req = api.browseCharms(q);
    } else if (tab === "weapons") {
      req = api.browseWeapons(weaponType, q, rank);
    } else {
      req = api.browseArmors(rank, armorType, q);
    }

    req
      .then((res) => setItems(res.items))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = window.setTimeout(loadList, 100);
    return () => window.clearTimeout(timer);
  }, [tab, q, rank, weaponType, armorType]);

  return (
    <div className="stack-md">
      <section className="journal-header">
        <div>
          <h1>Crafting &amp; Material</h1>
          <p className="journal-subtitle">
            Cek sumber farming tercepat suatu material, atau telusuri pohon upgrade Charm, Senjata, dan Armor beserta
            total daftar belanjanya.
          </p>
        </div>
      </section>

      <div className="tab-bar" role="tablist" aria-label="Kategori Crafting">
        {[
          { id: "charms" as const, label: "Charm (Lv 1 - Max)" },
          { id: "materials" as const, label: "Material Farming" },
          { id: "weapons" as const, label: "Senjata (14 Tipe)" },
          { id: "armors" as const, label: "Armor" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab-btn ${tab === t.id ? "active" : ""}`}
            onClick={() => changeTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="paper-card row-wrap" aria-label="Filter Daftar">
        <div style={{ flex: "1 1 240px" }}>
          <label className="sr-only" htmlFor="craft-filter-q">
            Saring nama
          </label>
          <input
            id="craft-filter-q"
            type="search"
            className="field-input"
            placeholder={
              tab === "charms"
                ? "Cari Charm atau Skill (misal: Frost, Ice Attack, Challenger)..."
                : tab === "materials"
                  ? "Cari Material (misal: Mantle, Icehide, Crystal)..."
                  : tab === "weapons"
                    ? "Cari Senjata (misal: Lightbreak, Fatalis, Frostfang)..."
                    : "Cari Armor atau Set (misal: Kaiser, Brachydium, Fatalis)..."
            }
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        {tab !== "charms" ? (
          <select
            className="field-select"
            style={{ width: "auto", minWidth: "120px" }}
            value={rank}
            onChange={(e) => setRank(e.target.value)}
            aria-label="Filter Rank"
          >
            <option value="">Semua Rank</option>
            <option value="MR">Master Rank</option>
            <option value="HR">High Rank</option>
            <option value="LR">Low Rank</option>
          </select>
        ) : null}

        {tab === "weapons" ? (
          <select
            className="field-select"
            style={{ width: "auto", minWidth: "170px" }}
            value={weaponType}
            onChange={(e) => setWeaponType(e.target.value)}
            aria-label="Filter Tipe Senjata"
          >
            {WEAPON_TYPES.map((w) => (
              <option key={w.id || "all"} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        ) : null}

        {tab === "armors" ? (
          <select
            className="field-select"
            style={{ width: "auto", minWidth: "140px" }}
            value={armorType}
            onChange={(e) => setArmorType(e.target.value)}
            aria-label="Filter Bagian Armor"
          >
            <option value="">Semua Bagian</option>
            <option value="head">Head</option>
            <option value="chest">Chest</option>
            <option value="arms">Arms</option>
            <option value="waist">Waist</option>
            <option value="legs">Legs</option>
          </select>
        ) : null}
      </section>

      {loading ? (
        <LoadingState message={`Memuat daftar ${tab}...`} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadList} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada entri yang cocok dengan filter ini"
          description="Coba ubah kata kunci pencarian atau pilih opsi Semua Rank."
          action={
            <button
              type="button"
              className="btn"
              onClick={() => {
                setQ("");
                setRank("");
              }}
            >
              Reset Filter
            </button>
          }
        />
      ) : (
        <div className="card-grid deal-in" key={tab}>
          {tab === "charms" &&
            items.map((c, i) => (
              <Link
                key={String(c.id)}
                to={`/charms/${String(c.slug)}`}
                className="paper-card stack-sm tile-lift"
                style={{ textDecoration: "none", color: "inherit", "--deal-i": i } as React.CSSProperties}
              >
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <strong className="with-icon" style={{ color: "var(--accent-guild)" }}>
                    <ArmorIcon part="charm" size={32} />
                    {String(c.name).replace(/\s+I$/, "")}
                  </strong>
                  <span className="badge badge-ochre mono">Lv 1-{String(c.max_levels)}</span>
                </div>
                <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                  {String(c.skills_summary || "Lihat detail skill & upgrade")}
                </div>
              </Link>
            ))}

          {tab === "materials" &&
            items.map((m, i) => (
              <div key={String(m.id)} className="paper-card stack-sm" style={{ "--deal-i": i } as React.CSSProperties}>
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <Link to={`/items/${String(m.slug)}`} className="with-icon" style={{ fontWeight: 700 }}>
                    <ItemIcon slug={String(m.slug)} size={36} />
                    {String(m.name)}
                  </Link>
                  <span className="badge mono">R{String(m.rarity ?? "?")}</span>
                </div>
                <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  {String(m.description || "Material crafting MHW: Iceborne")}
                </p>
                <div className="row-wrap" style={{ marginTop: "auto" }}>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => openMaterialDrawer(String(m.slug), String(m.name))}
                  >
                    Cek Cepat (Drawer)
                  </button>
                  <Link to={`/items/${String(m.slug)}`} className="btn btn-ghost btn-compact">
                    Halaman Penuh
                  </Link>
                </div>
              </div>
            ))}

          {tab === "weapons" &&
            items.map((w, i) => (
              <Link
                key={String(w.id)}
                to={`/weapons/${String(w.slug)}`}
                className="paper-card stack-sm tile-lift"
                style={{ textDecoration: "none", color: "inherit", "--deal-i": i } as React.CSSProperties}
              >
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <strong className="with-icon" style={{ color: "var(--accent-guild)" }}>
                    <WeaponIcon type={String(w.weapon_type)} size={34} />
                    {String(w.name)}
                  </strong>
                  <span className="badge mono">R{String(w.rarity ?? "?")}</span>
                </div>
                <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  <span>ATK {String(w.attack ?? "-")}</span>
                  <span>AFF {String(w.affinity ?? 0)}%</span>
                  {w.element1 ? (
                    <span className="badge badge-ochre with-icon" style={{ gap: "0.3rem" }}>
                      <ElementIcon element={String(w.element1)} size={14} />
                      {String(w.element1)} {String(w.element1_attack ?? "")}
                    </span>
                  ) : null}
                  {w.shelling ? (
                    <span className="badge">
                      {String(w.shelling)} Lv {String(w.shelling_level ?? "")}
                    </span>
                  ) : null}
                </div>
              </Link>
            ))}

          {tab === "armors" &&
            items.map((a, i) => (
              <Link
                key={String(a.id)}
                to={`/armors/${String(a.slug)}`}
                className="paper-card stack-sm tile-lift"
                style={{ textDecoration: "none", color: "inherit", "--deal-i": i } as React.CSSProperties}
              >
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <strong className="with-icon" style={{ color: "var(--accent-guild)" }}>
                    <ArmorIcon part={String(a.armor_type)} size={32} />
                    {String(a.name)}
                  </strong>
                  <span className="badge mono">
                    {String(a.rank || "R" + String(a.rarity))} · {String(a.armor_type)}
                  </span>
                </div>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  {String(a.skills_summary || "Lihat resep crafting & slot dekorasi")}
                </div>
                <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)", gap: "0.4rem" }}>
                  <span className="with-icon" style={{ gap: "0.3rem" }}>
                    Slots <SlotRow slots={[Number(a.slot_1) || 0, Number(a.slot_2) || 0, Number(a.slot_3) || 0]} size={14} />
                  </span>
                  <span>· Def {String(a.defense_base ?? "-")}</span>
                </div>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}
