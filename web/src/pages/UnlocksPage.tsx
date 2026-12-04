import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type UnlockChain, type UnlockOverviewResponse, type UnlockStep } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { SectionTabs, UNLOCK_TABS } from "../components/SectionTabs";
import { questCategoryLabel, questRankLabel } from "../lib/format";

type CategoryFilter = "all" | "progression" | "specialized_tool" | "facility";

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "progression", label: "Guiding Lands & MR Cap" },
  { id: "specialized_tool", label: "Mantle & Booster" },
  { id: "facility", label: "Fasilitas & Palico" },
];

const STATUS_TEXT: Record<UnlockStep["status"], string> = {
  done: "Selesai",
  next: "Berikutnya",
  locked: "Terkunci",
};

function summarize(chains: UnlockChain[]): UnlockOverviewResponse["summary"] {
  return {
    chains: chains.length,
    chains_completed: chains.filter((c) => c.completed_count === c.total_steps).length,
    steps_total: chains.reduce((a, c) => a + c.total_steps, 0),
    steps_completed: chains.reduce((a, c) => a + c.completed_count, 0),
  };
}

function StepMeta({ step }: { step: UnlockStep }) {
  if (step.quest) {
    return (
      <p className="step-meta">
        <span className="mono">{questRankLabel(step.quest.rank, step.quest.stars)}</span>
        {" · "}
        {questCategoryLabel(step.quest.category)}
        {step.quest.location ? ` · ${step.quest.location}` : ""}
      </p>
    );
  }
  const kindLabel =
    step.kind === "delivery" ? "Delivery / NPC" : step.kind === "requirement" ? "Syarat atau langkah lapangan" : step.kind;
  return <p className="step-meta">{kindLabel}</p>;
}

function StepRow({
  step,
  busy,
  onToggle,
}: {
  step: UnlockStep;
  busy: boolean;
  onToggle: (step: UnlockStep) => void;
}) {
  const { openMaterialDrawer } = useLedger();
  const checkboxId = `step-${step.step_id}`;

  return (
    <li className={`step-row status-${step.status}`}>
      <div className="step-check">
        <input
          id={checkboxId}
          type="checkbox"
          checked={step.completed}
          disabled={busy}
          onChange={() => onToggle(step)}
          aria-describedby={`${checkboxId}-status`}
        />
      </div>
      <span className="step-number mono" aria-hidden="true">
        {step.order}
      </span>
      <div className="step-body">
        <div className="row-wrap" style={{ gap: "0.4rem" }}>
          <label htmlFor={checkboxId} className="step-title">
            {step.title}
          </label>
          <span
            id={`${checkboxId}-status`}
            className={`badge ${step.status === "done" ? "badge-moss" : step.status === "next" ? "badge-accent" : ""}`}
          >
            {STATUS_TEXT[step.status]}
          </span>
        </div>
        <StepMeta step={step} />
        {step.quest && step.quest.objective_monsters.length > 0 ? (
          <p className="step-detail">
            Target:{" "}
            {step.quest.objective_monsters.map((m, idx) => (
              <span key={m.slug}>
                {idx > 0 ? ", " : ""}
                <Link to={`/monsters/${m.slug}`}>{m.name}</Link>
              </span>
            ))}
          </p>
        ) : null}
        {step.detail ? <p className="step-detail">{step.detail}</p> : null}
        {step.items.length > 0 ? (
          <div className="row-wrap" style={{ gap: "0.4rem" }}>
            {step.items.map((it) => (
              <button
                key={it.item_id}
                type="button"
                className="chip-button"
                onClick={() => openMaterialDrawer(it.item_slug, it.item_name)}
              >
                {it.item_name} <span className="mono">x{it.qty}</span>
              </button>
            ))}
          </div>
        ) : null}
        {step.milestone ? (
          <p className="step-milestone">
            <strong>Hasil:</strong> {step.milestone}
          </p>
        ) : null}
      </div>
    </li>
  );
}

