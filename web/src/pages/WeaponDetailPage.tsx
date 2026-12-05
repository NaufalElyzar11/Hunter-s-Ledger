import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type WeaponTreeResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ErrorState, LoadingState } from "../components/StateView";
import { AmmoTable } from "../components/AmmoTable";
import { ItemIcon, SlotRow, WeaponIcon } from "../components/GameIcon";

export function WeaponDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { openMaterialDrawer, bumpWishlist, showToast } = useLedger();

  const [data, setData] = useState<WeaponTreeResponse | null>(null);
  const [fromStep, setFromStep] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = (from?: number) => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    api
      .getWeaponTree(slug, from)
      .then((res) => {
        setData(res);
        setFromStep(res.selected_from_step);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setFromStep(undefined);
    load(undefined);
  }, [slug]);

  const handleAddWishlist = async () => {
    if (!data) return;
    try {
      await api.addWishlistTarget({
        target_type: "weapon",
        target_id: data.weapon.slug,
        title: `${data.weapon.name} (${data.weapon.weapon_type})`,
        from_level: data.selected_from_step,
      });
      bumpWishlist();
      showToast(`${data.weapon.name} masuk ke Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambahkan senjata ke Wishlist.");
    }
  };

  if (loading && !data) return <LoadingState message="Memuat jalur upgrade senjata..." />;
  if (error || !data) return <ErrorState message={error ?? "Senjata tidak ditemukan."} onRetry={() => load(fromStep)} />;

  const w = data.weapon;

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">
            <Link to="/crafting?tab=weapons">Crafting / Senjata</Link> / {w.weapon_type} / Rarity{" "}
            {w.rarity ?? "?"}
          </p>
          <h1 className="with-icon" style={{ gap: "0.75rem" }}>
            <WeaponIcon type={w.weapon_type} size={52} />
            {w.name}
          </h1>
          <div className="row-wrap mono" style={{ marginTop: "0.5rem", fontSize: "var(--text-sm)" }}>
            <span className="badge">ATK {w.attack ?? "-"}</span>
            <span className="badge">Affinity {w.affinity ?? 0}%</span>
            <span className="badge with-icon" style={{ gap: "0.35rem" }}>
              Slots <SlotRow slots={[w.slot_1, w.slot_2, w.slot_3]} size={15} />
            </span>
            {w.element1 ? (
              <span className="badge badge-ochre">
                {w.element1} {w.element1_attack ?? ""}
                {w.element_hidden ? " (Hidden)" : ""}
              </span>
            ) : null}
            {w.shelling ? (
              <span className="badge badge-accent">
                Shelling: {w.shelling} Lv {w.shelling_level ?? ""}
              </span>
            ) : null}
            {w.phial ? <span className="badge">Phial: {w.phial}</span> : null}
            {w.elderseal ? <span className="badge">Elderseal: {w.elderseal}</span> : null}
            {w.skill_name ? <span className="badge badge-moss">Skill: {w.skill_name}</span> : null}
          </div>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleAddWishlist}>
          + Masukkan ke Wishlist
        </button>
      </section>

      {data.steps.length > 1 ? (
        <section className="paper-card row-wrap">
          <label htmlFor="weapon-from-select" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            Mulai craft / upgrade dari tahap:
          </label>
          <select
            id="weapon-from-select"
            className="field-select"
            style={{ width: "auto", minWidth: "240px" }}
            value={fromStep ?? 0}
            onChange={(e) => {
              const next = Number(e.target.value);
              setFromStep(next);
              load(next);
            }}
          >
            {data.steps.map((s, idx) => (
              <option key={s.id} value={idx}>
                Tahap {s.step_number}: {s.name} {s.can_direct_craft ? "(Bisa Craft Langsung)" : ""}
              </option>
            ))}
          </select>
        </section>
      ) : null}

      {data.ranged ? (
        <section className="paper-card stack-sm" aria-labelledby="ranged-title">
          <h2 id="ranged-title">{data.ranged.kind === "bow" ? "Coating" : "Tabel Ammo"}</h2>
          <AmmoTable ranged={data.ranged} />
        </section>
      ) : null}

      <div className="two-col-grid">
        <section className="paper-card stack-sm">
          <h2>Total Bahan Dibutuhkan ({data.bill_of_materials.length})</h2>
          {data.bill_of_materials.length === 0 ? (
            <p style={{ color: "var(--ink-secondary)", fontSize: "var(--text-sm)" }}>
              Senjata ini diperoleh dari appraisal/siege (misalnya Kulve Taroth atau Safi&apos;jiiva) dan tidak memakai
              resep craft standar.
            </p>
          ) : (
            data.bill_of_materials.map((m) => (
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
                <span className="badge badge-ochre mono">x{m.total_quantity}</span>
              </button>
            ))
          )}
        </section>

        <section className="paper-card stack-sm">
          <h2>Alur Pohon Senjata ({data.steps.length} Tahap)</h2>
          {data.steps.map((s) => (
            <div
              key={s.id}
              className={`inset-panel stack-sm ${!s.included_in_bom ? "is-skipped" : ""}`}
              style={s.included_in_bom ? { borderColor: "var(--border-strong)" } : undefined}
            >
              <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                <Link to={`/weapons/${s.slug}`} style={{ fontWeight: 700 }}>
                  {s.step_number}. {s.name}
                </Link>
                <div className="row-wrap">
                  {s.can_direct_craft ? <span className="badge badge-moss">Bisa Craft Langsung</span> : null}
                  <span className="badge mono">R{s.rarity ?? "?"}</span>
                </div>
              </div>
              {s.upgrade_materials.length > 0 ? (
                <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  Upgrade: {s.upgrade_materials.map((m) => `${m.item_name} x${m.quantity}`).join(", ")}
                </div>
              ) : null}
              {s.create_materials.length > 0 ? (
                <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  Craft Langsung: {s.create_materials.map((m) => `${m.item_name} x${m.quantity}`).join(", ")}
                </div>
              ) : null}
            </div>
          ))}

          {data.next_upgrades.length > 0 ? (
            <div className="stack-sm" style={{ marginTop: "0.75rem" }}>
              <h3>Cabang Upgrade Berikutnya</h3>
              {data.next_upgrades.map((n) => (
                <Link key={n.id} to={`/weapons/${n.slug}`} className="material-row" style={{ textDecoration: "none" }}>
                  <span style={{ fontWeight: 700, color: "var(--accent-guild)" }}>{n.name}</span>
                  <span className="badge mono">
                    R{n.rarity ?? "?"} · ATK {n.attack ?? "-"}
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
