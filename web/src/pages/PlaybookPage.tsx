import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type ComboStep, type ControlScheme, type PlaybookIndexResponse, type PlaybookResponse } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { EmptyState, ErrorState, LoadingState } from "../components/StateView";
import { WeaponIcon } from "../components/GameIcon";

const POSITION_LABEL: Record<string, string> = {
  stick: "Menempel",
  "hit-run": "Hit & Run",
  mid: "Jarak Menengah",
  long: "Jarak Jauh",
};
const COMMIT_LABEL: Record<string, string> = { low: "Rendah", mid: "Sedang", high: "Tinggi" };
const DEFENSE_LABEL: Record<string, string> = {
  guard: "Guard",
  counter: "Counter",
  evade: "Evade",
  iframe: "Super Armor / I-frame",
  mobility: "Mobilitas",
};
const SITUATION_LABEL: Record<string, string> = {
  neutral: "Netral / Poke",
  "max-dps": "Max DPS (monster jatuh)",
  "wake-up": "Wake-up Attack",
  maintain: "Menjaga Mekanik",
};
const SCHEME_LABEL: Record<string, string> = { xbox: "Xbox", ps: "PlayStation", pc: "Keyboard + Mouse" };

const XBOX_TOKEN_CLASS: Record<string, string> = {
  T: "keycap-xbox-y",
  C: "keycap-xbox-b",
  S: "keycap-xbox-x",
  X: "keycap-xbox-a",
};

const PS_TOKEN_CLASS: Record<string, string> = {
  T: "keycap-ps keycap-ps-tri",
  C: "keycap-ps keycap-ps-cir",
  S: "keycap-ps keycap-ps-sq",
  X: "keycap-ps keycap-ps-x",
};

function keycapClass(scheme: ControlScheme, token: string): string {
  if (scheme === "xbox" && XBOX_TOKEN_CLASS[token]) return `keycap ${XBOX_TOKEN_CLASS[token]}`;
  if (scheme === "ps" && PS_TOKEN_CLASS[token]) return `keycap ${PS_TOKEN_CLASS[token]}`;
  if (scheme === "pc") return "keycap keycap-pc";
  return "keycap";
}

function StepInput({
  step,
  tokenMap,
  scheme,
}: {
  step: ComboStep;
  tokenMap: Map<string, string>;
  scheme: ControlScheme;
}) {
  const prefix = step.mode === "hold" ? "Tahan " : step.mode === "release" ? "Lepas " : "";
  return (
    <span className="combo-input">
      {prefix ? <span className="combo-mode">{prefix}</span> : null}
      {step.tokens.map((t, i) => (
        <span key={`${t}-${i}`}>
          {i > 0 ? <span className="combo-plus"> + </span> : null}
          <kbd className={keycapClass(scheme, t)}>{tokenMap.get(t) ?? t}</kbd>
        </span>
      ))}
    </span>
  );
}

