import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  api,
  type GlRegionName,
  type GuidingLandsOverviewResponse,
  type GuidingLandsPlanResponse,
  type WeaponAugmentRecipe,
} from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { MONSTER_TABS, SectionTabs } from "../components/SectionTabs";
import { formatLevelRanges, freqLabel } from "../lib/format";
import { MonsterIcon, RegionIcon } from "../components/GameIcon";

const LEVELS = [1, 2, 3, 4, 5, 6, 7];

function LevelStepper({
  region,
  value,
  disabled,
  onChange,
}: {
  region: string;
  value: number;
  disabled: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className="level-stepper" role="group" aria-label={`Level ${region} Region`}>
      <button
        type="button"
        className="btn btn-compact mono"
        aria-label={`Turunkan level ${region}`}
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        -
      </button>
      <span className="level-value mono" aria-live="polite">
        Lv {value}
      </span>
      <button
        type="button"
        className="btn btn-compact mono"
        aria-label={`Naikkan level ${region}`}
        disabled={disabled || value >= 7}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

export function GuidingLandsPage() {
  const { openMaterialDrawer, showToast, bumpWishlist } = useLedger();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<GuidingLandsOverviewResponse | null>(null);
  const [plan, setPlan] = useState<GuidingLandsPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [capDraft, setCapDraft] = useState("27");

  const [matrixRegion, setMatrixRegion] = useState<GlRegionName>("Forest");
  const [matrixLevel, setMatrixLevel] = useState(1);
  const [monsterQuery, setMonsterQuery] = useState("");
  const [augRarity, setAugRarity] = useState(10);

  const load = () => {
    setLoading(true);
    setError(null);
    Promise.all([api.getGuidingLands(), api.getGuidingLandsPlan()])
      .then(([overview, planRes]) => {
        setData(overview);
        setPlan(planRes);
        setCapDraft(String(overview.total_cap));
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  useEffect(() => {
    if (!data) return;
    const param = searchParams.get("region");
    const region = data.regions.find((r) => r.region.toLowerCase() === (param ?? "").toLowerCase());
    if (region) {
      setMatrixRegion(region.region);
      setMatrixLevel(region.current_level);
      window.setTimeout(() => document.getElementById("spawn-matrix")?.scrollIntoView({ block: "start" }), 40);
    } else {
      const first = data.regions[0];
      setMatrixLevel((lvl) => (lvl === 1 && first ? first.current_level : lvl));
    }
  }, [data, searchParams]);

  const refreshPlan = () => {
    api
      .getGuidingLandsPlan()
      .then(setPlan)
      .catch(() => undefined);
  };

  const changeLevel = async (region: GlRegionName, next: number) => {
    if (!data) return;
    setSaving(true);
    try {
      const res = await api.setGuidingLandsLevels({ [region]: next });
      const regions = data.regions.map((r) => ({ ...r, current_level: res.levels[r.region] ?? r.current_level }));
      setData({ ...data, regions, current_total: regions.reduce((a, r) => a + r.current_level, 0) });
      refreshPlan();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan level region.");
    } finally {
      setSaving(false);
    }
  };

  const saveCap = async (value: number) => {
    if (!data) return;
    if (!Number.isInteger(value) || value < 6 || value > 42) {
      showToast("Batas total level harus angka 6 sampai 42.");
      return;
    }
    setSaving(true);
    try {
      await api.setGuidingLandsCap(value);
      setData({ ...data, total_cap: value, total_cap_is_default: value === data.default_total_cap });
      setCapDraft(String(value));
      refreshPlan();
      showToast(`Batas total level Guiding Lands disimpan: ${value}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan batas total.");
    } finally {
      setSaving(false);
    }
  };

  const addArmorRecipeToWishlist = async (rarity: number) => {
    const recipe = data?.augments.armor_recipes.find((r) => r.rarity === rarity);
    if (!recipe) return;
    try {
      for (const m of recipe.materials) {
        await api.addWishlistTarget({
          target_type: "item",
          target_id: m.item_slug,
          title: `Augment Armor R${rarity}: ${m.item_name} x${m.qty}`,
          to_level: m.qty,
        });
      }
      bumpWishlist();
      refreshPlan();
      showToast(`Bahan augment armor Rarity ${rarity} masuk Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambah ke Wishlist.");
    }
  };

  const addWeaponAugmentToWishlist = async (recipe: WeaponAugmentRecipe) => {
    try {
      for (const m of recipe.materials) {
        await api.addWishlistTarget({
          target_type: "item",
          target_id: m.item_slug,
          title: `Augment Senjata R${recipe.rarity} ${recipe.augment} Lv ${recipe.level}: ${m.item_name} x${m.qty}`,
          to_level: m.qty,
        });
      }
      bumpWishlist();
      refreshPlan();
      showToast(`Bahan ${recipe.augment} Lv ${recipe.level} (Rarity ${recipe.rarity}) masuk Wishlist.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menambah ke Wishlist.");
    }
  };

  const augmentGroups = useMemo(() => {
    if (!data) return [];
    const groups: Array<{ augment: string; effect: string; recipes: WeaponAugmentRecipe[] }> = [];
    for (const r of data.augments.weapon_recipes) {
      if (r.rarity !== augRarity) continue;
      let g = groups.find((x) => x.augment === r.augment);
      if (!g) {
        const effect =
          r.augment === "Extra Slots"
            ? "Menambah kapasitas slot augment. Tidak memakai slot dan tidak bisa dibatalkan."
            : data.augments.weapon_level1_costs.find((c) => c.augment === r.augment)?.effect ?? "";
        g = { augment: r.augment, effect, recipes: [] };
        groups.push(g);
      }
      g.recipes.push(r);
    }
    return groups;
  }, [data, augRarity]);

  const matrix = data?.regions.find((r) => r.region === matrixRegion) ?? null;
  const levelEntry = matrix?.spawn_levels.find((l) => l.level === matrixLevel) ?? null;

  const monsterLookup = useMemo(() => {
    const q = monsterQuery.trim().toLowerCase();
    if (!data || q.length < 2) return [];
    const map = new Map<string, { name: string; slug: string; regions: Map<string, { normal: number[]; tempered: number[] }> }>();
    for (const r of data.regions) {
      for (const lvl of r.spawn_levels) {
        for (const m of lvl.monsters) {
          if (!m.name.toLowerCase().includes(q)) continue;
          const entry = map.get(m.name) ?? { name: m.name, slug: m.slug, regions: new Map() };
          const reg = entry.regions.get(r.region) ?? { normal: [], tempered: [] };
          (m.tempered ? reg.tempered : reg.normal).push(lvl.level);
          entry.regions.set(r.region, reg);
          map.set(m.name, entry);
        }
      }
    }
    return Array.from(map.values()).slice(0, 8);
  }, [data, monsterQuery]);

  const overCap = data ? data.current_total > data.total_cap : false;
  const capPct = data ? Math.min(100, Math.round((data.current_total / data.total_cap) * 100)) : 0;

  return (
    <div className="stack-lg">
      <SectionTabs label="Sub-menu Monster" tabs={MONSTER_TABS} />

      <section className="journal-header">
        <div>
          <h1>Guiding Lands Planner</h1>
          <p className="journal-subtitle">
            Atur level 6 region, lihat monster apa yang muncul di tiap level (Normal dan Tempered), dan dapatkan target
            level region langsung dari isi Wishlist.
          </p>
        </div>
        {data ? (
          <span className={`mono ${overCap ? "text-accent" : ""}`} style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            Total Lv {data.current_total}/{data.total_cap}
          </span>
        ) : null}
      </section>

      {loading ? (
        <LoadingState message="Memuat matriks spawn Guiding Lands dari guides.db..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data || data.regions.length === 0 ? (
        <EmptyState
          title="Data Guiding Lands belum ada"
          description="guides.db belum berisi matriks spawn. Jalankan ETL Fase 2 untuk membangun ulang guides.db."
          action={
            <button type="button" className="btn" onClick={load}>
              Muat Ulang
            </button>
          }
        />
      ) : (
        <>
          <section className="paper-card stack-md focal-card" aria-labelledby="planner-title">
            <div className="row-wrap" style={{ justifyContent: "space-between" }}>
              <h2 id="planner-title">Level Region Saat Ini</h2>
              <span className="badge badge-ochre mono">Batas per region: Lv {data.max_region_level}</span>
            </div>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
              Samakan dengan level di game (Hunter&apos;s Notes). Batas per region mengikuti quest MR cap yang sudah kamu
              centang di{" "}
              <Link to="/unlocks?chain=guiding-lands-mr-cap">halaman Unlocks</Link>
              {data.max_region_level_from_progress ? "." : " (belum ada yang dicentang, dianggap Lv 4)."}
            </p>

            <div className="stack-sm" style={{ gap: "0.35rem" }}>
              <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                <span style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>Total level semua region</span>
                <span className="mono" style={{ fontSize: "var(--text-sm)", fontWeight: 700 }}>
                  {data.current_total} / {data.total_cap}
                </span>
              </div>
              <div className="progress-track" aria-hidden="true">
                <div className={`progress-fill ${overCap ? "is-over" : ""}`} style={{ width: `${capPct}%` }} />
              </div>
              {overCap ? (
                <p className="inline-warning" role="note">
                  Total melebihi batas. Di game, menaikkan satu region akan menurunkan region lain sampai total kembali di
                  bawah batas.
                </p>
              ) : null}
            </div>

            <div className="region-grid">
              {data.regions.map((r) => {
                const aboveCap = r.current_level > data.max_region_level;
                const needsUnlock = r.region === "Volcanic" || r.region === "Tundra";
                const targetPlan = plan?.regions.find((p) => p.region === r.region);
                return (
                  <div key={r.region} className="region-card">
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <strong className="with-icon">
                        <RegionIcon region={r.region} size={38} />
                        {r.label}
                      </strong>
                      {needsUnlock ? (
                        <span className={`badge ${r.unlocked_in_progress ? "badge-moss" : ""}`}>
                          {r.unlocked_in_progress ? "Terbuka" : "Belum dicentang"}
                        </span>
                      ) : null}
                    </div>
                    <LevelStepper
                      region={r.region}
                      value={r.current_level}
                      disabled={saving}
                      onChange={(next) => changeLevel(r.region, next)}
                    />
                    <div
                      className="gl-meter-wrap"
                      aria-label={`Level ${r.label} ${r.current_level} dari 7, batas MR Lv ${data.max_region_level}${targetPlan ? `, target Wishlist Lv ${targetPlan.required_level}` : ""}`}
                    >
                      <div className="gl-meter" aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6, 7].map((seg) => {
                          const filled = seg <= r.current_level;
                          const locked = seg > data.max_region_level;
                          const target = Boolean(targetPlan && seg === targetPlan.required_level);
                          return (
                            <span
                              key={seg}
                              className={`gl-seg ${filled ? "is-filled" : ""} ${locked ? "is-locked" : ""} ${target ? "is-target" : ""}`}
                            />
                          );
                        })}
                      </div>
                      <div className="gl-meter-caption mono">
                        <span>Cap Lv {data.max_region_level}</span>
                        {targetPlan ? (
                          <span style={{ color: targetPlan.meets ? "var(--tone-moss)" : "var(--tone-ochre)" }}>
                            Target Lv {targetPlan.required_level}
                            {targetPlan.meets ? " ✓" : ""}
                          </span>
                        ) : (
                          <span>Maks Lv 7</span>
                        )}
                      </div>
                    </div>
                    {aboveCap ? (
                      <p className="step-detail text-accent">Di atas batas progres (Lv {data.max_region_level}).</p>
                    ) : null}
                    {needsUnlock && !r.unlocked_in_progress ? (
                      <p className="step-detail">Dibuka lewat {r.unlock_quest}.</p>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-ghost btn-compact"
                      onClick={() => {
                        setMatrixRegion(r.region);
                        setMatrixLevel(r.current_level);
                        document.getElementById("spawn-matrix")?.scrollIntoView({ block: "start" });
                      }}
                    >
                      Lihat Monster Lv {r.current_level}
                    </button>
                  </div>
                );
              })}
            </div>

            <form
              className="row-wrap cap-form"
              onSubmit={(e) => {
                e.preventDefault();
                saveCap(Number.parseInt(capDraft, 10));
              }}
            >
              <label htmlFor="gl-cap-input" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                Batas total level:
              </label>
              <input
                id="gl-cap-input"
                type="number"
                min={6}
                max={42}
                className="field-input mono"
                style={{ width: "88px" }}
                value={capDraft}
                onChange={(e) => setCapDraft(e.target.value)}
              />
              <button type="submit" className="btn btn-compact" disabled={saving}>
                Simpan
              </button>
              {!data.total_cap_is_default ? (
                <button type="button" className="btn btn-compact btn-ghost" disabled={saving} onClick={() => saveCap(data.default_total_cap)}>
                  Kembalikan ke {data.default_total_cap}
                </button>
              ) : null}
            </form>
            <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>{data.total_cap_note}</p>
          </section>

          <section className="paper-card stack-md" aria-labelledby="plan-title">
            <div className="row-wrap" style={{ justifyContent: "space-between" }}>
              <h2 id="plan-title">Target Level dari Wishlist</h2>
              {plan && plan.regions.length > 0 ? (
                <span className={`badge mono ${plan.fits_cap ? "badge-moss" : "badge-accent"}`}>
                  Minimal {plan.planned_minimum_total}/{plan.total_cap}
                </span>
              ) : null}
            </div>
            {!plan || plan.materials.length === 0 ? (
              <EmptyState
                title="Wishlist belum berisi material Guiding Lands"
                description="Tambahkan equipment yang butuh material Guiding Lands (misalnya Frost Charm V) agar Hunter's Ledger menghitung level region yang perlu kamu capai."
                action={
                  <div className="row-wrap">
                    <Link to="/charms/frost-charm-i" className="btn btn-primary">
                      Buka Contoh: Frost Charm I-V
                    </Link>
                    <Link to="/" className="btn">
                      Lihat Wishlist
                    </Link>
                  </div>
                }
              />
            ) : (
              <>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                  Untuk tiap material yang masih kurang, dipilih region dengan syarat level terendah. Level minimal
                  region yang tidak dipakai dihitung Lv 1.{" "}
                  {plan.fits_cap
                    ? "Rencana ini muat di batas total level kamu."
                    : "Rencana ini melebihi batas total; kerjakan region secara bergantian."}
                </p>
                <div className="table-wrap">
                  <table className="data-table responsive-table">
                    <thead>
                      <tr>
                        <th scope="col">Region</th>
                        <th scope="col">Sekarang</th>
                        <th scope="col">Target</th>
                        <th scope="col">Status</th>
                        <th scope="col">Material</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.regions.map((r) => (
                        <tr key={r.region}>
                          <td data-label="Region">
                            <strong className="with-icon">
                              <RegionIcon region={r.region} size={26} />
                              {r.region}
                            </strong>
                          </td>
                          <td data-label="Sekarang" className="mono">
                            Lv {r.current_level}
                          </td>
                          <td data-label="Target" className="mono" style={{ fontWeight: 700 }}>
                            Lv {r.required_level}+
                          </td>
                          <td data-label="Status">
                            {r.meets ? (
                              <span className="badge badge-moss">Sudah cukup</span>
                            ) : (
                              <span className="badge badge-accent">Naikkan ke Lv {r.required_level}</span>
                            )}
                            {r.above_progress_cap ? (
                              <span className="step-detail" style={{ display: "block" }}>
                                Butuh quest MR cap lebih dulu.
                              </span>
                            ) : null}
                          </td>
                          <td data-label="Material">{r.materials.join(", ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="stack-sm">
                  <h3>Rincian Sumber per Material</h3>
                  {plan.materials.map((m) => (
                    <div key={m.item_id} className="inset-panel stack-sm" style={{ gap: "0.35rem" }}>
                      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                        <button type="button" className="link-button" onClick={() => openMaterialDrawer(m.item_slug, m.item_name)}>
                          {m.item_name}
                        </button>
                        <span className="badge badge-accent mono">Kurang {m.remaining_qty}</span>
                      </div>
                      {m.best ? (
                        <p className="step-detail">
                          <strong>Terbaik:</strong> {m.best.region} Lv {m.best.min_level}+ lewat{" "}
                          {m.best.monster_slug ? <Link to={`/monsters/${m.best.monster_slug}`}>{m.best.label}</Link> : m.best.label}
                          {m.best.percentage !== undefined ? ` (${m.best.percentage}%)` : ""}
                        </p>
                      ) : null}
                      {m.options.length > 1 ? (
                        <details>
                          <summary className="step-detail">Opsi lain ({m.options.length - 1})</summary>
                          <ul style={{ margin: "0.35rem 0 0", paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                            {m.options.slice(1).map((o) => (
                              <li key={`${o.region}-${o.label}`}>
                                {o.region} Lv {o.min_level}+: {o.label}
                                {o.percentage !== undefined ? ` (${o.percentage}%)` : ""}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section id="spawn-matrix" className="paper-card stack-md" aria-labelledby="matrix-title">
            <h2 id="matrix-title">Matriks Spawn Monster</h2>
            <div className="row-wrap" role="group" aria-label="Pilih region">
              {data.regions.map((r) => (
                <button
                  key={r.region}
                  type="button"
                  className={`tab-btn ${matrixRegion === r.region ? "active" : ""}`}
                  aria-pressed={matrixRegion === r.region}
                  onClick={() => setMatrixRegion(r.region)}
                >
                  {r.region}
                </button>
              ))}
            </div>
            <div className="level-tabs" role="group" aria-label="Pilih level region">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`level-tab mono ${matrixLevel === lvl ? "active" : ""}`}
                  aria-pressed={matrixLevel === lvl}
                  onClick={() => setMatrixLevel(lvl)}
                >
                  Lv {lvl}
                </button>
              ))}
            </div>

            {matrix && levelEntry ? (
              <div className="two-col-grid">
                <div className="stack-sm">
                  <h3>
                    {matrix.label} Lv {matrixLevel}
                  </h3>
                  {levelEntry.monsters.length === 0 ? (
                    <p className="step-detail">Tidak ada data monster untuk level ini.</p>
                  ) : (
                    <ul className="spawn-list">
                      {levelEntry.monsters.map((m) => (
                        <li key={`${m.name}-${m.tempered}`} className="spawn-row">
                          <Link to={`/monsters/${m.slug}`} className="with-icon">
                            <MonsterIcon slug={m.slug} size={30} />
                            {m.name}
                          </Link>
                          <span className="row-wrap" style={{ gap: "0.35rem" }}>
                            {m.tempered ? <span className="badge badge-ochre">Tempered</span> : <span className="badge">Normal</span>}
                            <span className="badge">{freqLabel(m.freq)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="step-detail">Frekuensi mengikuti jumlah bintang di Hunter&apos;s Notes (Sering / Sedang / Jarang).</p>
                </div>
                <div className="stack-sm">
                  <h3>Hanya Muncul di {matrix.region}</h3>
                  <p className="step-detail">
                    Monster yang tidak muncul di region lain; paling efektif untuk menaikkan level region ini.
                  </p>
                  <div className="row-wrap" style={{ gap: "0.4rem" }}>
                    {matrix.exclusive_monsters.length === 0 ? (
                      <span className="step-detail">Tidak ada monster eksklusif.</span>
                    ) : (
                      matrix.exclusive_monsters.map((m) => (
                        <Link key={m.slug} to={`/monsters/${m.slug}`} className="chip-button monster-chip">
                          <MonsterIcon slug={m.slug} size={28} />
                          {m.name}
                        </Link>
                      ))
                    )}
                  </div>
                  <p className="step-detail">{matrix.unlock_note}</p>
                </div>
              </div>
            ) : null}

            <div className="stack-sm">
              <label className="field-label" htmlFor="gl-monster-lookup">
                Cari monster di semua region
              </label>
              <input
                id="gl-monster-lookup"
                type="search"
                className="field-input"
                placeholder="Ketik minimal 2 huruf, misal: rajang, legiana, teostra"
                value={monsterQuery}
                onChange={(e) => setMonsterQuery(e.target.value)}
              />
              {monsterQuery.trim().length >= 2 ? (
                monsterLookup.length === 0 ? (
                  <p className="step-detail">Monster tersebut tidak muncul di Guiding Lands (diburu lewat quest khusus).</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table responsive-table">
                      <thead>
                        <tr>
                          <th scope="col">Monster</th>
                          <th scope="col">Region</th>
                          <th scope="col">Normal</th>
                          <th scope="col">Tempered</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monsterLookup.flatMap((m) =>
                          Array.from(m.regions.entries()).map(([region, lv]) => (
                            <tr key={`${m.name}-${region}`}>
                              <td data-label="Monster">
                                <Link to={`/monsters/${m.slug}`} className="with-icon">
                                  <MonsterIcon slug={m.slug} size={26} />
                                  {m.name}
                                </Link>
                              </td>
                              <td data-label="Region">{region}</td>
                              <td data-label="Normal" className="mono">
                                {lv.normal.length ? `Lv ${formatLevelRanges(lv.normal)}` : "-"}
                              </td>
                              <td data-label="Tempered" className="mono">
                                {lv.tempered.length ? `Lv ${formatLevelRanges(lv.tempered)}` : "-"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}
            </div>
          </section>

          <section className="two-col-grid">
            <div className="paper-card stack-sm">
              <h2>Cara Menaikkan Level Region</h2>
              <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                {data.leveling_tips.map((t) => (
                  <li key={t} style={{ marginBottom: "0.35rem" }}>
                    {t}
                  </li>
                ))}
              </ul>
              <h3 style={{ marginTop: "0.5rem" }}>Batas Level per Quest</h3>
              <ul className="cap-list">
                {data.level_caps.map((c) => (
                  <li key={c.max_level} className="row-wrap" style={{ justifyContent: "space-between" }}>
                    <span>
                      <strong className="mono">Lv {c.max_level}</strong> {c.quest_name}
                      <span className="step-detail" style={{ display: "block" }}>
                        {c.note}
                      </span>
                    </span>
                    <span className={`badge ${c.done ? "badge-moss" : ""}`}>{c.done ? "Selesai" : "Belum"}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="paper-card stack-sm">
              <h2>Referensi Augment Master Rank</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Rarity Senjata</th>
                      <th scope="col">Slot Augment Awal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.augments.weapon_slots.map((s) => (
                      <tr key={s.rarity}>
                        <td className="mono">Rarity {s.rarity}</td>
                        <td className="mono">{s.default_slots} slot</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Material Augment Senjata</h3>
              <div className="row-wrap" role="group" aria-label="Pilih rarity senjata">
                {data.augments.weapon_slots.map((sl) => (
                  <button
                    key={sl.rarity}
                    type="button"
                    className={`tab-btn ${augRarity === sl.rarity ? "active" : ""}`}
                    aria-pressed={augRarity === sl.rarity}
                    onClick={() => setAugRarity(sl.rarity)}
                  >
                    Rarity {sl.rarity}
                  </button>
                ))}
              </div>
              {augmentGroups.length === 0 ? (
                <p className="step-detail">Belum ada data material augment untuk rarity ini.</p>
              ) : (
                <div className="stack-sm">
                  {augmentGroups.map((g) => (
                    <div key={g.augment} className="inset-panel stack-sm" style={{ gap: "0.5rem" }}>
                      <div>
                        <strong>{g.augment}</strong>
                        <span className="step-detail" style={{ display: "block" }}>
                          {g.effect}
                        </span>
                      </div>
                      <ul className="augment-levels">
                        {g.recipes.map((r) => (
                          <li key={r.level} className="augment-level">
                            <div className="augment-level-head">
                              <strong className="mono">Lv {r.level}</strong>
                              <span className="mono step-detail">
                                {r.slots_added !== null
                                  ? `+${r.slots_added} slot augment`
                                  : `Biaya ${r.slot_cost} slot`}
                                {r.research_points !== null ? ` · ${r.research_points.toLocaleString("id-ID")} RP` : ""}
                              </span>
                            </div>
                            <div className="row-wrap" style={{ gap: "0.4rem" }}>
                              {r.materials.map((m) => (
                                <button
                                  key={m.item_id}
                                  type="button"
                                  className="chip-button"
                                  onClick={() => openMaterialDrawer(m.item_slug, m.item_name)}
                                >
                                  {m.item_name} <span className="mono">x{m.qty}</span>
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              className="btn btn-compact"
                              onClick={() => addWeaponAugmentToWishlist(r)}
                              aria-label={`Masukkan bahan ${g.augment} Lv ${r.level} Rarity ${r.rarity} ke Wishlist`}
                            >
                              + Wishlist
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                {data.augments.weapon_notes.map((n) => (
                  <li key={n} style={{ marginBottom: "0.3rem" }}>
                    {n}
                  </li>
                ))}
              </ul>
              {data.augments.weapon_conflicts.length > 0 && (
                <details className="source-details">
                  <summary>Selisih antar sumber ({data.augments.weapon_conflicts.length})</summary>
                  <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                    {data.augments.weapon_conflicts.map((c) => (
                      <li key={c} style={{ marginBottom: "0.3rem" }}>
                        {c}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              <h3>Augment Armor (Menaikkan Batas Upgrade)</h3>
              <div className="stack-sm">
                {data.augments.armor_recipes.map((r) => (
                  <div key={r.rarity} className="inset-panel stack-sm" style={{ gap: "0.4rem" }}>
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <strong className="mono">Armor Rarity {r.rarity}</strong>
                      <span className="mono" style={{ fontSize: "var(--text-sm)" }}>
                        {r.zenny.toLocaleString("id-ID")}z
                      </span>
                    </div>
                    <div className="row-wrap" style={{ gap: "0.4rem" }}>
                      {r.materials.map((m) => (
                        <button
                          key={m.item_id}
                          type="button"
                          className="chip-button"
                          onClick={() => openMaterialDrawer(m.item_slug, m.item_name)}
                        >
                          {m.item_name} <span className="mono">x{m.qty}</span>
                        </button>
                      ))}
                    </div>
                    <button type="button" className="btn btn-compact" onClick={() => addArmorRecipeToWishlist(r.rarity)}>
                      + Masukkan Bahan ke Wishlist
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
