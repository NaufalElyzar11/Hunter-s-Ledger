import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type CalcReferenceResponse, type CalcWeapon } from "../lib/api";
import { computeCalc } from "../lib/calc";
import { ErrorState, LoadingState } from "../components/StateView";
import { BUILD_TABS, SectionTabs } from "../components/SectionTabs";
import { UiIcon, WeaponIcon } from "../components/GameIcon";
import { useCountUp } from "../lib/motion";

/** A result number that rolls to its new value visually while keeping the accessible readout static. */
function Rolling({ value, digits = 0, suffix = "" }: { value: number; digits?: number; suffix?: string }) {
  const shown = useCountUp(value);
  const fmtVal = (n: number) =>
    `${n.toLocaleString("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: digits })}${suffix}`;
  return (
    <strong className="mono">
      <span aria-hidden="true">{fmtVal(shown)}</span>
      <span className="sr-only">{fmtVal(value)}</span>
    </strong>
  );
}

function fmt(v: number, digits = 1): string {
  return v.toLocaleString("id-ID", { maximumFractionDigits: digits });
}

function signed(v: number): string {
  return `${v > 0 ? "+" : ""}${fmt(v, 0)}`;
}

function levelSummary(l: { attack: number; affinity: number; affinity_wound: number; crit_bonus: number | null }): string {
  const parts: string[] = [];
  if (l.attack) parts.push(`Attack +${l.attack}`);
  if (l.affinity) parts.push(`Affinity +${l.affinity}%`);
  if (l.affinity_wound) parts.push(`+${l.affinity_wound}% di luka`);
  if (l.crit_bonus !== null) parts.push(`Critical ${l.crit_bonus}%`);
  return parts.join(", ");
}

