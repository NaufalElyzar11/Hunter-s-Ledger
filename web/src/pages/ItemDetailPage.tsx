import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type ItemFarmingPlan } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ErrorState, LoadingState } from "../components/StateView";
import { ItemIcon, MonsterIcon } from "../components/GameIcon";

export function ItemDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { bumpWishlist, showToast, hasWishlistTarget } = useLedger();

  const [data, setData] = useState<ItemFarmingPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [justSaved, setJustSaved] = useState(false);

  const load = () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    api
      .getItemFarmingPlan(slug)
      .then((plan) => setData(plan))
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
        target_type: "item",
        target_id: data.item.slug,
        title: `${data.item.name} x${qty}`,
        to_level: qty,
      });
      setJustSaved(true);
      bumpWishlist();
      showToast(`${data.item.name} x${qty} masuk ke Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambahkan ke Wishlist.");
    }
  };

  if (loading) return <LoadingState message="Memuat rencana farming material..." />;
  if (error || !data) return <ErrorState message={error ?? "Material tidak ditemukan."} onRetry={load} />;

  const inWishlist = hasWishlistTarget("item", data.item.slug);

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">
            <Link to="/crafting?tab=materials">Crafting / Material</Link> / Rarity {data.item.rarity ?? "?"}
          </p>
          <h1 className="with-icon" style={{ gap: "0.75rem" }}>
            <ItemIcon slug={data.item.slug} size={56} />
            {data.item.name}
          </h1>
          {data.item.description ? <p className="journal-subtitle">{data.item.description}</p> : null}
        </div>

        <div className="row-wrap" style={{ gap: "0.5rem" }}>
          {inWishlist ? <span className="in-wishlist-pill">Di Wishlist ✓</span> : null}
          <label className="sr-only" htmlFor="item-wishlist-qty">
            Jumlah target
          </label>
          <input
            id="item-wishlist-qty"
            type="number"
            min={1}
            max={99}
            className="field-input mono"
            style={{ width: "74px" }}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
          />
          <button type="button" className="btn btn-primary" onClick={handleAddWishlist}>
            {justSaved ? "Tersimpan ✓" : inWishlist ? "+ Tambah Lagi" : "+ Tambah ke Wishlist"}
          </button>
        </div>
      </section>

      {/* Focal Point: Best Farming Strategy Cards */}
      <section className="stack-sm">
        <h2>Rekomendasi Cara Tercepat</h2>
        {data.strategies.length === 0 ? (
          <div className="paper-card">
            <p style={{ color: "var(--ink-secondary)" }}>
              Item ini tidak memiliki drop monster atau node gathering langsung di database (bisa berasal dari kombinasi,
              toko, atau event khusus).
            </p>
          </div>
        ) : (
          <div className="card-grid">
            {data.strategies.map((s) => (
              <div
                key={`${s.kind}-${s.priority}`}
                className="paper-card stack-sm"
                style={
                  s.priority === 1
                    ? { borderColor: "var(--accent-guild)", backgroundColor: "var(--accent-tint)" }
                    : undefined
                }
              >
                <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                  <span className={s.priority === 1 ? "badge badge-accent" : "badge badge-ochre"}>
                    Prioritas #{s.priority} · {s.badge}
                  </span>
                  {s.best_percentage ? <span className="mono" style={{ fontWeight: 700 }}>{s.best_percentage}%</span> : null}
                </div>
                <h3>{s.title}</h3>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>{s.summary}</p>
                <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                  {s.actions.map((a, idx) => (
                    <li key={idx} style={{ marginBottom: "0.25rem" }}>
                      {a}
                    </li>
                  ))}
                </ul>
                {s.monster_slug ? (
                  <div style={{ marginTop: "auto", paddingTop: "0.35rem" }}>
                    <Link to={`/monsters/${s.monster_slug}`} className="btn btn-compact">
                      Buka Lembar Monster
                    </Link>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {data.tactical_notes.length > 0 ? (
        <section className="inset-panel stack-sm">
          <h3>Catatan Taktis Tambahan</h3>
          <ul style={{ margin: 0, paddingLeft: "1.2rem" }}>
            {data.tactical_notes.map((n, i) => (
              <li key={i} style={{ marginBottom: "0.25rem" }}>
                {n}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.monster_rewards.length > 0 ? (
        <section className="stack-sm">
          <h2>Tabel Drop Rate Monster ({data.monster_rewards.length})</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Monster</th>
                  <th>Rank</th>
                  <th>Metode / Kondisi</th>
                  <th>Jumlah</th>
                  <th>Peluang</th>
                </tr>
              </thead>
              <tbody>
                {data.monster_rewards.map((r, idx) => (
                  <tr key={`${r.monster_id}-${r.rank}-${r.condition}-${idx}`}>
                    <td>
                      <Link to={`/monsters/${r.monster_slug}`} className="with-icon" style={{ fontWeight: 700 }}>
                        <MonsterIcon slug={r.monster_slug} size={30} />
                        {r.monster_name}
                      </Link>
                    </td>
                    <td className="mono">{r.rank}</td>
                    <td>{r.condition}</td>
                    <td className="mono">x{r.stack}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {r.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {data.quest_rewards.length > 0 ? (
        <section className="stack-sm">
          <h2>Quest Reward ({data.quest_rewards.length})</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Quest</th>
                  <th>Kategori &amp; Rank</th>
                  <th>Grup</th>
                  <th>Peluang</th>
                </tr>
              </thead>
              <tbody>
                {data.quest_rewards.map((q, idx) => (
                  <tr key={`${q.quest_id}-${idx}`}>
                    <td style={{ fontWeight: 600 }}>{q.quest_name}</td>
                    <td className="mono">
                      {q.category} · {q.rank} {q.stars ? `${q.stars}*` : ""}
                    </td>
                    <td className="mono">{q.reward_group}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {q.percentage}%{q.stack > 1 ? ` (x${q.stack})` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {data.location_items.length > 0 ? (
        <section className="stack-sm">
          <h2>Titik Gathering Map Reguler ({data.location_items.length})</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lokasi</th>
                  <th>Area</th>
                  <th>Rank</th>
                  <th>Peluang</th>
                </tr>
              </thead>
              <tbody>
                {data.location_items.map((l, idx) => (
                  <tr key={`${l.location_name}-${l.area}-${idx}`}>
                    <td style={{ fontWeight: 600 }}>{l.location_name}</td>
                    <td className="mono">{l.area ?? "-"}</td>
                    <td className="mono">{l.rank}</td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {l.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="paper-card stack-md">
        <h2>Dipakai Untuk Membuat (Reverse Lookup)</h2>
        <div className="two-col-grid">
          <div className="stack-sm">
            <h3>Charm ({data.used_in.charms.length})</h3>
            {data.used_in.charms.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>Tidak dipakai pada Charm.</p>
            ) : (
              data.used_in.charms.map((c) => (
                <Link key={c.id} to={`/charms/${c.slug}`} className="material-row" style={{ textDecoration: "none" }}>
                  <span style={{ fontWeight: 600, color: "var(--accent-guild)" }}>{c.name}</span>
                  <span className="badge mono">x{c.quantity}</span>
                </Link>
              ))
            )}

            <h3 style={{ marginTop: "0.75rem" }}>Armor ({data.used_in.armors.length})</h3>
            {data.used_in.armors.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>Tidak dipakai pada Armor.</p>
            ) : (
              data.used_in.armors.map((a) => (
                <Link key={a.id} to={`/armors/${a.slug}`} className="material-row" style={{ textDecoration: "none" }}>
                  <span style={{ fontWeight: 600, color: "var(--accent-guild)" }}>{a.name}</span>
                  <span className="badge mono">x{a.quantity}</span>
                </Link>
              ))
            )}
          </div>

          <div className="stack-sm">
            <h3>Senjata ({data.used_in.weapons.length})</h3>
            {data.used_in.weapons.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>Tidak dipakai pada Senjata.</p>
            ) : (
              data.used_in.weapons.map((w) => (
                <Link key={w.id} to={`/weapons/${w.slug}`} className="material-row" style={{ textDecoration: "none" }}>
                  <div>
                    <div style={{ fontWeight: 600, color: "var(--accent-guild)" }}>{w.name}</div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>{w.weapon_type}</div>
                  </div>
                  <span className="badge mono">x{w.quantity}</span>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
