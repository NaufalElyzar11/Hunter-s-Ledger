import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  api,
  type CanteenIngredient,
  type CanteenOverviewResponse,
  type PlatterPlanResponse,
} from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { SectionTabs, UNLOCK_TABS } from "../components/SectionTabs";
import { FoodIcon, UiIcon } from "../components/GameIcon";
import { questRankLabel } from "../lib/format";

const TYPE_TABS = ["Semua", "Meat", "Fish", "Veggie", "Drink"] as const;
type TypeTab = (typeof TYPE_TABS)[number];
type StatusFilter = "all" | "locked" | "unlocked";

function UnlockSource({ ing }: { ing: CanteenIngredient }) {
  const { openMaterialDrawer } = useLedger();
  const u = ing.unlock;
  if (u.kind === "quest" && u.quest) {
    return (
      <span>
        Quest <strong>{u.quest.name}</strong> <span className="mono">({questRankLabel(u.quest.rank, u.quest.stars)})</span>
      </span>
    );
  }
  if (u.kind === "delivery") {
    return (
      <span>
        Delivery <strong>{u.label}</strong>
      </span>
    );
  }
  if (u.kind === "bounty") {
    return (
      <span>
        Critical Bounty <strong>{u.label}</strong>
      </span>
    );
  }
  if (u.kind === "gathering") {
    // Node labels carry the map condition in brackets, e.g. "Butterbur Patch (Flourishing)".
    const nodeMatch = u.node.match(/^(.*?)\s*\((Upsurge|Flourishing)\)$/);
    const nodeName = nodeMatch ? nodeMatch[1] : u.node;
    const condition = nodeMatch ? nodeMatch[2] : null;
    return (
      <span>
        Kumpulkan item akun{" "}
        {u.account_item ? (
          <button
            type="button"
            className="link-button"
            onClick={() => openMaterialDrawer(u.account_item!.slug, u.account_item!.name)}
          >
            {u.account_item.name}
          </button>
        ) : (
          <strong>{u.label}</strong>
        )}{" "}
        di {u.locale}, titik {nodeName}
        {condition ? ` (hanya saat kondisi ${condition})` : ""}
      </span>
    );
  }
  return <span>{u.label}</span>;
}