export function CalculatorPage() {
  const [params, setParams] = useSearchParams();
  const buildId = params.get("build");
  const [ref, setRef] = useState<CalcReferenceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weaponType, setWeaponType] = useState("great-sword");
  const [attack, setAttack] = useState(1000);
  const [baseAffinity, setBaseAffinity] = useState(0);
  const [weaponName, setWeaponName] = useState<string | null>(null);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [conditions, setConditions] = useState<Record<string, boolean>>({});
  const [extraRaw, setExtraRaw] = useState(0);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CalcWeapon[]>([]);
  const [buildNote, setBuildNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRef(await api.getCalcReference());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data kalkulator.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Prefill from a curated build (?build=id): weapon stats and the build's Meta skill levels.
  useEffect(() => {
    if (!buildId || !ref) return;
    let cancelled = false;
    api
      .getBuild(buildId)
      .then((b) => {
        if (cancelled) return;
        setWeaponType(b.weapon_type);
        setAttack(b.weapon.attack ?? 0);
        setBaseAffinity(b.weapon.affinity ?? 0);
        setWeaponName(b.weapon.name);
        const names = new Set(ref.skills.map((s) => s.name));
        const next: Record<string, number> = {};
        for (const s of b.meta.skills) if (names.has(s.skill_name)) next[s.skill_name] = s.level;
        setLevels(next);
        setBuildNote(`Diisi dari build "${b.title}" (varian Meta).`);
      })
      .catch(() => setBuildNote("Build tidak ditemukan."));
    return () => {
      cancelled = true;
    };
  }, [buildId, ref]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setMatches([]);
      return;
    }
    const t = setTimeout(() => {
      api
        .searchCalcWeapons({ q })
        .then((r) => setMatches(r.weapons))
        .catch(() => setMatches([]));
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const multiplier = ref?.weapon_classes.find((w) => w.key === weaponType)?.multiplier ?? 1;
  const result = useMemo(
    () =>
      ref
        ? computeCalc(ref, {
            multiplier,
            attackDisplay: attack,
            baseAffinity,
            levels,
            conditions,
            extraTrueRaw: extraRaw,
          })
        : null,
    [ref, multiplier, attack, baseAffinity, levels, conditions, extraRaw],
  );

  const pickWeapon = (w: CalcWeapon) => {
    setWeaponType(w.weapon_type);
    setAttack(w.attack);
    setBaseAffinity(w.affinity ?? 0);
    setWeaponName(w.name);
    setQuery("");
    setMatches([]);
  };

  const resetAll = () => {
    setLevels({});
    setConditions({});
    setExtraRaw(0);
    setBuildNote(null);
    if (buildId) {
      const next = new URLSearchParams(params);
      next.delete("build");
      setParams(next, { replace: true });
    }
  };

  const usedConditions = useMemo(() => {
    if (!ref) return [];
    const keys = new Set<string>();
    for (const s of ref.skills) {
      if (s.condition === "always") continue;
      if (s.condition === "weak") {
        keys.add("weak");
        keys.add("wound");
      } else keys.add(s.condition);
    }
    return [...keys].filter((k) => ref.conditions[k]);
  }, [ref]);

  return (
    <div className="stack-lg">
      <SectionTabs label="Bagian Build" tabs={BUILD_TABS} />
      <section className="journal-header">
        <div>
          <h1>Kalkulator Affinity</h1>
          <p className="journal-subtitle">
            Hitung Affinity total dan Effective Raw dari senjata dan skill. Angka tiap level skill diambil dari deskripsi
            skill di game.
          </p>
        </div>
      </section>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !ref || !result ? (
        <LoadingState message="Memuat data skill..." />
      ) : (
        <>
          <div className="calc-layout">
            <div className="stack-md">
              <section className="paper-card stack-sm" aria-labelledby="calc-weapon-title">
                <h2 id="calc-weapon-title">Senjata</h2>
                {buildNote ? (
                  <p className="step-detail" style={{ margin: 0 }}>
                    {buildNote}
                  </p>
                ) : null}
                <label className="field-label" htmlFor="calc-weapon-search">
                  Cari senjata (opsional)
                </label>
                <input
                  id="calc-weapon-search"
                  className="field-input"
                  type="search"
                  placeholder="Contoh: Fatalis, Safi"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoComplete="off"
                />
                {matches.length > 0 ? (
                  <div className="row-wrap" style={{ gap: "0.4rem" }}>
                    {matches.map((m) => (
                      <button key={m.slug} type="button" className="chip-button" onClick={() => pickWeapon(m)}>
                        {m.name} <span className="mono">{m.attack}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {weaponName ? (
                  <p className="with-icon" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                    <WeaponIcon type={weaponType} size={34} />
                    <span>
                      Dipakai: <strong>{weaponName}</strong>
                    </span>
                  </p>
                ) : null}
                <div className="calc-fields">
                  <div className="stack-sm" style={{ gap: "0.25rem" }}>
                    <label className="field-label" htmlFor="calc-type">
                      Jenis senjata
                    </label>
                    <select
                      id="calc-type"
                      className="field-select"
                      value={weaponType}
                      onChange={(e) => {
                        setWeaponType(e.target.value);
                        setWeaponName(null);
                      }}
                    >
                      {ref.weapon_classes.map((w) => (
                        <option key={w.key} value={w.key}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="stack-sm" style={{ gap: "0.25rem" }}>
                    <label className="field-label" htmlFor="calc-attack">
                      Attack (angka di game)
                    </label>
                    <input
                      id="calc-attack"
                      className="field-input mono"
                      type="number"
                      min={0}
                      max={3000}
                      value={attack}
                      onChange={(e) => {
                        setAttack(Math.max(0, Number(e.target.value) || 0));
                        setWeaponName(null);
                      }}
                    />
                  </div>
                  <div className="stack-sm" style={{ gap: "0.25rem" }}>
                    <label className="field-label" htmlFor="calc-aff">
                      Affinity senjata (%)
                    </label>
                    <input
                      id="calc-aff"
                      className="field-input mono"
                      type="number"
                      min={-100}
                      max={100}
                      value={baseAffinity}
                      onChange={(e) => {
                        setBaseAffinity(Math.max(-100, Math.min(100, Number(e.target.value) || 0)));
                        setWeaponName(null);
                      }}
                    />
                  </div>
                  <div className="stack-sm" style={{ gap: "0.25rem" }}>
                    <label className="field-label" htmlFor="calc-extra">
                      Bonus raw lain (true raw)
                    </label>
                    <input
                      id="calc-extra"
                      className="field-input mono"
                      type="number"
                      min={0}
                      max={200}
                      value={extraRaw}
                      onChange={(e) => setExtraRaw(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </div>
                </div>
                <p className="step-detail" style={{ margin: 0 }}>
                  True Raw = Attack {fmt(attack, 0)} / multiplier {fmt(multiplier)} = {fmt(result.trueRaw, 0)}. Bonus raw lain
                  diisi manual, misalnya dari item atau makanan.
                </p>
              </section>

              <section className="paper-card stack-sm" aria-labelledby="calc-skill-title">
                <div className="row-wrap" style={{ justifyContent: "space-between", gap: "0.5rem" }}>
                  <h2 id="calc-skill-title" style={{ margin: 0 }}>
                    Skill
                  </h2>
                  <button type="button" className="link-button" onClick={resetAll}>
                    Kosongkan skill
                  </button>
                </div>
                <div className="calc-skill-grid">
                  {ref.skills.map((s) => {
                    const lv = levels[s.name] ?? 0;
                    const row = s.levels.find((l) => l.level === lv);
                    const id = `calc-skill-${s.slug}`;
                    return (
                      <div key={s.name} className="inset-panel stack-sm calc-skill" style={{ gap: "0.25rem" }}>
                        <label className="field-label" htmlFor={id}>
                          {s.name}
                        </label>
                        <select
                          id={id}
                          className="field-select"
                          value={lv}
                          onChange={(e) => setLevels({ ...levels, [s.name]: Number(e.target.value) })}
                        >
                          <option value={0}>Tidak ada</option>
                          {s.levels.map((l) => (
                            <option key={l.level} value={l.level}>
                              Lv {l.level}
                            </option>
                          ))}
                        </select>
                        {row ? <span className="step-detail">{levelSummary(row)}</span> : null}
                        <span className="step-detail">{s.label}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="paper-card stack-sm" aria-labelledby="calc-cond-title">
                <div className="row-wrap" style={{ justifyContent: "space-between", gap: "0.5rem" }}>
                  <h2 id="calc-cond-title">Kondisi</h2>
                  {["weak", "wound", "enraged"].some((k) => usedConditions.includes(k)) ? (
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => {
                        const presetKeys = ["weak", "wound", "enraged"].filter((k) => usedConditions.includes(k));
                        const allOn = presetKeys.every((k) => !!conditions[k]);
                        const next = { ...conditions };
                        for (const k of presetKeys) next[k] = !allOn;
                        setConditions(next);
                      }}
                    >
                      {["weak", "wound", "enraged"]
                        .filter((k) => usedConditions.includes(k))
                        .every((k) => !!conditions[k])
                        ? "Matikan Preset Hunt"
                        : "Preset Hunt Standar"}
                    </button>
                  ) : null}
                </div>
                <p className="step-detail" style={{ margin: 0 }}>
                  Skill bersyarat hanya dihitung jika kondisinya dicentang.
                </p>
                <div className="calc-cond-grid">
                  {usedConditions.map((k) => (
                    <label key={k} className="toggle-row">
                      <input
                        type="checkbox"
                        checked={!!conditions[k]}
                        onChange={(e) => setConditions({ ...conditions, [k]: e.target.checked })}
                      />
                      {ref.conditions[k]}
                    </label>
                  ))}
                </div>
              </section>

              <div className="calc-mini" aria-hidden="true">
                <span>
                  Affinity <strong className="mono">{fmt(result.affinity, 0)}%</strong>
                </span>
                <span>
                  True Raw <strong className="mono">{fmt(result.totalTrueRaw, 0)}</strong>
                </span>
                <span>
                  Effective Raw <strong className="mono">{fmt(result.effectiveRaw)}</strong>
                </span>
              </div>
            </div>

            <section className="paper-card stack-sm calc-result" aria-labelledby="calc-result-title">
              <h2 id="calc-result-title">Hasil</h2>
              <p className="sr-only" aria-live="polite">
                Affinity {fmt(result.affinity, 0)} persen, True Raw {fmt(result.totalTrueRaw, 0)}, Effective Raw{" "}
                {fmt(result.effectiveRaw)}.
              </p>
              <div className="calc-stats">
                <div className="calc-stat">
                  <span className="step-detail calc-stat-label">
                    <UiIcon name="affinity" size={16} />
                    Affinity
                  </span>
                  <Rolling value={result.affinity} suffix="%" />
                </div>
                <div className="calc-stat">
                  <span className="step-detail">Damage critical</span>
                  <strong className="mono">+{result.critBonusPct}%</strong>
                </div>
                <div className="calc-stat">
                  <span className="step-detail">True Raw total</span>
                  <Rolling value={result.totalTrueRaw} />
                </div>
                <div className="calc-stat">
                  <span className="step-detail calc-stat-label">
                    <UiIcon name="attack" size={16} />
                    Effective Raw
                  </span>
                  <Rolling value={result.effectiveRaw} digits={1} />
                </div>
              </div>
              {(() => {
                const clamped = Math.max(-100, Math.min(100, result.affinityRaw));
                const neg = clamped < 0;
                const widthPct = (Math.abs(clamped) / 100) * 50;
                const leftPct = neg ? 50 - widthPct : 50;
                return (
                  <div className="affinity-gauge-wrap">
                    <div className="affinity-gauge-head mono">
                      <span>Gauge Affinity</span>
                      <span>
                        {fmt(result.affinity, 0)}%
                        {result.overCap > 0 ? ` (+${fmt(result.overCap, 0)}% overcap)` : ""}
                      </span>
                    </div>
                    <div className="affinity-gauge-track" aria-hidden="true">
                      <div className="affinity-gauge-zero" />
                      <div
                        className={`affinity-gauge-fill ${neg ? "is-negative" : "is-positive"}`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="affinity-gauge-ticks mono" aria-hidden="true">
                      <span>-100%</span>
                      <span>0%</span>
                      <span>+100%</span>
                    </div>
                  </div>
                );
              })()}
              <p className="step-detail" style={{ margin: 0 }}>
                Setara Attack di game: {fmt(result.effectiveDisplay, 0)} (Effective Raw x {fmt(multiplier)}). Pengali
                rata-rata critical: x{fmt(result.critMultiplier, 3)}.
              </p>
              {result.overCap > 0 ? (
                <p className="calc-warn" role="status">
                  Affinity total {fmt(result.affinityRaw, 0)}%; {fmt(result.overCap, 0)}% di atas 100% tidak berguna.
                </p>
              ) : null}
              {result.affinity < 0 ? (
                <p className="calc-warn" role="status">
                  Affinity negatif: serangan bisa terkena penalti {ref.crit.negative_penalty_pct}%, dan Critical Boost
                  tidak berlaku.
                </p>
              ) : null}
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Sumber</th>
                      <th scope="col">Raw</th>
                      <th scope="col">Affinity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.lines.map((l) => (
                      <tr key={l.source}>
                        <td>{l.source}</td>
                        <td className="mono">{l.attack ? signed(l.attack) : ""}</td>
                        <td className="mono">{l.affinity ? `${signed(l.affinity)}%` : l.source === "Senjata" ? "0%" : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="paper-card stack-sm" aria-labelledby="calc-ref-title">
            <h2 id="calc-ref-title">Referensi Threshold Skill</h2>
            <p className="step-detail" style={{ margin: 0 }}>
              {ref.reference_note}
            </p>
            <div className="card-grid">
              {ref.reference.map((r) => (
                <div key={r.skill} className="inset-panel stack-sm" style={{ gap: "0.35rem" }}>
                  <strong>{r.skill}</strong>
                  <ul className="calc-ref-list">
                    {r.levels.map((l) => (
                      <li key={l.level}>
                        <span className="mono">Lv {l.level}</span> {l.description}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <details className="source-details">
              <summary>Sumber data</summary>
              <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                {ref.sources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </details>
          </section>
        </>
      )}
    </div>
  );
}