function PlaybookIndex() {
  const [data, setData] = useState<PlaybookIndexResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.getPlaybookIndex());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar playbook.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <h1>Playbook Senjata</h1>
          <p className="journal-subtitle">
            Arketipe tiap senjata, posisi tempur, komitmen animasi, Clutch Claw, dan combo per situasi. Notasi tombol
            mengikuti pilihan Xbox / PS / PC di kanan atas.
          </p>
        </div>
      </section>
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <LoadingState message="Memuat daftar playbook..." />
      ) : (
        <div className="card-grid deal-in">
          {data.weapons.map((w, i) =>
            w.available ? (
              <Link
                key={w.key}
                to={`/playbook/${w.key}`}
                className="paper-card stack-sm playbook-tile tile-lift"
                style={{ "--deal-i": i } as React.CSSProperties}
              >
                <strong className="with-icon playbook-tile-title">
                  <WeaponIcon type={w.key} size={48} round />
                  {w.label}
                </strong>
                <span className="step-detail">{w.summary}</span>
                <span className="mono" style={{ fontSize: "var(--text-xs)" }}>
                  {w.archetypes.map((a) => a.name).join(", ")}
                </span>
              </Link>
            ) : (
              <div key={w.key} className="paper-card stack-sm playbook-tile playbook-tile-empty" aria-disabled="true">
                <strong>{w.label}</strong>
                <span className="step-detail">Playbook belum tersedia.</span>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

function PlaybookDetail({ weapon }: { weapon: string }) {
  const { profile } = useLedger();
  const [data, setData] = useState<PlaybookResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getPlaybook(weapon));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat playbook.");
    } finally {
      setLoading(false);
    }
  }, [weapon]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!data || !window.location.hash) return;
    const el = document.getElementById(window.location.hash.slice(1));
    if (el) el.scrollIntoView({ block: "start" });
  }, [data]);

  const scheme = profile.control_scheme;
  const tokenMap = new Map((data?.control_tokens ?? []).map((t) => [t.token, t[scheme]]));

  return (
    <div className="stack-lg">
      <section className="journal-header">
        <div>
          <p className="journal-kicker">
            <Link to="/playbook" className="link-button">
              Playbook Senjata
            </Link>{" "}
            / {data?.label ?? weapon}
          </p>
          <h1 className="with-icon" style={{ gap: "0.75rem" }}>
            <WeaponIcon type={weapon} size={52} round />
            {data?.label ?? "Playbook"}
          </h1>
          {data ? <p className="journal-subtitle">{data.summary}</p> : null}
        </div>
        <span className="mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
          Tombol: {SCHEME_LABEL[scheme]}
        </span>
      </section>

      {loading ? (
        <LoadingState message="Memuat playbook..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <EmptyState title="Playbook belum tersedia" description="Senjata ini belum punya playbook." />
      ) : (
        <>
          <section className="paper-card stack-sm" aria-labelledby="matrix-title">
            <h2 id="matrix-title">Matriks Arketipe</h2>
            <div className="table-wrap">
              <table className="data-table responsive-table">
                <thead>
                  <tr>
                    <th scope="col">Arketipe</th>
                    <th scope="col">Posisi</th>
                    <th scope="col">Komitmen Animasi</th>
                    <th scope="col">Bertahan</th>
                  </tr>
                </thead>
                <tbody>
                  {data.archetypes.map((a) => (
                    <tr key={a.id}>
                      <td data-label="Arketipe">
                        <a href={`#${a.id}`} className="link-button">
                          {a.name}
                        </a>
                      </td>
                      <td data-label="Posisi">{POSITION_LABEL[a.position] ?? a.position}</td>
                      <td data-label="Komitmen Animasi">{COMMIT_LABEL[a.commitment] ?? a.commitment}</td>
                      <td data-label="Bertahan">{a.defense.map((d) => DEFENSE_LABEL[d] ?? d).join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="inset-panel stack-sm" style={{ gap: "0.3rem" }}>
              <strong>
                Clutch Claw: senjata {data.clutch.weight === "heavy" ? "berat" : "ringan"} ({data.clutch.tenderize_hits}x serangan untuk
                melunakkan)
              </strong>
              <span className="step-detail">{data.clutch.note}</span>
            </div>
          </section>

          {data.archetypes.map((a) => (
            <section key={a.id} id={a.id} className="paper-card stack-md archetype-section" aria-labelledby={`${a.id}-title`}>
              <header className="stack-sm" style={{ gap: "0.35rem" }}>
                <h2 id={`${a.id}-title`} style={{ margin: 0 }}>
                  {a.name}
                </h2>
                <p style={{ margin: 0 }}>{a.summary}</p>
                <p className="step-detail" style={{ margin: 0 }}>
                  Mekanik inti: {a.core_mechanic}
                </p>
              </header>

              <div className="two-col-grid">
                <div className="stack-sm">
                  <h3 style={{ margin: 0 }}>Skill Wajib</h3>
                  <ul className="skill-reason-list">
                    {a.skills_required.map((s) => (
                      <li key={s.skill_name}>
                        <strong>
                          {s.skill_name} <span className="mono">Lv {s.level}</span>
                        </strong>
                        <span className="step-detail">{s.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="stack-sm">
                  <h3 style={{ margin: 0 }}>Skill Comfort</h3>
                  <ul className="skill-reason-list">
                    {a.skills_comfort.map((s) => (
                      <li key={s.skill_name}>
                        <strong>
                          {s.skill_name} <span className="mono">Lv {s.level}</span>
                        </strong>
                        <span className="step-detail">{s.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="stack-sm">
                <h3 style={{ margin: 0 }}>Combo per Situasi</h3>
                {a.combos.map((c) => (
                  <div key={c.name} className="combo-block">
                    <div className="row-wrap" style={{ gap: "0.5rem", justifyContent: "space-between" }}>
                      <strong>{c.name}</strong>
                      <span className="badge">{SITUATION_LABEL[c.situation] ?? c.situation}</span>
                    </div>
                    <ol className="combo-steps">
                      {c.steps.map((s, i) => (
                        <li key={`${s.move}-${i}`}>
                          <StepInput step={s} tokenMap={tokenMap} scheme={scheme} />
                          <span className="combo-move">{s.move}</span>
                        </li>
                      ))}
                    </ol>
                    {c.note ? <p className="step-detail" style={{ margin: 0 }}>{c.note}</p> : null}
                  </div>
                ))}
              </div>

              {a.builds.length > 0 ? (
                <div className="stack-sm" style={{ gap: "0.4rem" }}>
                  <h3 style={{ margin: 0 }}>Build yang Memakai Arketipe Ini</h3>
                  <div className="row-wrap" style={{ gap: "0.4rem" }}>
                    {a.builds.map((b) => (
                      <Link
                        key={b.id}
                        to={`/builds?weapon=${encodeURIComponent(data.weapon_type)}&build=${encodeURIComponent(b.id)}`}
                        className="chip-button"
                      >
                        {b.title}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>
          ))}

          <details className="source-details paper-card">
            <summary>Catatan notasi tombol dan sumber</summary>
            <p className="step-detail">{data.controls_note}</p>
            <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
              {data.controls_sources.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}

export function PlaybookPage() {
  const { weapon } = useParams();
  return weapon ? <PlaybookDetail weapon={weapon} /> : <PlaybookIndex />;
}
