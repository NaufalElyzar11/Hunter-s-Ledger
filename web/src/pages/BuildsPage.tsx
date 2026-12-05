import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type BuildCatalogResponse, type BuildDetail, type BuildListResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { BUILD_TABS, SectionTabs } from "../components/SectionTabs";
import { AmmoTable, COATING_LABEL, ammoName, recoilLabel, reloadLabel } from "../components/AmmoTable";
import { ArmorIcon, DecorationIcon, MonsterIcon, WeaponIcon } from "../components/GameIcon";
import { SharpnessBar } from "../components/SharpnessBar";

const PART_LABEL: Record<string, string> = {
  head: "Kepala",
  chest: "Badan",
  arms: "Lengan",
  waist: "Pinggang",
  legs: "Kaki",
};

type DecoMode = "meta" | "budget";

function weaponStats(w: BuildDetail["weapon"]): string {
  const parts: string[] = [];
  if (w.rarity !== null) parts.push(`Rarity ${w.rarity}`);
  if (w.attack !== null) parts.push(`Attack ${w.attack}`);
  if (w.affinity !== null) parts.push(`Affinity ${w.affinity}%`);
  if (w.element) parts.push(`${w.element} ${w.element_attack ?? ""}${w.element_hidden ? " (tersembunyi)" : ""}`.trim());
  if (w.slots.length) parts.push(`Slot ${w.slots.join("-")}`);
  if (w.phial) parts.push(`Phial ${w.phial}`);
  if (w.shelling) parts.push(`Shelling ${w.shelling}`);
  if (w.kinsect_bonus) parts.push(`Bonus kinsect ${w.kinsect_bonus.replace("_", " ")}`);
  return parts.join(" · ");
}

