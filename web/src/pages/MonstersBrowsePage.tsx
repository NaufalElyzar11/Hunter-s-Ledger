import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { MONSTER_TABS, SectionTabs } from "../components/SectionTabs";
import { ElementIcon, MonsterIcon } from "../components/GameIcon";

interface MonsterListItem {
  id: number;
  slug: string;
  name: string;
  ecology: string;
  size: string;
  pitfall_trap: number;
  shock_trap: number;
  fire: number | null;
  water: number | null;
  thunder: number | null;
  ice: number | null;
  dragon: number | null;
}

function topWeaknesses(m: MonsterListItem): Array<[string, number]> {
  const elems: Array<[string, number]> = [
    ["Fire", m.fire ?? 0],
    ["Water", m.water ?? 0],
    ["Thunder", m.thunder ?? 0],
    ["Ice", m.ice ?? 0],
    ["Dragon", m.dragon ?? 0],
  ];
  const best = Math.max(...elems.map((e) => e[1]));
  if (best <= 0) return [];
  return elems.filter((e) => e[1] === best);
}

export function MonstersBrowsePage() {
  const [q, setQ] = useState("");
  const [size, setSize] = useState("large");
  const [items, setItems] = useState<MonsterListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .browseMonsters(size, q)
      .then((res) => setItems(res.items))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = window.setTimeout(load, 80);
    return () => window.clearTimeout(timer);
  }, [size, q]);

  return (
    <div className="stack-md">
      <SectionTabs label="Sub-menu Monster" tabs={MONSTER_TABS} />

      <section className="journal-header">
        <div>
          <h1>Ensiklopedia Monster</h1>
          <p className="journal-subtitle">
            Buka lembar taktis monster untuk cek kelemahan elemen per fase, Hitzone &amp; Tenderize (WEX), imunitas Trap,
            dan wilayah Guiding Lands.
          </p>
        </div>
      </section>

      <section className="paper-card row-wrap">
        <div style={{ flex: "1 1 240px" }}>
          <label className="sr-only" htmlFor="monster-search-input">
            Cari nama atau tipe monster
          </label>
          <input
            id="monster-search-input"
            type="search"
            className="field-input"
            placeholder="Cari monster atau ekologi (misal: Alatreon, Fatalis, Elder Dragon, Rathian)..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="field-select"
          style={{ width: "auto", minWidth: "160px" }}
          value={size}
          onChange={(e) => setSize(e.target.value)}
          aria-label="Filter Ukuran Monster"
        >
          <option value="large">Monster Besar</option>
          <option value="all">Semua Monster</option>
          <option value="small">Monster Kecil</option>
        </select>
      </section>

      {loading ? (
        <LoadingState message="Memuat daftar monster..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Monster tidak ditemukan"
          description="Coba kata kunci lain atau ubah filter ukuran monster."
          action={
            <button type="button" className="btn" onClick={() => setQ("")}>
              Reset Pencarian
            </button>
          }
        />
      ) : (
        <div className="card-grid deal-in">
          {items.map((m, i) => {
            const weak = topWeaknesses(m);
            const capturable = m.pitfall_trap === 1 || m.shock_trap === 1;
            return (
              <Link
                key={m.id}
                to={`/monsters/${m.slug}`}
                className="paper-card monster-tile tile-lift"
                style={{ "--deal-i": i } as React.CSSProperties}
              >
                <MonsterIcon slug={m.slug} size={64} />
                <span className="monster-tile-body">
                  <span className="monster-tile-name">{m.name}</span>
                  <span className="monster-tile-eco">{m.ecology}</span>
                  <span className="row-wrap" style={{ gap: "0.35rem" }}>
                    {weak.map(([el, stars]) => (
                      <span key={el} className="badge badge-ochre with-icon" style={{ gap: "0.3rem" }}>
                        <ElementIcon element={el} size={14} />
                        Lemah {el} {"★".repeat(stars)}
                      </span>
                    ))}
                    <span className={capturable ? "badge badge-moss" : "badge badge-accent"}>
                      {capturable ? "Capture" : "Slay Only"}
                    </span>
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
