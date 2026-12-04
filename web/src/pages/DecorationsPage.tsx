import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type DecoFarmingResponse, type DecoQuest } from "../lib/api";
import { ErrorState, LoadingState } from "../components/StateView";
import { BUILD_TABS, SectionTabs } from "../components/SectionTabs";
import { DecorationIcon, ItemIcon, MonsterIcon } from "../components/GameIcon";

const RARITY_COLS = ["5", "6", "7", "8", "9", "10", "11", "12"];

function groupLabel(id: string): string {
  const [rank, n] = id.split("-");
  return `${rank.toUpperCase()} Grup ${n}`;
}

function pct(v: number | undefined, digits = 2): string {
  if (v === undefined) return "-";
  return `${v.toLocaleString("id-ID", { maximumFractionDigits: digits })}%`;
}

function num(v: number | undefined, digits = 2): string {
  if (v === undefined) return "-";
  return v.toLocaleString("id-ID", { maximumFractionDigits: digits });
}

function shortItem(name: string): string {
  return name.replace(" Feystone", "").replace(" Melding Ticket", " Ticket");
}

function qtyItem(item: string, qty: number): string {
  return qty > 1 ? `${qty} ${shortItem(item)}` : shortItem(item);
}

function questMeta(q: { category: string; rank: string; stars: number | null }): string {
  const cat: Record<string, string> = {
    event: "Event",
    optional: "Optional",
    assigned: "Assigned",
    special: "Special Assignment",
    arena: "Arena",
    challenge: "Challenge",
  };
  return `${cat[q.category] ?? q.category} ${q.rank}${q.stars ? ` ${q.stars}★` : ""}`;
}

