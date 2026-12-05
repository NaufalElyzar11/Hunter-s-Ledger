import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type MonsterAura, type MonsterDetailResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ErrorState, LoadingState } from "../components/StateView";
import { formatLevelRanges } from "../lib/format";
import { ElementIcon, ItemIcon, MonsterPortrait, RegionIcon } from "../components/GameIcon";

type DamageFilter = "all" | "cut" | "impact" | "shot";

function resolveDynamicAura(slug: string, base: MonsterAura | undefined, phaseName: string | undefined): MonsterAura {
  if (slug === "alatreon" && phaseName) {
    if (/fire/i.test(phaseName)) return "fire";
    if (/ice/i.test(phaseName)) return "ice";
    if (/dragon/i.test(phaseName)) return "dragon";
  }
  return base ?? "fire";
}

const ELEM_KEYS: Array<{ key: "fire" | "water" | "thunder" | "ice" | "dragon"; label: string }> = [
  { key: "fire", label: "Fire" },
  { key: "water", label: "Water" },
  { key: "thunder", label: "Thunder" },
  { key: "ice", label: "Ice" },
  { key: "dragon", label: "Dragon" },
];

function ElemHzvCell({ val }: { val: number | null }) {
  const strong = (val ?? 0) >= 20;
  return (
    <td className={`mono ${strong ? "elem-cell" : ""}`}>
      {val ?? "-"}
      {strong ? " +" : ""}
    </td>
  );
}

const AILMENT_LABELS: Array<[string, string]> = [
  ["fireblight", "Fireblight"],
  ["waterblight", "Waterblight"],
  ["thunderblight", "Thunderblight"],
  ["iceblight", "Iceblight"],
  ["dragonblight", "Dragonblight"],
  ["blastblight", "Blastblight"],
  ["poison", "Poison"],
  ["sleep", "Sleep"],
  ["paralysis", "Paralysis"],
  ["bleed", "Bleed"],
  ["stun", "Stun"],
  ["mud", "Mud"],
  ["effluvia", "Effluvia"],
  ["defense_down", "Defense Down"],
];

function stars(val: number | null): string {
  if (!val || val <= 0) return "Imun (0)";
  return `${val}*`;
}