function ChainCard({
  chain,
  focused,
  busyStep,
  onToggle,
}: {
  chain: UnlockChain;
  focused: boolean;
  busyStep: string | null;
  onToggle: (step: UnlockStep) => void;
}) {
  const pct = chain.total_steps > 0 ? Math.round((chain.completed_count / chain.total_steps) * 100) : 0;
  const complete = chain.completed_count === chain.total_steps;

  return (
    <article id={`chain-${chain.id}`} className={`paper-card stack-sm chain-card ${focused ? "is-focused" : ""}`}>
      <header className="stack-sm" style={{ gap: "0.35rem" }}>
        <div className="row-wrap" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <h3 style={{ minWidth: 0 }}>{chain.title}</h3>
          <span className={`badge mono ${complete ? "badge-moss" : ""}`}>
            {complete ? "Lengkap" : `${chain.completed_count}/${chain.total_steps} langkah`}
          </span>
        </div>
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        {chain.summary ? <p className="step-detail">{chain.summary}</p> : null}
        {chain.tool ? (
          <p className="step-detail">
            <span className="mono" style={{ fontSize: "var(--text-xs)" }}>
              {chain.tool.tool_type === "booster" ? "Booster" : "Mantle"}
            </span>{" "}
            {chain.tool.description}
          </p>
        ) : null}
        {chain.availability_note ? (
          <p className="inline-warning" role="note">
            {chain.availability_note}
          </p>
        ) : null}
      </header>
      <ol className="step-list">
        {chain.steps.map((step) => (
          <StepRow key={step.step_id} step={step} busy={busyStep !== null} onToggle={onToggle} />
        ))}
      </ol>
    </article>
  );
}