export function CanteenPage() {
  const { showToast } = useLedger();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<CanteenOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [plan, setPlan] = useState<PlatterPlanResponse | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const [groupFilter, setGroupFilter] = useState("all");
  const [typeTab, setTypeTab] = useState<TypeTab>("Semua");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .getCanteen()
      .then((res) => setData(res))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  // Deep links from Ctrl+K search: ?skill=Felyne Safeguard or ?ingredient=tequila-de-locos
  useEffect(() => {
    if (!data) return;
    const skill = searchParams.get("skill");
    if (skill && data.groups.some((g) => g.skills.some((s) => s.name === skill))) {
      setSelectedSkills([skill]);
    }
    const ingredient = searchParams.get("ingredient");
    const target = ingredient ? data.ingredients.find((i) => i.id === ingredient) : undefined;
    if (target) {
      setGroupFilter(target.group_key);
      setTypeTab("Semua");
      setStatusFilter("all");
      setQuery("");
      setHighlightId(target.id);
      window.setTimeout(() => document.getElementById(`ing-${target.id}`)?.scrollIntoView({ block: "center" }), 40);
    }
  }, [data, searchParams]);

  const unlockedKey = useMemo(
    () => (data ? data.ingredients.filter((i) => i.unlocked).map((i) => i.id).join(",") : ""),
    [data]
  );

  useEffect(() => {
    if (selectedSkills.length === 0) {
      setPlan(null);
      setPlanError(null);
      return;
    }
    let cancelled = false;
    api
      .planPlatter(selectedSkills)
      .then((res) => {
        if (!cancelled) {
          setPlan(res);
          setPlanError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setPlanError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSkills, unlockedKey]);

  const skillTier = (name: string): number => {
    for (const g of data?.groups ?? []) {
      const s = g.skills.find((x) => x.name === name);
      if (s) return s.tier;
    }
    return 0;
  };
  const slotsUsed = selectedSkills.reduce((acc, s) => acc + skillTier(s), 0);

  const toggleSkill = (name: string, groupKey: string) => {
    setSelectedSkills((prev) => {
      if (prev.includes(name)) return prev.filter((s) => s !== name);
      const group = data?.groups.find((g) => g.key === groupKey);
      // One skill per group: picking another tier of the same group replaces it.
      const withoutGroup = prev.filter((s) => !group?.skills.some((gs) => gs.name === s));
      return [...withoutGroup, name];
    });
  };

  const applyUnlocked = async (ids: string[], unlocked: boolean, message: string) => {
    if (!data || ids.length === 0) return;
    setSaving(true);
    try {
      await api.setCanteenIngredients(ids, unlocked);
      const idSet = new Set(ids);
      const ingredients = data.ingredients.map((i) => (idSet.has(i.id) ? { ...i, unlocked } : i));
      setData({
        ...data,
        ingredients,
        summary: { total: ingredients.length, unlocked: ingredients.filter((i) => i.unlocked).length },
        groups: data.groups.map((g) => ({
          ...g,
          unlocked_count: ingredients.filter((i) => i.group_key === g.key && i.unlocked).length,
        })),
      });
      showToast(message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan status bahan.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.ingredients.filter((i) => {
      if (groupFilter !== "all" && i.group_key !== groupFilter) return false;
      if (typeTab !== "Semua" && i.food_type !== typeTab) return false;
      if (statusFilter === "locked" && i.unlocked) return false;
      if (statusFilter === "unlocked" && !i.unlocked) return false;
      if (q && !i.name.toLowerCase().includes(q) && !i.unlock.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, groupFilter, typeTab, statusFilter, query]);

  const storyIds = useMemo(
    () =>
      (data?.ingredients ?? [])
        .filter((i) => !i.unlocked && i.unlock.kind === "quest" && i.unlock.quest?.category === "assigned")
        .map((i) => i.id),
    [data]
  );

  return (
    <div className="stack-lg">
      <SectionTabs label="Sub-menu Unlocks" tabs={UNLOCK_TABS} />

      <section className="journal-header">
        <div>
          <h1>Canteen &amp; Felyne Skill</h1>
          <p className="journal-subtitle">
            Pilih skill Felyne yang dibutuhkan, lalu lihat 6 bahan yang tepat dari bahan yang sudah kamu buka. Bahan yang
            belum terbuka langsung menampilkan cara membukanya.
          </p>
        </div>
        {data ? (
          <span className="mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            {data.summary.unlocked}/{data.summary.total} bahan terbuka
          </span>
        ) : null}
      </section>

      {loading ? (
        <LoadingState message="Memuat daftar bahan canteen dari guides.db..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data || data.ingredients.length === 0 ? (
        <EmptyState
          title="Data canteen belum ada"
          description="guides.db belum berisi bahan canteen. Jalankan ETL Fase 2 untuk membangun ulang guides.db."
          action={
            <button type="button" className="btn" onClick={load}>
              Muat Ulang
            </button>
          }
        />
      ) : (
        <>
          <section className="paper-card stack-md focal-card" aria-labelledby="platter-title">
            <div className="row-wrap" style={{ justifyContent: "space-between" }}>
              <h2 id="platter-title">Racik Meal: Pencari Skill Felyne</h2>
              <span className={`badge mono ${slotsUsed > data.meal_slots ? "badge-accent" : "badge-ochre"}`}>
                {slotsUsed}/{data.meal_slots} slot bahan
              </span>
            </div>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
              Satu skill per kelompok. Angka x2/x4/x6 adalah jumlah bahan dari kelompok yang sama yang dibutuhkan.
            </p>

            <div className="skill-picker">
              {data.groups.map((g) => (
                <div key={g.key} className="skill-group">
                  <div className="skill-group-head">
                    <strong>{g.label}</strong>
                    <span className="mono">
                      {g.unlocked_count}/{g.ingredient_total}
                      {g.drink_only ? " · Drink" : ""}
                    </span>
                  </div>
                  <div className="row-wrap" style={{ gap: "0.4rem" }}>
                    {g.skills.map((s) => {
                      const active = selectedSkills.includes(s.name);
                      return (
                        <button
                          key={s.name}
                          type="button"
                          className={`skill-chip ${active ? "active" : ""}`}
                          aria-pressed={active}
                          title={s.effect}
                          onClick={() => toggleSkill(s.name, g.key)}
                        >
                          {s.name} <span className="mono">x{s.tier}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {selectedSkills.length === 0 ? (
              <div className="inset-panel">
                <p style={{ fontSize: "var(--text-sm)" }}>
                  Belum ada skill dipilih. Contoh populer untuk hunt berat: <strong>Felyne Moxie</strong> (Resilience x6)
                  atau <strong>Felyne Safeguard</strong> (Preparation x6, semuanya Drink).
                </p>
              </div>
            ) : planError ? (
              <ErrorState message={planError} onRetry={() => setSelectedSkills([...selectedSkills])} />
            ) : plan ? (
              <div className="stack-md">
                <div
                  className={`plan-status ${plan.ready ? "is-ready" : "is-blocked"}`}
                  role="status"
                  aria-live="polite"
                >
                  {plan.ready
                    ? "Siap dimasak: semua bahan untuk skill pilihan sudah terbuka."
                    : !plan.fits
                      ? `Tidak muat: butuh ${plan.total_required} bahan, maksimal ${plan.meal_slots}.`
                      : `Belum siap: ${plan.picks.reduce((a, p) => a + p.missing_count, 0)} bahan lagi perlu dibuka.`}
                </div>

                {plan.fits ? (
                  <ol className="meal-slots" aria-label="Susunan 6 slot meal">
                    {plan.picks.flatMap((p) => [
                      ...p.ingredients.map((i) => (
                        <li key={`${p.skill.name}-${i.id}`} className="meal-slot filled">
                          <div className="meal-slot-top">
                            <FoodIcon type={i.food_type} size={22} />
                            <span className="meal-slot-name">{i.name}</span>
                          </div>
                          <span className="meal-slot-meta">
                            {i.food_type} · {p.skill.group_key}
                          </span>
                        </li>
                      )),
                      ...Array.from({ length: p.missing_count }, (_, idx) => (
                        <li key={`${p.skill.name}-missing-${idx}`} className="meal-slot missing">
                          <span className="meal-slot-name">Belum terbuka</span>
                          <span className="meal-slot-meta">{p.skill.group_key}</span>
                        </li>
                      )),
                    ])}
                    {Array.from({ length: plan.free_slots }, (_, idx) => (
                      <li key={`free-${idx}`} className="meal-slot free">
                        <span className="meal-slot-name">Slot bebas</span>
                        <span className="meal-slot-meta">Isi bahan apa saja</span>
                      </li>
                    ))}
                  </ol>
                ) : null}

                {plan.warnings.length > 0 ? (
                  <ul className="inline-warning" style={{ paddingLeft: "1.6rem" }}>
                    {plan.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                ) : null}

                <div className="stack-sm">
                  {plan.picks.map((p) => (
                    <div key={p.skill.name} className="inset-panel stack-sm" style={{ gap: "0.35rem" }}>
                      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                        <strong>
                          {p.skill.name} <span className="mono">x{p.skill.tier}</span>
                        </strong>
                        <span className={`badge ${p.ready ? "badge-moss" : "badge-accent"}`}>
                          {p.ready ? "Bahan lengkap" : `Kurang ${p.missing_count}`}
                        </span>
                      </div>
                      <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>{p.skill.effect}</p>
                      {p.unlock_next.length > 0 ? (
                        <div className="stack-sm" style={{ gap: "0.3rem" }}>
                          <span style={{ fontSize: "var(--text-xs)", fontWeight: 700 }}>Buka dulu salah satu:</span>
                          <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                            {p.unlock_next.map((u) => (
                              <li key={u.id}>
                                <strong>{u.name}</strong> ({u.food_type}):{" "}
                                <UnlockSource ing={{ ...data.ingredients.find((i) => i.id === u.id)!, unlock: u.unlock }} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="row-wrap" style={{ fontSize: "var(--text-sm)", gap: "0.65rem" }}>
                  <span>Bonus stat dari bahan di atas:</span>
                  {plan.stat_bonus.attack ? (
                    <span className="badge meal-stat-row">
                      <UiIcon name="attack" size={16} />
                      Attack Up ({plan.stat_bonus.attack})
                    </span>
                  ) : null}
                  {plan.stat_bonus.defense ? (
                    <span className="badge meal-stat-row">
                      <UiIcon name="defense" size={16} />
                      Defense Up ({plan.stat_bonus.defense})
                    </span>
                  ) : null}
                  {plan.stat_bonus.elemental_res ? (
                    <span className="badge meal-stat-row">
                      <UiIcon name="armor_skill" size={16} />
                      Elemental Res Up ({plan.stat_bonus.elemental_res})
                    </span>
                  ) : null}
                  {!plan.stat_bonus.attack && !plan.stat_bonus.defense && !plan.stat_bonus.elemental_res ? (
                    <strong>tidak ada (Drink tidak memberi bonus stat)</strong>
                  ) : null}
                </div>
              </div>
            ) : (
              <LoadingState message="Menghitung susunan bahan..." />
            )}
          </section>

          <details className="paper-card rules-card">
            <summary>Aturan meal canteen (dari data terverifikasi)</summary>
            <ul>
              {data.meal_rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </details>

          <section className="stack-md" aria-labelledby="ingredients-title">
            <div className="row-wrap" style={{ justifyContent: "space-between" }}>
              <h2 id="ingredients-title">Tracker Bahan Canteen</h2>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-compact"
                  disabled={saving || storyIds.length === 0}
                  onClick={() =>
                    applyUnlocked(storyIds, true, `${storyIds.length} bahan dari quest cerita (Assigned) ditandai terbuka.`)
                  }
                >
                  Centang Bahan Quest Cerita ({storyIds.length})
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  disabled={saving || filtered.every((i) => i.unlocked)}
                  onClick={() =>
                    applyUnlocked(
                      filtered.filter((i) => !i.unlocked).map((i) => i.id),
                      true,
                      `${filtered.filter((i) => !i.unlocked).length} bahan yang tampil ditandai terbuka.`
                    )
                  }
                >
                  Centang Semua yang Tampil
                </button>
              </div>
            </div>

            <div className="paper-card stack-sm">
              <div className="filter-grid">
                <div>
                  <label className="field-label" htmlFor="ing-search">
                    Cari bahan
                  </label>
                  <input
                    id="ing-search"
                    type="search"
                    className="field-input"
                    placeholder="Nama bahan atau sumber..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="ing-group">
                    Kelompok skill
                  </label>
                  <select id="ing-group" className="field-select" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
                    <option value="all">Semua kelompok</option>
                    {data.groups.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.label} ({g.unlocked_count}/{g.ingredient_total})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="ing-status">
                    Status
                  </label>
                  <select
                    id="ing-status"
                    className="field-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  >
                    <option value="all">Semua status</option>
                    <option value="locked">Belum terbuka</option>
                    <option value="unlocked">Sudah terbuka</option>
                  </select>
                </div>
              </div>
              <div className="row-wrap" role="group" aria-label="Filter tipe bahan">
                {TYPE_TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`tab-btn ${typeTab === t ? "active" : ""}`}
                    aria-pressed={typeTab === t}
                    onClick={() => setTypeTab(t)}
                  >
                    {t === "Semua" ? (
                      t
                    ) : (
                      <span className="with-icon" style={{ gap: "0.3rem" }}>
                        <FoodIcon type={t} size={18} />
                        {t}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                title="Tidak ada bahan di filter ini"
                description="Ubah kata kunci, kelompok, tipe, atau status untuk melihat bahan lain."
                action={
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setQuery("");
                      setGroupFilter("all");
                      setTypeTab("Semua");
                      setStatusFilter("all");
                    }}
                  >
                    Reset Filter
                  </button>
                }
              />
            ) : (
              <ul className="ingredient-list">
                {filtered.map((ing) => (
                  <li
                    key={ing.id}
                    id={`ing-${ing.id}`}
                    className={`ingredient-row ${ing.unlocked ? "is-complete" : ""} ${highlightId === ing.id ? "is-focused" : ""}`}
                  >
                    <input
                      id={`ing-check-${ing.id}`}
                      type="checkbox"
                      checked={ing.unlocked}
                      disabled={saving}
                      onChange={() =>
                        applyUnlocked(
                          [ing.id],
                          !ing.unlocked,
                          ing.unlocked ? `${ing.name} ditandai belum terbuka.` : `${ing.name} ditandai terbuka.`
                        )
                      }
                    />
                    <div className="ingredient-body">
                      <div className="row-wrap" style={{ gap: "0.4rem" }}>
                        <label htmlFor={`ing-check-${ing.id}`} className="step-title">
                          {ing.name}
                        </label>
                        <span className="badge with-icon" style={{ gap: "0.25rem" }}>
                          <FoodIcon type={ing.food_type} size={15} />
                          {ing.food_type}
                        </span>
                        <span className="badge badge-ochre">{ing.group_key}</span>
                        <span className={`badge ${ing.unlocked ? "badge-moss" : ""}`}>
                          {ing.unlocked ? "Terbuka" : "Belum"}
                        </span>
                      </div>
                      <p className="step-detail">
                        <UnlockSource ing={ing} />
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
