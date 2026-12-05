import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type ArmorDetailResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ErrorState, LoadingState } from "../components/StateView";
import { ArmorIcon, ElementIcon, ItemIcon, SlotRow, UiIcon } from "../components/GameIcon";

export function ArmorDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { openMaterialDrawer, bumpWishlist, showToast, hasWishlistTarget } = useLedger();

  const [data, setData] = useState<ArmorDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const load = () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    api
      .getArmorDetail(slug)
      .then((res) => setData(res))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setJustSaved(false);
    load();
  }, [slug]);

  useEffect(() => {
    if (!justSaved) return;
    const t = window.setTimeout(() => setJustSaved(false), 1800);
    return () => window.clearTimeout(t);
  }, [justSaved]);

  const handleAddWishlist = async () => {
    if (!data) return;
    try {
      await api.addWishlistTarget({
        target_type: "armor",
        target_id: data.armor.slug,
        title: data.armor.name,
      });
      setJustSaved(true);
      bumpWishlist();
      showToast(`${data.armor.name} masuk ke Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambahkan armor ke Wishlist.");
    }
  };

  if (loading) return <LoadingState message="Memuat resep dan statistik Armor..." />;
  if (error || !data) return <ErrorState message={error ?? "Armor tidak ditemukan."} onRetry={load} />;

  const a = data.armor;
  const inWishlist = hasWishlistTarget("armor", a.slug);

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">
            <Link to="/crafting?tab=armors">Crafting / Armor</Link> / {a.rank || "Base"} / {a.armor_type}
          </p>
          <h1 className="with-icon" style={{ gap: "0.75rem" }}>
            <ArmorIcon part={a.armor_type} size={48} />
            {a.name}
          </h1>
          <div className="row-wrap mono" style={{ marginTop: "0.5rem", fontSize: "var(--text-sm)" }}>
            <span className="badge">Rarity {a.rarity ?? "?"}</span>
            <span className="badge stat-icon-label">
              <UiIcon name="defense" size={15} />
              Def {a.defense_base ?? "-"} (Max {a.defense_max ?? "-"})
            </span>
            <span className="badge badge-ochre with-icon" style={{ gap: "0.35rem" }}>
              Slots <SlotRow slots={[a.slot_1, a.slot_2, a.slot_3]} size={15} />
            </span>
            {data.skills.map((s) => (
              <span key={s.skill_name} className="badge badge-moss">
                {s.skill_name} Lv {s.level}
              </span>
            ))}
          </div>
        </div>

        <div className="row-wrap" style={{ gap: "0.5rem" }}>
          {inWishlist ? <span className="in-wishlist-pill">Di Wishlist ✓</span> : null}
          <button type="button" className="btn btn-primary" onClick={handleAddWishlist}>
            {justSaved ? "Tersimpan ✓" : inWishlist ? "+ Tambah Lagi" : "+ Masukkan ke Wishlist"}
          </button>
        </div>
      </section>

      <div className="two-col-grid">
        <section className="paper-card stack-sm">
          <h2>Material Crafting ({data.materials.length})</h2>
          <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
            Klik material untuk membuka panel detail drop rate dan cara farming tercepat.
          </p>
          {data.materials.map((m) => (
            <button
              key={m.item_id}
              type="button"
              className="material-row"
              onClick={() => openMaterialDrawer(m.item_slug, m.item_name)}
            >
              <span className="with-icon" style={{ minWidth: 0 }}>
                <ItemIcon slug={m.item_slug} size={34} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700, color: "var(--accent-guild)", textDecoration: "underline" }}>
                    {m.item_name}
                  </span>
                  <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                    {m.source_hint}
                  </span>
                </span>
              </span>
              <span className="badge badge-ochre mono">x{m.quantity}</span>
            </button>
          ))}
        </section>

        <section className="stack-md">
          <div className="paper-card stack-sm">
            <h3>Ketahanan Elemen</h3>
            <div className="row-wrap mono">
              <span className="badge stat-icon-label">
                <ElementIcon element="fire" size={15} />
                Fire {a.defense_fire}
              </span>
              <span className="badge stat-icon-label">
                <ElementIcon element="water" size={15} />
                Water {a.defense_water}
              </span>
              <span className="badge stat-icon-label">
                <ElementIcon element="thunder" size={15} />
                Thunder {a.defense_thunder}
              </span>
              <span className="badge stat-icon-label">
                <ElementIcon element="ice" size={15} />
                Ice {a.defense_ice}
              </span>
              <span className="badge stat-icon-label">
                <ElementIcon element="dragon" size={15} />
                Dragon {a.defense_dragon}
              </span>
            </div>
          </div>

          {data.set_pieces.length > 0 ? (
            <div className="paper-card stack-sm">
              <h3>Bagian Lain di Set {a.armorset_name}</h3>
              {data.set_pieces.map((p) => (
                <Link
                  key={p.id}
                  to={`/armors/${p.slug}`}
                  className="material-row"
                  style={{
                    textDecoration: "none",
                    borderColor: p.id === a.id ? "var(--accent-guild)" : undefined,
                  }}
                >
                  <span style={{ fontWeight: 700, color: "var(--accent-guild)" }}>{p.name}</span>
                  <span className="badge mono with-icon" style={{ gap: "0.35rem" }}>
                    {p.armor_type} <SlotRow slots={[p.slot_1, p.slot_2, p.slot_3]} size={14} />
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