export function UnlocksPage() {
  const { showToast } = useLedger();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<UnlockOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [busyStep, setBusyStep] = useState<string | null>(null);
  // Chains edited in this visit stay visible even after they become complete, so a card never vanishes mid-click.
  const [touchedChains, setTouchedChains] = useState<Set<string>>(() => new Set());

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .getUnlocks()
      .then((res) => setData(res))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const focusChainId = useMemo(() => {
    if (!data) return null;
    const chainParam = searchParams.get("chain");
    if (chainParam && data.chains.some((c) => c.id === chainParam)) return chainParam;
    const toolParam = searchParams.get("tool");
    if (toolParam) return data.chains.find((c) => c.tool?.slug === toolParam)?.id ?? null;
    return null;
  }, [data, searchParams]);

  useEffect(() => {
    if (!focusChainId) return;
    setCategory("all");
    setOnlyOpen(false);
    window.setTimeout(() => {
      document.getElementById(`chain-${focusChainId}`)?.scrollIntoView({ block: "start" });
    }, 30);
  }, [focusChainId]);

  const handleToggle = async (step: UnlockStep) => {
    if (!data) return;
    setBusyStep(step.step_id);
    try {
      const res = await api.setUnlockStep(step.step_id, !step.completed);
      const chains = data.chains.map((c) => (c.id === res.chain.id ? res.chain : c));
      setTouchedChains((prev) => new Set(prev).add(res.chain.id));
      setData({ ...data, chains, summary: summarize(chains) });
      const extra = res.changed_step_ids.length - 1;
      if (!step.completed) {
        showToast(
          extra > 0
            ? `"${step.title}" selesai. ${extra} langkah prasyarat sebelumnya ikut ditandai.`
            : `"${step.title}" ditandai selesai.`
        );
      } else {
        showToast(
          extra > 0
            ? `"${step.title}" dibuka lagi. ${extra} langkah setelahnya ikut dibatalkan.`
            : `"${step.title}" ditandai belum selesai.`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan progres unlock.");
    } finally {
      setBusyStep(null);
    }
  };

  const jumpToChain = (chainId: string) => {
    setCategory("all");
    window.setTimeout(() => {
      const el = document.getElementById(`chain-${chainId}`);
      el?.scrollIntoView({ block: "start" });
      el?.querySelector<HTMLInputElement>("input[type=checkbox]:not(:checked)")?.focus({ preventScroll: true });
    }, 30);
  };

  const nextSteps = useMemo(() => {
    if (!data) return [];
    const list: Array<{ chain: UnlockChain; step: UnlockStep }> = [];
    for (const chain of data.chains) {
      for (const step of chain.steps) {
        if (step.status === "next") list.push({ chain, step });
      }
    }
    return list;
  }, [data]);

  const visibleChains = useMemo(() => {
    if (!data) return [];
    return data.chains.filter((c) => {
      if (category !== "all" && c.category !== category) return false;
      if (onlyOpen && c.completed_count === c.total_steps && c.id !== focusChainId && !touchedChains.has(c.id)) return false;
      return true;
    });
  }, [data, category, onlyOpen, focusChainId, touchedChains]);

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">FITUR 4 / NAVIGATOR SYARAT UNLOCK</p>
          <h1>Pohon Prasyarat Unlock</h1>
          <p className="journal-subtitle">
            Urutan quest untuk membuka region Guiding Lands, batas Master Rank, seluruh Mantle dan Booster beserta versi +,
            Botanical Research, Palico Gadgets, dan Clutch Claw. Centang langkah yang sudah selesai; langkah berikutnya
            langsung tersorot.
          </p>
        </div>
        {data ? (
          <div className="stack-sm" style={{ alignItems: "flex-end", gap: "0.25rem" }}>
            <span className="mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
              {data.summary.steps_completed}/{data.summary.steps_total} langkah
            </span>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
              {data.summary.chains_completed}/{data.summary.chains} rantai lengkap
            </span>
          </div>
        ) : null}
      </section>

      <SectionTabs label="Sub-menu Unlocks" tabs={UNLOCK_TABS} />

      {loading ? (
        <LoadingState message="Memuat rantai prasyarat dari guides.db..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data || data.chains.length === 0 ? (
        <EmptyState
          title="Data rantai unlock belum ada"
          description="guides.db belum berisi rantai prasyarat. Jalankan ETL Fase 2 untuk membangun ulang guides.db dari data kurasi."
          action={
            <button type="button" className="btn" onClick={load}>
              Muat Ulang
            </button>
          }
        />
      ) : (
        <>
          <section className="paper-card stack-sm focal-card" aria-labelledby="next-steps-title">
            <div className="row-wrap" style={{ justifyContent: "space-between" }}>
              <h2 id="next-steps-title">Langkah Aktif Berikutnya</h2>
              <span className="badge badge-accent mono">{nextSteps.length} langkah siap</span>
            </div>
            {nextSteps.length === 0 ? (
              <p style={{ color: "var(--tone-moss)", fontWeight: 600 }}>
                Semua rantai prasyarat sudah selesai. Tidak ada langkah yang tersisa.
              </p>
            ) : (
              <div className="next-step-grid">
                {nextSteps.slice(0, 8).map(({ chain, step }) => (
                  <div key={step.step_id} className="inset-panel stack-sm" style={{ gap: "0.35rem" }}>
                    <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)", fontWeight: 600 }}>
                      {chain.reward_name}
                    </span>
                    <strong>{step.title}</strong>
                    <StepMeta step={step} />
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn btn-compact btn-moss"
                        disabled={busyStep !== null}
                        onClick={() => handleToggle(step)}
                      >
                        Tandai Selesai
                      </button>
                      <button type="button" className="btn btn-compact btn-ghost" onClick={() => jumpToChain(chain.id)}>
                        Lihat Rantai
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {nextSteps.length > 8 ? (
              <p style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                Menampilkan 8 dari {nextSteps.length} langkah siap. Sisanya tersorot di daftar rantai di bawah.
              </p>
            ) : null}
          </section>

          <section className="stack-md" aria-label="Daftar rantai prasyarat">
            <div className="row-wrap" style={{ justifyContent: "space-between" }}>
              <div className="row-wrap" role="group" aria-label="Filter kategori">
                {CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`tab-btn ${category === tab.id ? "active" : ""}`}
                    aria-pressed={category === tab.id}
                    onClick={() => setCategory(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <label className="toggle-row">
                <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
                Sembunyikan rantai yang sudah lengkap
              </label>
            </div>
            {data.general_note ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>{data.general_note}</p>
            ) : null}

            {visibleChains.length === 0 ? (
              <EmptyState
                title="Semua rantai di filter ini sudah lengkap"
                description="Rantai yang sudah selesai disembunyikan. Matikan filter untuk melihat ulang atau membatalkan centang."
                action={
                  <button type="button" className="btn" onClick={() => setOnlyOpen(false)}>
                    Tampilkan Semua Rantai
                  </button>
                }
              />
            ) : (
              <div className="chain-grid">
                {visibleChains.map((chain) => (
                  <ChainCard
                    key={chain.id}
                    chain={chain}
                    focused={chain.id === focusChainId}
                    busyStep={busyStep}
                    onToggle={handleToggle}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