function BuildCard({
  build,
  mode,
  stageLabel,
  contextLabel,
  focused,
  inWishlist,
  justSaved,
  onWishlist,
  busy,
}: {
  build: BuildDetail;
  mode: DecoMode;
  stageLabel: (k: string) => string;
  contextLabel: (k: string) => string;
  focused: boolean;
  inWishlist: boolean;
  justSaved: boolean;
  onWishlist: (b: BuildDetail) => void;
  busy: boolean;
}) {
  const v = build[mode];
  const activeBonuses = build.set_bonuses.filter((b) => b.active);
  return (
    <article id={`build-${build.id}`} className={`paper-card stack-md build-card ${focused ? "build-card-focused" : ""}`}>
      <header className="stack-sm" style={{ gap: "0.4rem" }}>
        <div className="row-wrap" style={{ gap: "0.4rem" }}>
          <span className="badge">{stageLabel(build.stage)}</span>
          {build.contexts.map((c) => (
            <span key={c} className={`badge ${c === "general" ? "" : "badge-ochre"}`}>
              {contextLabel(c)}
            </span>
          ))}
        </div>
        <h3 style={{ margin: 0 }}>{build.title}</h3>
        {build.archetype ? (
          <p className="step-detail" style={{ margin: 0 }}>
            Arketipe:{" "}
            <Link to={`/playbook/${build.weapon_type}#${build.archetype.id}`} className="link-button">
              {build.archetype.name}
            </Link>
          </p>
        ) : null}
      </header>

      <div className="build-grid">
        <section className="stack-sm" aria-label="Senjata dan armor">
          <div className="build-line">
            <span className="build-line-label">Senjata</span>
            <div>
              <Link to={`/weapons/${build.weapon.slug}`} className="link-button with-icon">
                <WeaponIcon type={build.weapon_type} size={30} />
                {build.weapon.name}
              </Link>
              <span className="step-detail" style={{ display: "block" }}>
                {weaponStats(build.weapon)}
              </span>
              {!build.weapon.ranged && build.weapon.sharpness ? (
                <div style={{ marginTop: "0.25rem" }}>
                  <SharpnessBar sharpness={build.weapon.sharpness} compact />
                </div>
              ) : null}
            </div>
          </div>
          {build.focus_ammo && build.weapon.ranged ? (
            <div className="build-line">
              <span className="build-line-label">Ammo Utama</span>
              <div>
                {(() => {
                  const f = build.focus_ammo;
                  const row = build.weapon.ranged.ammo.find((a) => a.ammo === f.ammo && a.level === f.level);
                  return (
                    <span>
                      <strong>{ammoName(f.ammo, f.level)}</strong>
                      {row ? (
                        <span className="step-detail">
                          {" "}
                          · clip {row.clip}
                          {row.rapid ? " · Rapid Fire" : ""} · recoil {recoilLabel(row.recoil)} · reload {reloadLabel(row.reload)}
                        </span>
                      ) : null}
                    </span>
                  );
                })()}
              </div>
            </div>
          ) : null}
          {build.coating ? (
            <div className="build-line">
              <span className="build-line-label">Coating</span>
              <span>
                <strong>{COATING_LABEL[build.coating] ?? build.coating}</strong>
                {build.weapon.ranged && build.weapon.ranged.coatings.length ? (
                  <span className="step-detail">
                    {" "}
                    (tersedia: {build.weapon.ranged.coatings.map((c) => COATING_LABEL[c] ?? c).join(", ")})
                  </span>
                ) : null}
              </span>
            </div>
          ) : null}
          {build.armor.map((a) => (
            <div key={a.part} className="build-line">
              <span className="build-line-label">{PART_LABEL[a.part] ?? a.part}</span>
              <Link to={`/armors/${a.armor_slug}`} className="link-button with-icon">
                <ArmorIcon part={a.part} size={26} />
                {a.armor_name}
              </Link>
            </div>
          ))}
          <div className="build-line">
            <span className="build-line-label">Charm</span>
            {build.charm ? (
              <Link to={`/charms/${build.charm.slug}`} className="link-button with-icon">
                <ArmorIcon part="charm" size={26} />
                {build.charm.name}
              </Link>
            ) : (
              <span className="step-detail">Bebas</span>
            )}
          </div>
          {build.tools.length > 0 ? (
            <div className="build-line">
              <span className="build-line-label">Tool</span>
              <div className="row-wrap" style={{ gap: "0.4rem" }}>
                {build.tools.map((t) =>
                  t.unlock_chain_id ? (
                    <Link key={t.name} to={`/unlocks?chain=${encodeURIComponent(t.unlock_chain_id)}`} className="chip-button">
                      {t.name}
                    </Link>
                  ) : (
                    <span key={t.name} className="badge">
                      {t.name}
                    </span>
                  )
                )}
              </div>
            </div>
          ) : null}
          {activeBonuses.length > 0 ? (
            <div className="build-line">
              <span className="build-line-label">Set Bonus</span>
              <div className="stack-sm" style={{ gap: "0.2rem" }}>
                {activeBonuses.map((b) => (
                  <span key={`${b.bonus}-${b.skill}`} style={{ fontSize: "var(--text-sm)" }}>
                    <strong>{b.skill}</strong>{" "}
                    <span className="step-detail">
                      ({b.bonus}, {b.pieces}/{b.required} bagian)
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="stack-sm" aria-label={`Dekorasi ${mode === "meta" ? "meta" : "budget"}`}>
          <h4 style={{ margin: 0 }}>Dekorasi {mode === "meta" ? "Meta" : "Budget / Comfy"}</h4>
          {v.decorations.length === 0 ? (
            <p className="step-detail">Tidak ada dekorasi.</p>
          ) : (
            <ul className="deco-list">
              {v.decorations.map((d) => (
                <li key={d.deco_slug}>
                  <span className="deco-slot" aria-label={`Slot Lv ${d.slot}`}>
                    <DecorationIcon slot={d.slot} size={20} />
                    <span className="mono">{d.slot}</span>
                  </span>
                  <Link to={`/decorations?deco=${encodeURIComponent(d.deco_slug)}`} className="link-button">
                    {d.deco_name}
                  </Link>
                  <span className="mono step-detail">x{d.count}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="step-detail" style={{ margin: 0 }}>
            Slot terpakai {v.slots_total.length - v.slots_free.length}/{v.slots_total.length}
            {v.slots_free.length > 0 ? `, sisa slot Lv ${v.slots_free.join(", ")}` : ""}
          </p>
        </section>

        <section className="stack-sm" aria-label="Total skill">
          <h4 style={{ margin: 0 }}>Total Skill</h4>
          <ul className="skill-total-list">
            {v.skills.map((s) => (
              <li key={s.skill_name}>
                <span>{s.skill_name}</span>
                <span className="mono">
                  {s.level}/{s.cap}
                  {s.raw > s.level ? <span className="step-detail"> (+{s.raw - s.level} terbuang)</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {build.focus_ammo && build.weapon.ranged ? (
        <details className="source-details">
          <summary>Tabel ammo lengkap {build.weapon.name}</summary>
          <AmmoTable ranged={build.weapon.ranged} focus={build.focus_ammo} />
        </details>
      ) : null}

      <div className="stack-sm" style={{ gap: "0.4rem" }}>
        <h4 style={{ margin: 0 }}>Kenapa set ini</h4>
        <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
          {build.why.map((w) => (
            <li key={w} style={{ marginBottom: "0.25rem" }}>
              {w}
            </li>
          ))}
        </ul>
        {build.loadout.notes ? <p className="step-detail" style={{ margin: 0 }}>{build.loadout.notes}</p> : null}
      </div>

      <div className="row-wrap">
        {inWishlist ? <span className="in-wishlist-pill">Gear di Wishlist ✓</span> : null}
        <button type="button" className="btn btn-primary" onClick={() => onWishlist(build)} disabled={busy}>
          {busy ? "Menambahkan..." : justSaved ? "Tersimpan ✓" : inWishlist ? "Perbarui Target Build" : "Jadikan Target Build"}
        </button>
        <Link to={`/calculator?build=${encodeURIComponent(build.id)}`} className="btn">
          Hitung Affinity
        </Link>
        <span className="step-detail">Senjata, 5 armor, dan charm masuk Wishlist beserta semua materialnya.</span>
      </div>
    </article>
  );
}

export function BuildsPage() {
  const { showToast, bumpWishlist, hasWishlistTarget } = useLedger();
  const [searchParams, setSearchParams] = useSearchParams();
  const [catalog, setCatalog] = useState<BuildCatalogResponse | null>(null);
  const [list, setList] = useState<BuildListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  useEffect(() => {
    if (!savedId) return;
    const t = window.setTimeout(() => setSavedId(null), 1800);
    return () => window.clearTimeout(t);
  }, [savedId]);
  const [mode, setMode] = useState<DecoMode>("meta");
  const [busyId, setBusyId] = useState<string | null>(null);

  const weapon = searchParams.get("weapon") ?? "";
  const stage = searchParams.get("stage") ?? "";
  const context = searchParams.get("context") ?? "";
  const focusBuild = searchParams.get("build") ?? "";

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "build") next.delete("build");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const loadCatalog = useCallback(async () => {
    setError(null);
    try {
      setCatalog(await api.getBuildCatalog());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat katalog build.");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // A ?build= link (from search) selects its weapon automatically.
  useEffect(() => {
    if (!focusBuild || weapon) return;
    api
      .getBuild(focusBuild)
      .then((b) => {
        const next = new URLSearchParams(searchParams);
        next.set("weapon", b.weapon_type);
        setSearchParams(next, { replace: true });
      })
      .catch(() => setParam("build", ""));
  }, [focusBuild, weapon, searchParams, setSearchParams, setParam]);

  const activeWeapon = useMemo(() => {
    if (!catalog) return "";
    if (weapon && catalog.weapon_types.some((w) => w.key === weapon)) return weapon;
    if (focusBuild) return "";
    return catalog.weapon_types.find((w) => w.build_count > 0)?.key ?? "";
  }, [catalog, weapon, focusBuild]);

  const loadList = useCallback(async () => {
    if (!activeWeapon) return;
    setLoading(true);
    setError(null);
    try {
      setList(await api.getBuilds(activeWeapon, stage || undefined, context || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat build.");
    } finally {
      setLoading(false);
    }
  }, [activeWeapon, stage, context]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!focusBuild || !list) return;
    const el = document.getElementById(`build-${focusBuild}`);
    if (el) el.scrollIntoView({ block: "start" });
  }, [focusBuild, list]);

  const stageLabel = useCallback(
    (k: string) => catalog?.stages.find((s) => s.key === k)?.label ?? k,
    [catalog]
  );
  const contextLabel = useCallback(
    (k: string) => catalog?.contexts.find((s) => s.key === k)?.label ?? k,
    [catalog]
  );

  const handleWishlist = async (b: BuildDetail) => {
    setBusyId(b.id);
    try {
      const res = await api.addBuildToWishlist(b.id);
      setSavedId(b.id);
      bumpWishlist();
      showToast(`${b.title}: ${res.added.length} target masuk Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambah build ke Wishlist.");
    } finally {
      setBusyId(null);
    }
  };

  const weaponInfo = catalog?.weapon_types.find((w) => w.key === activeWeapon);

  return (
    <div className="stack-lg">
      <SectionTabs label="Bagian Build" tabs={BUILD_TABS} />
      <section className="journal-header">
        <div>
          <h1>Build &amp; Progresi</h1>
          <p className="journal-subtitle">
            Pilih senjata, tahap progres, dan musuh target. Semua total skill dan slot dihitung dari data game, bukan
            diketik manual.
          </p>
        </div>
      </section>

      {!catalog && error ? (
        <ErrorState message={error} onRetry={loadCatalog} />
      ) : !catalog ? (
        <LoadingState message="Memuat katalog build..." />
      ) : (
        <>
          <section className="paper-card stack-md" aria-labelledby="weapon-pick-title">
            <h2 id="weapon-pick-title">Pilih Senjata</h2>
            <div className="weapon-picker" role="group" aria-label="Jenis senjata">
              {catalog.weapon_types
                .filter((w) => w.build_count > 0)
                .map((w) => (
                  <button
                    key={w.key}
                    type="button"
                    className={`weapon-pick ${activeWeapon === w.key ? "active" : ""}`}
                    aria-pressed={activeWeapon === w.key}
                    onClick={() => setParam("weapon", w.key)}
                  >
                    <WeaponIcon type={w.key} size={40} round />
                    <span className="weapon-pick-text">
                      <span>{w.label}</span>
                      <span className="mono weapon-pick-meta">{w.build_count} build</span>
                    </span>
                  </button>
                ))}
            </div>
            {catalog.weapon_types.some((w) => w.build_count === 0) ? (
              <p className="step-detail" style={{ margin: 0 }}>
                Belum ada build terkurasi:{" "}
                {catalog.weapon_types
                  .filter((w) => w.build_count === 0)
                  .map((w) => w.label)
                  .join(", ")}
                .
              </p>
            ) : null}
            <div className="filter-grid">
              <div>
                <label className="field-label" htmlFor="build-stage">
                  Tahap Progres
                </label>
                <select id="build-stage" className="field-select" value={stage} onChange={(e) => setParam("stage", e.target.value)}>
                  <option value="">Semua tahap</option>
                  {catalog.stages.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                      {weaponInfo && !weaponInfo.stages_covered.includes(s.key) ? " (belum ada build)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="build-context">
                  Konteks Musuh
                </label>
                <select
                  id="build-context"
                  className="field-select"
                  value={context}
                  onChange={(e) => setParam("context", e.target.value)}
                >
                  <option value="">Semua konteks</option>
                  {catalog.contexts.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="field-label" id="deco-mode-label">
                  Dekorasi
                </span>
                <div className="segmented" role="group" aria-labelledby="deco-mode-label">
                  <button type="button" aria-pressed={mode === "meta"} className={mode === "meta" ? "active" : ""} onClick={() => setMode("meta")}>
                    Meta
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "budget"}
                    className={mode === "budget" ? "active" : ""}
                    onClick={() => setMode("budget")}
                  >
                    Budget / Comfy
                  </button>
                </div>
              </div>
            </div>
            <p className="step-detail" style={{ margin: 0 }}>
              Budget / Comfy: Master Rank tanpa jewel Lv 4; High Rank hanya jewel Rarity 5 dan 6; Low Rank belum memakai dekorasi.
            </p>
          </section>

          {list && list.progression.length > 0 ? (
            <section className="paper-card stack-sm" aria-labelledby="progression-title">
              <h2 id="progression-title">Alur Transisi {weaponInfo?.label}</h2>
              <ol className="progression-path">
                {list.progression.map((p) => (
                  <li key={p.stage}>
                    <span className="step-detail">{p.stage_label}</span>
                    <button type="button" className="link-button" onClick={() => setParam("build", p.build_id)}>
                      {p.weapon.name}
                    </button>
                  </li>
                ))}
              </ol>
              {weaponInfo && weaponInfo.stages_covered.length < catalog.stages.length ? (
                <p className="step-detail" style={{ margin: 0 }}>
                  Tahap yang belum dikurasi untuk senjata ini:{" "}
                  {catalog.stages
                    .filter((st) => !weaponInfo.stages_covered.includes(st.key))
                    .map((st) => st.label)
                    .join(", ")}
                  .
                </p>
              ) : null}
            </section>
          ) : null}

          {loading ? (
            <LoadingState message="Menyusun build..." />
          ) : error ? (
            <ErrorState message={error} onRetry={loadList} />
          ) : !list || list.builds.length === 0 ? (
            <EmptyState
              title="Belum ada build untuk filter ini"
              description="Coba tahap atau konteks lain. Build untuk tahap ini belum dikurasi untuk senjata ini."
              action={
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const next = new URLSearchParams();
                    if (activeWeapon) next.set("weapon", activeWeapon);
                    setSearchParams(next, { replace: true });
                  }}
                >
                  Tampilkan Semua Build
                </button>
              }
            />
          ) : (
            <section className="stack-md" aria-label="Daftar build">
              {list.builds.map((b) => {
                const buildSaved =
                  hasWishlistTarget("weapon", b.weapon.slug) &&
                  b.armor.every((a) => hasWishlistTarget("armor", a.armor_slug));
                return (
                  <BuildCard
                    key={b.id}
                    build={b}
                    mode={mode}
                    stageLabel={stageLabel}
                    contextLabel={contextLabel}
                    focused={b.id === focusBuild}
                    inWishlist={buildSaved}
                    justSaved={savedId === b.id}
                    onWishlist={handleWishlist}
                    busy={busyId === b.id}
                  />
                );
              })}
            </section>
          )}

          <section className="paper-card stack-md" aria-labelledby="matchup-title">
            <h2 id="matchup-title">Swap Dekorasi untuk Monster Khusus</h2>
            <p className="step-detail" style={{ margin: 0 }}>
              Berlaku untuk semua senjata: ganti dekorasi kenyamanan dengan jewel berikut.
            </p>
            <div className="card-grid">
              {catalog.matchups.map((m) => (
                <div key={m.id} className="inset-panel stack-sm" style={{ gap: "0.45rem" }}>
                  <strong>{m.title}</strong>
                  <div className="row-wrap" style={{ gap: "0.4rem" }}>
                    {m.monsters.map((mon) =>
                      mon.slug ? (
                        <Link key={mon.name} to={`/monsters/${mon.slug}`} className="chip-button monster-chip">
                          <MonsterIcon slug={mon.slug} size={26} />
                          {mon.name}
                        </Link>
                      ) : (
                        <span key={mon.name} className="badge">
                          {mon.name}
                        </span>
                      )
                    )}
                  </div>
                  <ul className="deco-list">
                    {m.decorations.map((d) => (
                      <li key={d.deco_slug}>
                        <span className="deco-slot" aria-label={`Slot Lv ${d.slot}`}>
                          <DecorationIcon slot={d.slot} size={20} />
                          <span className="mono">{d.slot}</span>
                        </span>
                        <Link to={`/decorations?deco=${encodeURIComponent(d.deco_slug)}`} className="link-button">
                          {d.deco_name}
                        </Link>
                        <span className="mono step-detail">x{d.count}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="step-detail" style={{ margin: 0 }}>
                    {m.skill} Lv {m.level}. {m.note}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
