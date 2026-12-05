import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type CharmTreeResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ErrorState, LoadingState } from "../components/StateView";
import { ArmorIcon, ItemIcon } from "../components/GameIcon";

export function CharmDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { openMaterialDrawer, bumpWishlist, showToast, hasWishlistTarget } = useLedger();

  const [fromLevel, setFromLevel] = useState(0);
  const [toLevel, setToLevel] = useState<number | undefined>(undefined);
  const [viewMode, setViewMode] = useState<"bom" | "levels">("bom");
  const [data, setData] = useState<CharmTreeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const load = (from = fromLevel, to = toLevel) => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    api
      .getCharmTree(slug, from, to)
      .then((res) => {
        setData(res);
        setFromLevel(res.selected_range.from_level);
        setToLevel(res.selected_range.to_level);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setFromLevel(0);
    setToLevel(undefined);
    setJustSaved(false);
    load(0, undefined);
  }, [slug]);

  useEffect(() => {
    if (!justSaved) return;
    const t = window.setTimeout(() => setJustSaved(false), 1800);
    return () => window.clearTimeout(t);
  }, [justSaved]);

  const handleRangeChange = (nextFrom: number, nextTo: number) => {
    const safeTo = Math.max(nextFrom + 1, nextTo);
    setFromLevel(nextFrom);
    setToLevel(safeTo);
    load(nextFrom, safeTo);
  };

  const handleAddWishlist = async () => {
    if (!data) return;
    try {
      await api.addWishlistTarget({
        target_type: "charm",
        target_id: data.root_slug,
        title: `${data.family_name} (Lv ${data.selected_range.from_level} -> Lv ${data.selected_range.to_level})`,
        from_level: data.selected_range.from_level,
        to_level: data.selected_range.to_level,
      });
      setJustSaved(true);
      bumpWishlist();
      showToast(`${data.family_name} (Lv ${data.selected_range.from_level} -> Lv ${data.selected_range.to_level}) masuk Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambahkan Charm ke Wishlist.");
    }
  };

  if (loading && !data) return <LoadingState message="Memuat pohon upgrade Charm..." />;
  if (error || !data) return <ErrorState message={error ?? "Charm tidak ditemukan."} onRetry={() => load()} />;

  const inWishlist = hasWishlistTarget("charm", data.root_slug);

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">
            <Link to="/crafting?tab=charms">Crafting / Charm</Link> / Lv 1 sampai Lv {data.max_level}
          </p>
          <h1 className="with-icon" style={{ gap: "0.75rem" }}>
            <ArmorIcon part="charm" size={48} />
            {data.family_name}
          </h1>
          <p className="journal-subtitle">
            Pilih level yang sudah kamu miliki sekarang dan target level yang ingin dicapai. Klik material mana saja
            untuk melihat lokasi dan cara farming tercepat di panel samping.
          </p>
        </div>

        <div className="row-wrap" style={{ gap: "0.5rem" }}>
          {inWishlist ? <span className="in-wishlist-pill">Di Wishlist ✓</span> : null}
          <button type="button" className="btn btn-primary" onClick={handleAddWishlist}>
            {justSaved ? "Tersimpan ✓" : inWishlist ? "+ Tambah / Ubah Rentang" : "+ Masukkan Rentang ke Wishlist"}
          </button>
        </div>
      </section>

      <section className="paper-card row-wrap" style={{ justifyContent: "space-between" }}>
        <div className="row-wrap">
          <label htmlFor="charm-from-select" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            Saat ini punya:
          </label>
          <select
            id="charm-from-select"
            className="field-select"
            style={{ width: "auto", minWidth: "150px" }}
            value={fromLevel}
            onChange={(e) => handleRangeChange(Number(e.target.value), toLevel ?? data.max_level)}
          >
            <option value={0}>Belum punya (Lv 0)</option>
            {data.levels.slice(0, -1).map((lv) => (
              <option key={lv.id} value={lv.level_index}>
                Sudah punya Lv {lv.level_index}
              </option>
            ))}
          </select>

          <label htmlFor="charm-to-select" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            Target:
          </label>
          <select
            id="charm-to-select"
            className="field-select"
            style={{ width: "auto", minWidth: "140px" }}
            value={toLevel ?? data.max_level}
            onChange={(e) => handleRangeChange(fromLevel, Number(e.target.value))}
          >
            {data.levels
              .filter((lv) => lv.level_index > fromLevel)
              .map((lv) => (
                <option key={lv.id} value={lv.level_index}>
                  Lv {lv.level_index} {lv.level_index === data.max_level ? "(Max)" : ""}
                </option>
              ))}
          </select>
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className={`tab-btn ${viewMode === "bom" ? "active" : ""}`}
            onClick={() => setViewMode("bom")}
          >
            Total Daftar Belanja ({data.bill_of_materials.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${viewMode === "levels" ? "active" : ""}`}
            onClick={() => setViewMode("levels")}
          >
            Rincian Per Level ({data.max_level})
          </button>
        </div>
      </section>

      {viewMode === "bom" ? (
        <section className="paper-card stack-sm">
          <h2>
            Total Bahan Dibutuhkan (Lv {data.selected_range.from_level + 1} sampai Lv {data.selected_range.to_level})
          </h2>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
            Setiap baris dapat diklik untuk membuka detail drop rate, Elder Melder, dan level Guiding Lands tanpa
            menutup halaman ini.
          </p>
          <div className="stack-sm">
            {data.bill_of_materials.map((m) => (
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
                      {m.source_hint} · Dipakai di Lv {m.needed_at_levels.join(", ")}
                    </span>
                  </span>
                </span>
                <span className="badge badge-ochre mono">x{m.total_quantity}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="stack-md">
          {data.levels.map((lv) => (
            <div
              key={lv.id}
              className={`paper-card stack-sm ${!lv.in_selected_range ? "is-skipped" : ""}`}
              style={lv.in_selected_range ? { borderColor: "var(--border-strong)" } : undefined}
            >
              <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                <div className="row-wrap">
                  <h3>{lv.name}</h3>
                  <span className="badge mono">Rarity {lv.rarity ?? "?"}</span>
                  {lv.in_selected_range ? (
                    <span className="badge badge-accent">Masuk Target</span>
                  ) : (
                    <span className="badge badge-moss">Sudah Dilewati / Di Luar Rentang</span>
                  )}
                </div>
                <div className="row-wrap">
                  {lv.skills.map((s) => (
                    <span key={s.skill_name} className="badge badge-ochre">
                      {s.skill_name} Lv {s.level}
                    </span>
                  ))}
                </div>
              </div>

              <div className="stack-sm">
                {lv.materials.map((m) => (
                  <button
                    key={`${lv.id}-${m.item_id}`}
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
                    <span className="badge mono">x{m.quantity}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