export function MonsterDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { openMaterialDrawer } = useLedger();

  const [data, setData] = useState<MonsterDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePhase, setActivePhase] = useState(0);
  const [damageFilter, setDamageFilter] = useState<DamageFilter>("all");

  const load = () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    api
      .getMonsterDetail(slug)
      .then((res) => {
        setData(res);
        setActivePhase(0);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [slug]);

  if (loading) return <LoadingState message="Memuat lembar taktis monster..." />;
  if (error || !data) return <ErrorState message={error ?? "Monster tidak ditemukan."} onRetry={load} />;

  const m = data.monster;
  const currentPhase = data.hitzone_phases[activePhase] ?? data.hitzone_phases[0];
  const dynamicAura = resolveDynamicAura(m.slug, m.aura, currentPhase?.phase);
  const activeAilments = data.ailments
    ? AILMENT_LABELS.filter(([key]) => Number(data.ailments?.[key]) === 1).map(([, label]) => label)
    : [];

  // Derive top elemental weakness + highest melee/shot HZV part for quick mid-hunt scanning.
  const weaknessSource =
    m.slug === "alatreon" && currentPhase?.phase
      ? (data.weaknesses.find((w) => {
          const p = currentPhase.phase.toLowerCase();
          return (w.form + " " + (w.alt_description ?? "")).toLowerCase().includes(p.split(" ")[0]);
        }) ?? data.weaknesses[0])
      : data.weaknesses[0];

  let topElem: { key: string; label: string; rating: number } | null = null;
  if (weaknessSource) {
    for (const e of ELEM_KEYS) {
      const rating = weaknessSource[e.key] ?? 0;
      if (rating > (topElem?.rating ?? 0)) topElem = { key: e.key, label: e.label, rating };
    }
  }

  let bestPart: { name: string; kind: string; val: number } | null = null;
  if (currentPhase) {
    for (const pt of currentPhase.parts) {
      const candidates: Array<[string, number | null]> = [
        ["Sever", pt.cut],
        ["Blunt", pt.impact],
        ["Shot", pt.shot],
      ];
      for (const [kind, val] of candidates) {
        if (val != null && val > (bestPart?.val ?? 0)) {
          bestPart = { name: pt.part_name, kind, val };
        }
      }
    }
  }

  return (
    <div className="stack-lg">
      <section className="hero-band" aria-labelledby="monster-title">
        <div className="hero-copy">
          <p className="journal-kicker">
            <Link to="/monsters">Ensiklopedia monster</Link> / {m.ecology}
          </p>
          <h1 id="monster-title" className="hero-title">
            {m.name}
          </h1>
          {m.description ? <p className="hero-lede">{m.description}</p> : null}
          <div className="row-wrap">
            <span className={m.capturable ? "badge badge-moss" : "badge badge-accent"}>
              {m.capturable ? "Bisa di-Capture (Trap Aktif)" : "Imun Trap (Slay Only)"}
            </span>
            {data.ailments?.roar ? <span className="badge badge-ochre">Roar: {String(data.ailments.roar)}</span> : null}
            {data.ailments?.wind ? <span className="badge">Wind: {String(data.ailments.wind)}</span> : null}
            {data.ailments?.tremor ? <span className="badge">Tremor: {String(data.ailments.tremor)}</span> : null}
          </div>
          {topElem || bestPart ? (
            <div className="hero-tactics" aria-label="Ringkasan taktis cepat">
              {topElem && topElem.rating > 0 ? (
                <span className="tactic-chip">
                  <ElementIcon element={topElem.key} size={16} />
                  <span>
                    Elemen Utama: <strong>{topElem.label} {topElem.rating}*</strong>
                  </span>
                </span>
              ) : null}
              {bestPart ? (
                <span className="tactic-chip mono">
                  Titik Lemah Terbaik: <strong>{bestPart.name}</strong> ({bestPart.kind} {bestPart.val})
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="hero-figure">
          <MonsterPortrait key={`${m.slug}-${dynamicAura}`} slug={m.slug} name={m.name} aura={dynamicAura} size={270} />
        </div>
      </section>

      {/* Weaknesses & Guiding Lands Spawn */}
      <div className="two-col-grid">
        <section className="paper-card stack-sm">
          <h2>Kelemahan Elemen &amp; Status</h2>
          {data.weaknesses.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
              Data bintang kelemahan tidak tersedia untuk monster ini.
            </p>
          ) : (
            data.weaknesses.map((w, idx) => (
              <div key={`${w.form}-${idx}`} className="inset-panel stack-sm">
                <div style={{ fontWeight: 700 }}>
                  Form: {w.form === "normal" ? "Normal" : w.alt_description || w.form}
                </div>
                <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)" }}>
                  <span className={(w.fire ?? 0) >= 3 ? "badge badge-accent with-icon" : "badge with-icon"} style={{ gap: "0.3rem" }}>
                    <ElementIcon element="fire" size={15} />
                    Fire {stars(w.fire)}
                  </span>
                  <span className={(w.water ?? 0) >= 3 ? "badge badge-accent with-icon" : "badge with-icon"} style={{ gap: "0.3rem" }}>
                    <ElementIcon element="water" size={15} />
                    Water {stars(w.water)}
                  </span>
                  <span className={(w.thunder ?? 0) >= 3 ? "badge badge-accent with-icon" : "badge with-icon"} style={{ gap: "0.3rem" }}>
                    <ElementIcon element="thunder" size={15} />
                    Thunder {stars(w.thunder)}
                  </span>
                  <span className={(w.ice ?? 0) >= 3 ? "badge badge-accent with-icon" : "badge with-icon"} style={{ gap: "0.3rem" }}>
                    <ElementIcon element="ice" size={15} />
                    Ice {stars(w.ice)}
                  </span>
                  <span className={(w.dragon ?? 0) >= 3 ? "badge badge-accent with-icon" : "badge with-icon"} style={{ gap: "0.3rem" }}>
                    <ElementIcon element="dragon" size={15} />
                    Dragon {stars(w.dragon)}
                  </span>
                </div>
                <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                  <span className="with-icon" style={{ gap: "0.25rem" }}>
                    <ElementIcon element="poison" size={14} />
                    Poison {stars(w.poison)}
                  </span>
                  <span className="with-icon" style={{ gap: "0.25rem" }}>
                    <ElementIcon element="sleep" size={14} />
                    Sleep {stars(w.sleep)}
                  </span>
                  <span className="with-icon" style={{ gap: "0.25rem" }}>
                    <ElementIcon element="paralysis" size={14} />
                    Paralysis {stars(w.paralysis)}
                  </span>
                  <span className="with-icon" style={{ gap: "0.25rem" }}>
                    <ElementIcon element="blast" size={14} />
                    Blast {stars(w.blast)}
                  </span>
                  <span className="with-icon" style={{ gap: "0.25rem" }}>
                    <ElementIcon element="stun" size={14} />
                    Stun {stars(w.stun)}
                  </span>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="stack-md">
          <div className="paper-card stack-sm">
            <h3>Ancaman Blight &amp; Status</h3>
            {activeAilments.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                Tidak ada blight khusus tercatat.
              </p>
            ) : (
              <div className="row-wrap">
                {activeAilments.map((al) => (
                  <span key={al} className="badge badge-ochre">
                    {al}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="paper-card stack-sm">
            <h3>Wilayah Guiding Lands</h3>
            {data.guiding_lands.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                Monster ini tidak spawn di Guiding Lands (diburunya lewat Quest khusus / Event).
              </p>
            ) : (
              data.guiding_lands.map((gl) => (
                <div
                  key={gl.region}
                  className="inset-panel row-wrap"
                  style={{ justifyContent: "space-between", fontSize: "var(--text-sm)" }}
                >
                  <Link
                    to={`/guiding-lands?region=${encodeURIComponent(gl.region)}`}
                    className="with-icon"
                    style={{ fontWeight: 700 }}
                  >
                    <RegionIcon region={gl.region} size={30} />
                    {gl.region} Region
                  </Link>
                  <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)" }}>
                    {gl.normal_levels.length > 0 ? (
                      <span className="badge">Normal Lv {formatLevelRanges(gl.normal_levels)}</span>
                    ) : null}
                    {gl.tempered_levels.length > 0 ? (
                      <span className="badge badge-ochre">Tempered Lv {formatLevelRanges(gl.tempered_levels)}</span>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Focal Point: Hitzones & Tenderize */}
      {data.hitzone_phases.length > 0 && currentPhase ? (
        <section className="paper-card stack-md">
          <div className="row-wrap" style={{ justifyContent: "space-between" }}>
            <div>
              <h2>Hitzone &amp; Kalkulasi Tenderize</h2>
              <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)", marginTop: "0.2rem" }}>
                Angka dalam tanda kurung adalah estimasi setelah Clutch Claw Tenderize. Sel bertanda * memicu Weakness
                Exploit (HZV &gt;= 45), dan sel elemen bertanda + menunjukkan rentan elemen (HZV &gt;= 20).
              </p>
            </div>

            <div className="row-wrap">
              {(
                [
                  ["all", "Semua"],
                  ["cut", "Sever"],
                  ["impact", "Blunt"],
                  ["shot", "Shot"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`tab-btn ${damageFilter === id ? "active" : ""}`}
                  onClick={() => setDamageFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {data.hitzone_phases.length > 1 ? (
            <div className="tab-bar" role="tablist" aria-label="Pilih Fase Monster">
              {data.hitzone_phases.map((p, idx) => (
                <button
                  key={p.phase}
                  type="button"
                  role="tab"
                  aria-selected={idx === activePhase}
                  className={`tab-btn ${idx === activePhase ? "active" : ""}`}
                  onClick={() => setActivePhase(idx)}
                >
                  Fase: {p.phase}
                </button>
              ))}
            </div>
          ) : null}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bagian</th>
                  {damageFilter === "all" || damageFilter === "cut" ? <th>Sever (Tend.)</th> : null}
                  {damageFilter === "all" || damageFilter === "impact" ? <th>Blunt (Tend.)</th> : null}
                  {damageFilter === "all" || damageFilter === "shot" ? <th>Shot (Tend.)</th> : null}
                  <th>Fire</th>
                  <th>Water</th>
                  <th>Thun</th>
                  <th>Ice</th>
                  <th>Drag</th>
                </tr>
              </thead>
              <tbody>
                {currentPhase.parts.map((pt, idx) => (
                  <tr key={`${pt.part_name}-${idx}`}>
                    <td style={{ fontWeight: 700 }}>{pt.part_name}</td>
                    {damageFilter === "all" || damageFilter === "cut" ? (
                      <td className={`mono ${pt.cut_wex ? "wex-cell" : ""}`}>
                        {pt.cut ?? "-"} ({pt.cut_tenderized ?? "-"}){pt.cut_wex ? " *" : ""}
                      </td>
                    ) : null}
                    {damageFilter === "all" || damageFilter === "impact" ? (
                      <td className={`mono ${pt.impact_wex ? "wex-cell" : ""}`}>
                        {pt.impact ?? "-"} ({pt.impact_tenderized ?? "-"}){pt.impact_wex ? " *" : ""}
                      </td>
                    ) : null}
                    {damageFilter === "all" || damageFilter === "shot" ? (
                      <td className={`mono ${pt.shot_wex ? "wex-cell" : ""}`}>
                        {pt.shot ?? "-"} ({pt.shot_tenderized ?? "-"}){pt.shot_wex ? " *" : ""}
                      </td>
                    ) : null}
                    <ElemHzvCell val={pt.fire} />
                    <ElemHzvCell val={pt.water} />
                    <ElemHzvCell val={pt.thunder} />
                    <ElemHzvCell val={pt.ice} />
                    <ElemHzvCell val={pt.dragon} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Breakable Parts & Notable Drops */}
      <div className="two-col-grid">
        <section className="paper-card stack-sm">
          <h2>Bagian Tubuh Breakable ({data.breaks.length})</h2>
          {data.breaks.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>Tidak ada data part break khusus.</p>
          ) : (
            data.breaks.map((b, idx) => (
              <div key={`${b.part_name}-${idx}`} className="inset-panel row-wrap" style={{ justifyContent: "space-between" }}>
                <strong>{b.part_name}</strong>
                <div className="row-wrap mono" style={{ fontSize: "var(--text-xs)" }}>
                  {b.wound ? <span className="badge">Break</span> : null}
                  {b.sever ? <span className="badge badge-accent">Severable</span> : null}
                  {b.extract ? <span className="badge badge-ochre">Kinsect: {b.extract}</span> : null}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="paper-card stack-sm">
          <h2>Drop Material Utama ({data.notable_drops.length})</h2>
          <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
            Klik material untuk langsung melihat cara farming tercepat di panel samping.
          </p>
          {data.notable_drops.map((d, idx) => (
            <button
              key={`${d.id}-${d.rank}-${idx}`}
              type="button"
              className="material-row"
              onClick={() => openMaterialDrawer(d.slug, d.name)}
            >
              <span className="with-icon">
                <ItemIcon slug={d.slug} size={34} />
                <span>
                  <span style={{ display: "block", fontWeight: 700, color: "var(--accent-guild)", textDecoration: "underline" }}>
                    {d.name}
                  </span>
                  <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                    Rank {d.rank} · Rarity {d.rarity ?? "?"}
                  </span>
                </span>
              </span>
              <span className="badge mono">Maks {d.max_percentage}%</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