function QuestTable({ quests, top, notes }: { quests: DecoQuest[]; top: [string, string]; notes: Record<string, string> }) {
  return (
    <div className="table-wrap">
      <table className="data-table responsive-table">
        <thead>
          <tr>
            <th scope="col">Quest</th>
            <th scope="col">Hadiah pasti</th>
            <th scope="col">Hadiah acak per putaran</th>
            <th scope="col">
              Rata-rata jewel R{top[0]} / R{top[1]} dari hadiah pasti
            </th>
          </tr>
        </thead>
        <tbody>
          {quests.map((q) => (
            <tr key={q.quest_id}>
              <td data-label="Quest">
                <div>
                  <strong>{q.name}</strong>
                  <span className="step-detail" style={{ display: "block" }}>
                    {questMeta(q)}
                  </span>
                  {notes[q.name] ? (
                    <span className="step-detail" style={{ display: "block" }}>
                      {notes[q.name]}
                    </span>
                  ) : null}
                </div>
              </td>
              <td data-label="Hadiah pasti">
                {q.guaranteed.length ? q.guaranteed.map((g) => qtyItem(g.item, g.qty)).join(", ") : "-"}
              </td>
              <td data-label="Hadiah acak per putaran">
                {q.rolls.length ? q.rolls.map((r) => `${qtyItem(r.item, r.qty)} ${r.pct}%`).join(", ") : "-"}
              </td>
              <td data-label={`R${top[0]} / R${top[1]} dari hadiah pasti`} className="mono">
                {`${num(q.rarity_guaranteed[top[0]] ?? 0, 3)}\u00a0/\u00a0${num(q.rarity_guaranteed[top[1]] ?? 0, 3)}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DecorationsPage() {
  const [params, setParams] = useSearchParams();
  const deco = params.get("deco") ?? "";
  const [data, setData] = useState<DecoFarmingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getDecoFarming(deco || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat panduan dekorasi.");
    } finally {
      setLoading(false);
    }
  }, [deco]);

  useEffect(() => {
    load();
  }, [load]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!data || q.length < 2) return [];
    return data.decorations_index.filter((d) => d.name.toLowerCase().includes(q)).slice(0, 8);
  }, [data, query]);

  const groupById = useMemo(() => new Map((data?.groups ?? []).map((g) => [g.id, g])), [data]);

  const pick = (slug: string) => {
    const next = new URLSearchParams(params);
    next.set("deco", slug);
    setParams(next, { replace: true });
    setQuery("");
  };

  const target = data?.decoration ?? null;

  return (
    <div className="stack-lg">
      <SectionTabs label="Bagian Build" tabs={BUILD_TABS} />
      <section className="journal-header">
        <div>
          <h1>Farming Dekorasi</h1>
          <p className="journal-subtitle">
            Dekorasi didapat dari feystone dan Melding Ticket. Halaman ini memakai peluang tiap jewel per feystone, lalu
            menghitung peluangnya per kotak ungu investigasi dan per quest dari data hadiah di game.
          </p>
        </div>
      </section>

      <section className="paper-card stack-sm" aria-labelledby="deco-find-title">
        <h2 id="deco-find-title">Cari Dekorasi</h2>
        <label className="field-label" htmlFor="deco-search">
          Nama dekorasi
        </label>
        <input
          id="deco-search"
          className="field-input"
          type="search"
          placeholder="Contoh: Attack Jewel, Tenderizer"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        {matches.length > 0 ? (
          <div className="row-wrap" style={{ gap: "0.4rem" }}>
            {matches.map((m) => (
              <button key={m.slug} type="button" className="chip-button" onClick={() => pick(m.slug)}>
                {m.name} <span className="mono">R{m.rarity}</span>
              </button>
            ))}
          </div>
        ) : query.trim().length >= 2 ? (
          <p className="step-detail" style={{ margin: 0 }}>
            Tidak ada dekorasi dengan nama itu.
          </p>
        ) : null}
      </section>

      {loading && !data ? (
        <LoadingState message="Menghitung peluang dekorasi..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : data ? (
        <>
          {target ? (
            <section className="paper-card stack-md" aria-labelledby="deco-target-title">
              <div className="stack-sm" style={{ gap: "0.3rem" }}>
                <h2 id="deco-target-title" className="with-icon" style={{ margin: 0, gap: "0.6rem" }}>
                  <span className="gi-socket" style={{ "--gi-size": "44px" } as React.CSSProperties} aria-hidden="true">
                    <DecorationIcon slot={target.slot} size={28} />
                  </span>
                  {target.name}
                </h2>
                <p className="step-detail" style={{ margin: 0 }}>
                  Rarity {target.rarity} · slot Lv {target.slot} ·{" "}
                  {target.skills.map((s) => `${s.name} +${s.level}`).join(", ")}
                </p>
              </div>

              {target.odds.length === 0 ? (
                <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                  {target.note ?? "Jewel ini tidak keluar dari feystone maupun Melding Ticket menurut sumber data."}
                </p>
              ) : (
                <>
                  <div className="stack-sm">
                    <h3 className="deco-subtitle">Peluang per item</h3>
                    <div className="row-wrap" style={{ gap: "0.4rem" }}>
                      {target.odds.map((o) => {
                        const slug = data.feystones.find((f) => f.name === o.source)?.item_slug;
                        return (
                          <span key={o.source} className="deco-odds-chip">
                            {slug ? <ItemIcon slug={slug} size={24} /> : null}
                            {o.source} <strong className="mono">{pct(o.pct, 3)}</strong>
                          </span>
                        );
                      })}
                    </div>
                    <p className="step-detail" style={{ margin: 0 }}>
                      Angka adalah peluang satu feystone atau satu tiket berubah menjadi jewel ini.
                    </p>
                  </div>

                  {target.invest.length > 0 ? (
                    <div className="stack-sm">
                      <h3 className="deco-subtitle">Investigasi (kotak ungu)</h3>
                      <div className="table-wrap">
                        <table className="data-table responsive-table">
                          <thead>
                            <tr>
                              <th scope="col">Kelompok</th>
                              <th scope="col">Peluang per kotak ungu</th>
                              <th scope="col">Monster</th>
                            </tr>
                          </thead>
                          <tbody>
                            {target.invest.map((s) => {
                              const g = groupById.get(s.group_id);
                              return (
                                <tr key={s.group_id}>
                                  <td data-label="Kelompok">
                                    <a href={`#group-${s.group_id}`} className="link-button">
                                      {groupLabel(s.group_id)}
                                    </a>
                                  </td>
                                  <td data-label="Peluang per kotak ungu" className="mono">
                                    {pct(s.chance, 3)}
                                  </td>
                                  <td data-label="Monster">
                                    {g
                                      ? `${g.monsters.slice(0, 4).map((m) => m.name).join(", ")}${g.monsters.length > 4 ? `, +${g.monsters.length - 4}` : ""}`
                                      : "-"}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}

                  {target.quests.length > 0 ? (
                    <div className="stack-sm">
                      <h3 className="deco-subtitle">Quest terbaik untuk jewel ini</h3>
                      <div className="table-wrap">
                        <table className="data-table responsive-table">
                          <thead>
                            <tr>
                              <th scope="col">Quest</th>
                              <th scope="col">Dari hadiah pasti</th>
                              <th scope="col">Per putaran acak</th>
                            </tr>
                          </thead>
                          <tbody>
                            {target.quests.map((q) => (
                              <tr key={q.quest_id}>
                                <td data-label="Quest">
                                  <div>
                                    <strong>{q.name}</strong>
                                    <span className="step-detail" style={{ display: "block" }}>
                                      {questMeta(q)}
                                    </span>
                                    {data.quest_notes.notes[q.name] ? (
                                      <span className="step-detail" style={{ display: "block" }}>
                                        {data.quest_notes.notes[q.name]}
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                <td data-label="Dari hadiah pasti" className="mono">
                                  {pct(q.guaranteed, 3)}
                                </td>
                                <td data-label="Per putaran acak" className="mono">
                                  {pct(q.per_roll, 4)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="step-detail" style={{ margin: 0 }}>
                        Hadiah pasti selalu didapat setiap clear. Jumlah putaran hadiah acak per clear tidak tercatat di data
                        game.
                      </p>
                    </div>
                  ) : null}
                  <p className="step-detail" style={{ margin: 0 }}>
                    Sumber peluang jewel ini: {target.data_source === "fextralife" ? "Fextralife" : "monsterhunterwiki.org"}.
                  </p>
                </>
              )}
            </section>
          ) : null}

          <section className="paper-card stack-md" aria-labelledby="deco-phase-title">
            <h2 id="deco-phase-title">Rencana Farming per Tahap</h2>
            <div className="card-grid">
              {data.phases.map((ph) => (
                <div key={ph.stage} className="inset-panel stack-sm" style={{ gap: "0.45rem" }}>
                  <strong>{ph.title}</strong>
                  <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                    {ph.points.map((p) => (
                      <li key={p} style={{ marginBottom: "0.25rem" }}>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <div className="row-wrap" style={{ gap: "0.4rem" }}>
                    {ph.group_ids.map((gid) => (
                      <a key={gid} href={`#group-${gid}`} className="chip-button">
                        {groupLabel(gid)}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="paper-card stack-md" aria-labelledby="deco-quest-title">
            <div className="stack-sm" style={{ gap: "0.3rem" }}>
              <h2 id="deco-quest-title" style={{ margin: 0 }}>
                Quest dengan Feystone
              </h2>
              <p className="step-detail" style={{ margin: 0 }}>
                Diurutkan dari rata-rata jewel rarity tertinggi yang diberikan hadiah pasti. Quest event hanya bisa diambil
                saat tersedia di Event Quest.
              </p>
            </div>
            <div className="stack-sm">
              <h3 className="deco-subtitle">Master Rank</h3>
              <QuestTable quests={data.quests.MR} top={["11", "12"]} notes={data.quest_notes.notes} />
            </div>
            <div className="stack-sm">
              <h3 className="deco-subtitle">High Rank</h3>
              <QuestTable quests={data.quests.HR} top={["7", "8"]} notes={data.quest_notes.notes} />
            </div>
          </section>

          <section className="paper-card stack-sm" aria-labelledby="deco-group-title">
            <h2 id="deco-group-title">Kelompok Investigasi (Kotak Ungu)</h2>
            <p className="step-detail" style={{ margin: 0 }}>
              Monster dengan peluang feystone yang sama dikelompokkan. R5 sampai R12 adalah rarity dekorasi; R≤8 adalah
              dekorasi High Rank yang keluar dari feystone Master Rank. Sisa peluang kotak yang tidak berupa feystone berisi
              item lain.
            </p>
            <div className="stack-sm">
              {data.groups.map((g) => {
                const cols = g.rank === "MR" ? ["9", "10", "11", "12"] : ["5", "6", "7", "8"];
                return (
                  <div key={g.id} id={`group-${g.id}`} className="inset-panel stack-sm deco-group" style={{ gap: "0.45rem" }}>
                    <div className="row-wrap" style={{ gap: "0.5rem", justifyContent: "space-between" }}>
                      <strong>{groupLabel(g.id)}</strong>
                      <span className="step-detail">
                        {Object.entries(g.odds)
                          .map(([f, p]) => `${shortItem(f)} ${p}%`)
                          .join(" · ")}
                      </span>
                    </div>
                    <div className="row-wrap" style={{ gap: "0.35rem" }}>
                      {g.monsters.map((m) => (
                        <Link key={m.slug} to={`/monsters/${m.slug}`} className="chip-button monster-chip">
                          <MonsterIcon slug={m.slug} size={28} />
                          {m.name}
                        </Link>
                      ))}
                    </div>
                    <div className="table-wrap">
                      <table className="data-table ammo-table">
                        <thead>
                          <tr>
                            {g.rank === "MR" ? <th scope="col">R≤8</th> : null}
                            {cols.map((r) => (
                              <th key={r} scope="col">
                                R{r}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            {g.rank === "MR" ? <td className="mono">{pct(g.rarity_chance.hr)}</td> : null}
                            {cols.map((r) => (
                              <td key={r} className="mono">
                                {pct(g.rarity_chance[r])}
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="paper-card stack-sm" aria-labelledby="feystone-title">
            <h2 id="feystone-title">Feystone dan Melding Ticket ke Rarity Dekorasi</h2>
            <p className="step-detail" style={{ margin: 0 }}>
              Dijumlahkan dari peluang tiap jewel menurut rarity jewel di data game.
            </p>
            <div className="table-wrap">
              <table className="data-table ammo-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    {RARITY_COLS.map((r) => (
                      <th key={r} scope="col">
                        R{r}
                      </th>
                    ))}
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.feystones.map((f) => (
                    <tr key={f.name}>
                      <td>
                        <Link to={`/items/${f.item_slug}`} className="link-button with-icon">
                          <ItemIcon slug={f.item_slug} size={26} />
                          {f.name}
                        </Link>
                      </td>
                      {RARITY_COLS.map((r) => (
                        <td key={r} className="mono">
                          {f.rates[r] !== undefined ? pct(f.rates[r]) : "-"}
                        </td>
                      ))}
                      <td className="mono">{f.complete ? "100%" : pct(f.total, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.feystones
              .filter((f) => !f.complete && f.note)
              .map((f) => (
                <p key={f.name} className="step-detail" style={{ margin: 0 }}>
                  {f.name}: {f.note}
                </p>
              ))}
            {data.not_in_game_db.map((n) => (
              <p key={n.name} className="step-detail" style={{ margin: 0 }}>
                {n.name} (Rarity {n.rarity}): {n.note}
              </p>
            ))}
            {data.conflicts.length > 0 ? (
              <details className="source-details">
                <summary>Selisih antar sumber</summary>
                <p className="step-detail">
                  Game8 menerbitkan tabel per rarity yang berbeda untuk feystone Master Rank. Aplikasi memakai angka yang
                  dijumlahkan dari peluang per jewel karena totalnya genap 100% dan sama di dua wiki.
                </p>
                <div className="table-wrap">
                  <table className="data-table ammo-table">
                    <thead>
                      <tr>
                        <th scope="col">Feystone</th>
                        <th scope="col">Sumber</th>
                        <th scope="col">R≤8</th>
                        <th scope="col">R9</th>
                        <th scope="col">R10</th>
                        <th scope="col">R11</th>
                        <th scope="col">R12</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.conflicts.flatMap((c) =>
                        (
                          [
                            ["Game8", c.published],
                            ["Per jewel", c.derived],
                          ] as const
                        ).map(([label, v]) => (
                          <tr key={`${c.feystone}-${label}`}>
                            <td>{shortItem(c.feystone)}</td>
                            <td>{label}</td>
                            {["hr", "9", "10", "11", "12"].map((k) => (
                              <td key={k} className="mono">
                                {v[k] !== undefined ? pct(v[k]) : "-"}
                              </td>
                            ))}
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              </details>
            ) : null}
          </section>

          <section className="paper-card stack-sm" aria-labelledby="ticket-title">
            <h2 id="ticket-title">Melding Ticket dan Steamworks</h2>
            <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
              {(data.steamworks.points ?? []).map((t) => (
                <li key={t} style={{ marginBottom: "0.25rem" }}>
                  {t}
                </li>
              ))}
            </ul>
            {data.quests.tickets.length > 0 ? (
              <>
                <h3 className="deco-subtitle">Quest yang memberi Melding Ticket</h3>
                <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                  {data.quests.tickets.map((q) => (
                    <li key={q.quest_id} style={{ marginBottom: "0.25rem" }}>
                      <strong>{q.name}</strong> ({questMeta(q)}):{" "}
                      {[
                        ...q.guaranteed.map((g) => `${qtyItem(g.item, g.qty)} pasti`),
                        ...q.rolls.map((r) => `${qtyItem(r.item, r.qty)} ${r.pct}% per putaran`),
                      ].join(", ")}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>

          <section className="paper-card stack-sm" aria-labelledby="melder-title">
            <h2 id="melder-title">Elder Melder</h2>
            <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
              {data.melder_tips.map((t) => (
                <li key={t} style={{ marginBottom: "0.25rem" }}>
                  {t}
                </li>
              ))}
            </ul>
            <details className="source-details">
              <summary>Sumber data</summary>
              <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "var(--text-sm)" }}>
                {data.sources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
                {data.steamworks.source ? <li>Steamworks: {data.steamworks.source}</li> : null}
                {data.quest_notes.source ? <li>Catatan quest: {data.quest_notes.source}</li> : null}
              </ul>
            </details>
          </section>
        </>
      ) : null}
    </div>
  );
}
