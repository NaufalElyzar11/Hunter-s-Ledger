import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type ItemFarmingPlan } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ErrorState, LoadingState } from "./StateView";
import { ItemIcon, MonsterIcon } from "./GameIcon";

export function MaterialDrawer() {
  const { drawerStack, popMaterialDrawer, closeMaterialDrawer, bumpWishlist, showToast } = useLedger();
  const navigate = useNavigate();
  const current = drawerStack[drawerStack.length - 1] ?? null;

  const [data, setData] = useState<ItemFarmingPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const loadItem = (slug: string) => {
    setLoading(true);
    setError(null);
    api
      .getItemFarmingPlan(slug)
      .then((plan) => setData(plan))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!current) {
      setData(null);
      return;
    }
    loadItem(current.slug);
  }, [current?.slug]);

  if (!current) return null;

  const handleAddToWishlist = async () => {
    if (!data) return;
    setAdding(true);
    try {
      await api.addWishlistTarget({
        target_type: "item",
        target_id: data.item.slug,
        title: `${data.item.name} x1`,
        to_level: 1,
      });
      bumpWishlist();
      showToast(`${data.item.name} ditambahkan ke Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambah ke Wishlist.");
    } finally {
      setAdding(false);
    }
  };

  const openFullPage = () => {
    const slug = current.slug;
    closeMaterialDrawer();
    navigate(`/items/${slug}`);
  };

  const openMonster = (monsterSlug: string) => {
    closeMaterialDrawer();
    navigate(`/monsters/${monsterSlug}`);
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Material ${current.label}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeMaterialDrawer();
      }}
    >
      <aside className="drawer-panel">
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div className="row-wrap" style={{ marginBottom: "0.25rem" }}>
              {drawerStack.length > 1 ? (
                <button type="button" className="btn btn-compact" onClick={popMaterialDrawer}>
                  Kembali
                </button>
              ) : null}
              <span className="badge badge-ochre">Detail Material</span>
              {data?.item.rarity ? <span className="badge mono">Rarity {data.item.rarity}</span> : null}
            </div>
            <h2 className="with-icon" style={{ fontSize: "1.35rem", gap: "0.6rem" }}>
              <ItemIcon slug={current.slug} size={40} />
              {data?.item.name ?? current.label}
            </h2>
          </div>
          <button type="button" className="btn btn-compact" onClick={closeMaterialDrawer} aria-label="Tutup panel material">
            Tutup
          </button>
        </div>

        <div className="drawer-body stack-md">
          {loading ? (
            <LoadingState message={`Memuat strategi farming ${current.label}...`} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => loadItem(current.slug)} />
          ) : data ? (
            <>
              {data.item.description ? (
                <p style={{ color: "var(--ink-secondary)", fontSize: "var(--text-sm)" }}>{data.item.description}</p>
              ) : null}

              <div className="row-wrap">
                <button type="button" className="btn btn-primary" disabled={adding} onClick={handleAddToWishlist}>
                  {adding ? "Menyimpan..." : "+ Tambah ke Wishlist"}
                </button>
                <button type="button" className="btn" onClick={openFullPage}>
                  Buka Halaman Penuh
                </button>
              </div>

              <section className="stack-sm">
                <h3>Rekomendasi Cara Tercepat</h3>
                {data.strategies.length === 0 ? (
                  <p style={{ color: "var(--ink-secondary)", fontSize: "var(--text-sm)" }}>
                    Belum ada sumber monster/gathering langsung tercatat untuk item ini.
                  </p>
                ) : (
                  data.strategies.map((strat) => (
                    <div
                      key={`${strat.kind}-${strat.priority}`}
                      className="paper-card stack-sm"
                      style={
                        strat.priority === 1
                          ? { borderColor: "var(--accent-guild)", backgroundColor: "var(--accent-tint)" }
                          : undefined
                      }
                    >
                      <div className="row-wrap">
                        <span className={strat.priority === 1 ? "badge badge-accent" : "badge badge-ochre"}>
                          #{strat.priority} {strat.badge}
                        </span>
                        {strat.monster_slug ? (
                          <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ minHeight: "36px", padding: "0 0.5rem", fontSize: "var(--text-xs)" }}
                            onClick={() => openMonster(strat.monster_slug!)}
                          >
                            Buka Lembar Monster
                          </button>
                        ) : null}
                      </div>
                      <div style={{ fontWeight: 700 }}>{strat.title}</div>
                      <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>{strat.summary}</p>
                      <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                        {strat.actions.map((act, idx) => (
                          <li key={idx} style={{ marginBottom: "0.25rem" }}>
                            {act}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </section>

              {data.tactical_notes.length > 0 ? (
                <section className="inset-panel stack-sm">
                  <h3>Catatan Taktis</h3>
                  <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                    {data.tactical_notes.map((note, idx) => (
                      <li key={idx} style={{ marginBottom: "0.25rem" }}>
                        {note}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {data.monster_rewards.length > 0 ? (
                <section className="stack-sm">
                  <h3>Tabel Drop Monster ({data.monster_rewards.length})</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Monster</th>
                          <th>Rank</th>
                          <th>Kondisi</th>
                          <th>Peluang</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.monster_rewards.slice(0, 15).map((r, idx) => (
                          <tr key={`${r.monster_id}-${r.condition}-${idx}`}>
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ padding: 0, minHeight: "32px", color: "var(--accent-guild)", textDecoration: "underline" }}
                                onClick={() => openMonster(r.monster_slug)}
                              >
                                <MonsterIcon slug={r.monster_slug} size={28} />
                                {r.monster_name}
                              </button>
                            </td>
                            <td className="mono">{r.rank}</td>
                            <td>{r.condition}</td>
                            <td className="mono" style={{ fontWeight: 700 }}>
                              {r.percentage}%{r.stack > 1 ? ` (x${r.stack})` : ""}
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
                  <h3>Quest Reward Teratas</h3>
                  <div className="stack-sm">
                    {data.quest_rewards.slice(0, 6).map((q, idx) => (
                      <div key={`${q.quest_id}-${idx}`} className="inset-panel" style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{q.quest_name}</div>
                          <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                            {q.category} {q.rank} {q.stars ? `${q.stars}*` : ""}
                          </div>
                        </div>
                        <span className="mono" style={{ fontWeight: 700 }}>
                          {q.percentage}%
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
