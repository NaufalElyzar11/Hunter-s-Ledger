import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type WishlistSummaryResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { QrCode } from "../components/QrCode";
import { DataAppPanel } from "../components/DataAppPanel";

const SHORTCUTS = [
  { label: "Rathian Mantle", to: "/items/rathian-mantle" },
  { label: "Frost Charm I-V", to: "/charms/frost-charm-i" },
  { label: "Alatreon", to: "/monsters/alatreon" },
  { label: "Temporal Mantle+", to: "/unlocks?chain=tool-temporal-mantle" },
  { label: "Felyne Moxie", to: "/canteen?skill=Felyne%20Moxie" },
  { label: "Guiding Lands", to: "/guiding-lands" },
];

function targetRoute(t: { target_type: string; target_id: string }): string {
  if (t.target_type === "charm") return `/charms/${t.target_id}`;
  if (t.target_type === "weapon") return `/weapons/${t.target_id}`;
  if (t.target_type === "armor") return `/armors/${t.target_id}`;
  return `/items/${t.target_id}`;
}

export function HomePage() {
  const { health, profile, updateHunterMr, setSearchOpen, openMaterialDrawer, wishlistVersion, bumpWishlist, showToast } =
    useLedger();

  const [wishlist, setWishlist] = useState<WishlistSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mrDraft, setMrDraft] = useState(String(profile.hunter_mr));

  useEffect(() => {
    setMrDraft(String(profile.hunter_mr));
  }, [profile.hunter_mr]);

  const loadWishlist = () => {
    setLoading(true);
    setError(null);
    api
      .getWishlist()
      .then((res) => setWishlist(res))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWishlist();
  }, [wishlistVersion]);

  const handleRemoveTarget = async (id: number, title: string) => {
    try {
      await api.removeWishlistTarget(id);
      bumpWishlist();
      showToast(`"${title}" dihapus dari Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus target.");
    }
  };

  const handleQtyChange = async (itemId: number, nextQty: number) => {
    try {
      await api.setMaterialOwnedQty(itemId, Math.max(0, nextQty));
      bumpWishlist();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memperbarui jumlah material.");
    }
  };

  const handleSaveMr = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(mrDraft, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 999) {
      showToast("Masukkan angka MR antara 1 sampai 999.");
      return;
    }
    await updateHunterMr(parsed);
  };

  const lanInterfaces =
    health?.lan_interfaces ?? (health?.lan_urls ?? []).map((url) => ({ url, name: "", virtual: false }));
  const primaryLan = lanInterfaces.filter((i) => !i.virtual);
  const virtualLan = lanInterfaces.filter((i) => i.virtual);

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">CATATAN LAPANGAN LOKAL / MONSTER HUNTER WORLD: ICEBORNE</p>
          <h1>Meja Persiapan Berburu</h1>
          <p className="journal-subtitle">
            Cari sumber material tercepat, cek pohon upgrade equipment tanpa buka banyak tab, dan pantau daftar belanja
            farming yang sinkron antara PC dan HP.
          </p>
        </div>

        <form onSubmit={handleSaveMr} className="row-wrap" aria-label="Profil Master Rank">
          <label htmlFor="hunter-mr-input" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            MR Saat Ini:
          </label>
          <input
            id="hunter-mr-input"
            type="number"
            min={1}
            max={999}
            className="field-input mono"
            style={{ width: "86px" }}
            value={mrDraft}
            onChange={(e) => setMrDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-compact">
            Simpan
          </button>
        </form>
      </section>

      {/* Primary Focal Point: Instant Search Bar */}
      <section className="paper-card stack-sm" aria-label="Pencarian Cepat">
        <button
          type="button"
          className="field-input"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            textAlign: "left",
            minHeight: "52px",
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--accent-guild)",
          }}
          onClick={() => setSearchOpen(true)}
        >
          <span style={{ color: "var(--ink-secondary)" }}>
            Cari material, charm, senjata, armor, atau monster (contoh: rathian mantle, charm es, alatreon)...
          </span>
          <span className="keycap desktop-only">Ctrl+K</span>
        </button>

        <div className="row-wrap" style={{ paddingTop: "0.2rem" }}>
          <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)", fontWeight: 600 }}>Pintasan cepat:</span>
          {SHORTCUTS.map((s) => (
            <Link key={s.to} to={s.to} className="btn btn-compact" style={{ fontSize: "var(--text-xs)" }}>
              {s.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Active Wishlist + Grouped Hunt Plan */}
      <section className="stack-md" aria-label="Wishlist dan Rencana Hunt">
        <div className="row-wrap" style={{ justifyContent: "space-between" }}>
          <h2>Wishlist Aktif &amp; Rencana Sesi Farming</h2>
          <Link to="/crafting" className="btn btn-primary">
            + Tambah Target Crafting
          </Link>
        </div>

        {loading ? (
          <LoadingState message="Memuat daftar target Wishlist dari user.db..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadWishlist} />
        ) : !wishlist || wishlist.targets.length === 0 ? (
          <EmptyState
            title="Belum ada target crafting di Wishlist"
            description="Tambahkan Charm (misalnya Frost Charm Lv 1 sampai Lv 5), Senjata, Armor, atau Material dari halaman Crafting. Hunter's Ledger akan menjumlahkan seluruh bahan dan mengelompokkannya berdasarkan Monster serta Region Guiding Lands."
            action={
              <div className="row-wrap">
                <Link to="/charms/frost-charm-i" className="btn btn-primary">
                  Buka Contoh: Frost Charm I-V
                </Link>
                <Link to="/crafting" className="btn">
                  Jelajahi Semua Crafting
                </Link>
              </div>
            }
          />
        ) : (
          <div className="two-col-grid">
            <div className="stack-md">
              <div className="paper-card stack-sm">
                <h3>Target Aktif ({wishlist.targets.length})</h3>
                {wishlist.targets.map((t) => (
                  <div
                    key={t.id}
                    className="inset-panel"
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <Link to={targetRoute(t)} style={{ fontWeight: 700, display: "block" }}>
                        {t.title}
                      </Link>
                      <span className="mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                        {t.completed_material_count}/{t.material_count} jenis bahan terpenuhi
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => handleRemoveTarget(t.id, t.title)}
                      aria-label={`Hapus ${t.title} dari Wishlist`}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>

              <div className="paper-card stack-sm">
                <h3>Checklist Total Material ({wishlist.materials.length})</h3>
                <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  Klik nama material untuk melihat cara farming tercepat di panel samping tanpa meninggalkan halaman ini.
                </p>
                {wishlist.materials.map((m) => {
                  const done = m.remaining_qty === 0;
                  return (
                    <div
                      key={m.item_id}
                      className={`material-row ${done ? "is-complete" : ""}`}
                      style={{ flexWrap: "wrap" }}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{
                          padding: 0,
                          minHeight: "36px",
                          justifyContent: "flex-start",
                          textAlign: "left",
                          flex: "1 1 180px",
                        }}
                        onClick={() => openMaterialDrawer(m.item_slug, m.item_name)}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: "var(--ink-primary)", textDecoration: "underline" }}>
                            {m.item_name}
                          </div>
                          <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>{m.source_hint}</div>
                        </div>
                      </button>

                      <div className="row-wrap">
                        <span className={`badge mono ${done ? "badge-moss" : "badge-ochre"}`}>
                          {m.owned_qty}/{m.required_qty}
                        </span>
                        <button
                          type="button"
                          className="btn btn-compact mono"
                          aria-label={`Kurangi ${m.item_name}`}
                          onClick={() => handleQtyChange(m.item_id, m.owned_qty - 1)}
                        >
                          -
                        </button>
                        <button
                          type="button"
                          className="btn btn-compact mono"
                          aria-label={`Tambah ${m.item_name}`}
                          onClick={() => handleQtyChange(m.item_id, m.owned_qty + 1)}
                        >
                          +
                        </button>
                        {!done ? (
                          <button
                            type="button"
                            className="btn btn-moss btn-compact"
                            onClick={() => handleQtyChange(m.item_id, m.required_qty)}
                          >
                            Cukup
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="paper-card stack-sm">
              <h3>Rencana Sesi Hunt Efisien</h3>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                Bahan yang masih kurang dikelompokkan otomatis berdasarkan Region Guiding Lands dan Monster agar beberapa
                target bisa dikerjakan sekaligus.
              </p>

              {wishlist.hunt_plan.length === 0 ? (
                <div className="inset-panel">
                  <p style={{ fontWeight: 600, color: "var(--tone-moss)" }}>
                    Seluruh material pada Wishlist aktif sudah terpenuhi.
                  </p>
                </div>
              ) : (
                wishlist.hunt_plan.map((group) => (
                  <div key={group.group_title} className="inset-panel stack-sm">
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <strong>{group.group_title}</strong>
                      <span className="badge badge-ochre mono">{group.materials.length} item</span>
                    </div>
                    <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>{group.detail}</p>
                    <div className="stack-sm">
                      {group.materials.map((item) => (
                        <button
                          key={item.item_id}
                          type="button"
                          className="material-row"
                          onClick={() => openMaterialDrawer(item.item_slug, item.item_name)}
                        >
                          <span style={{ fontWeight: 600 }}>{item.item_name}</span>
                          <span className="badge badge-accent mono">Kurang {item.remaining_qty}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      {/* Local LAN Phone Access + Verified Local DB Summary */}
      {health ? (
        <section className="paper-card two-col-grid" aria-label="Status Database Lokal dan Akses HP">
          <div className="stack-sm">
            <h3>Akses Layar Kedua di HP (Wi-Fi Lokal)</h3>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
              Buka salah satu alamat di bawah pada browser HP yang terhubung ke Wi-Fi rumah yang sama. Centangan Wishlist,
              Unlocks, dan Canteen di HP otomatis tersimpan ke database PC ini.
            </p>
            {lanInterfaces.length > 0 ? (
              <div className="stack-sm">
                <div className="lan-grid">
                  {(primaryLan.length > 0 ? primaryLan : lanInterfaces).map((iface) => (
                    <div key={iface.url} className="lan-card">
                      <div className="desktop-only">
                        <QrCode value={iface.url} size={148} label={`QR Code untuk membuka ${iface.url} di HP`} />
                      </div>
                      <code className="keycap" style={{ padding: "0.35rem 0.6rem", fontSize: "var(--text-sm)" }}>
                        {iface.url}
                      </code>
                      {iface.name ? (
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>{iface.name}</span>
                      ) : null}
                    </div>
                  ))}
                </div>
                {primaryLan.length > 0 && virtualLan.length > 0 ? (
                  <p className="step-detail">
                    Adapter virtual (abaikan untuk HP):{" "}
                    {virtualLan.map((v) => `${v.url} [${v.name}]`).join(", ")}
                  </p>
                ) : null}
              </div>
            ) : (
              <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                Tidak ada alamat LAN IPv4 terdeteksi (mode localhost aktif).
              </span>
            )}
            <p className="step-detail desktop-only">
              Scan QR dengan kamera HP. Jika tidak terbuka, izinkan port 3470 di Windows Firewall untuk jaringan Private.
            </p>
          </div>

          <div className="stack-sm">
            <h3>Indeks Database Offline Aktif</h3>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
              Data diekstrak dari MHWorldData (Base World + Iceborne hingga Fatalis) ke SQLite lokal:
            </p>
            <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)" }}>
              <span className="badge">{health.counts.items} Material</span>
              <span className="badge">{health.counts.monsters} Monster</span>
              <span className="badge">{health.counts.charms} Charm</span>
              <span className="badge">{health.counts.weapons} Senjata</span>
              <span className="badge">{health.counts.armors} Armor</span>
              <span className="badge">{health.counts.quests} Quest</span>
              {health.guide_counts ? (
                <>
                  <span className="badge">{health.guide_counts.unlock_chains} Rantai Unlock</span>
                  <span className="badge">{health.guide_counts.canteen_ingredients} Bahan Canteen</span>
                </>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <DataAppPanel />
    </div>
  );
}
