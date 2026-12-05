import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type SearchHit } from "../lib/api";
import { useLedger } from "../context/LedgerContext";
import { ArmorIcon, DecorationIcon, ItemIcon, MonsterIcon, RegionIcon, UiIcon, WeaponIcon } from "./GameIcon";

const FILTER_TABS = [
  { id: "", label: "Semua" },
  { id: "item", label: "Material" },
  { id: "monster", label: "Monster" },
  { id: "charm", label: "Charm" },
  { id: "weapon", label: "Senjata" },
  { id: "armor", label: "Armor" },
  { id: "guide", label: "Unlock & Panduan" },
];

const QUICK_PICKS: SearchHit[] = [
  { entity_type: "item", entity_id: 0, slug: "rathian-mantle", rank_tag: "MR", title: "Rathian Mantle", subtitle: "Material - Contoh Strategi Farming" },
  { entity_type: "charm", entity_id: 0, slug: "frost-charm-i", rank_tag: "MR", title: "Frost Charm I - V", subtitle: "Charm - Ice Attack Lv 1 sampai 5" },
  { entity_type: "monster", entity_id: 0, slug: "alatreon", rank_tag: "MR", title: "Alatreon", subtitle: "Monster - Hitzone Multi-Fase (Fire/Ice/Dragon)" },
  { entity_type: "item", entity_id: 0, slug: "tempered-icehide", rank_tag: "MR", title: "Tempered Icehide", subtitle: "Material - Guiding Lands Coral Lv 5+" },
  { entity_type: "monster", entity_id: 0, slug: "fatalis", rank_tag: "MR", title: "Fatalis", subtitle: "Monster - Endgame Elder Dragon" },
  { entity_type: "unlock", entity_id: "tool-temporal-mantle", slug: "tool-temporal-mantle", rank_tag: "Tool", title: "Temporal Mantle & Temporal Mantle+", subtitle: "Unlock - 5 langkah prasyarat" },
  { entity_type: "canteen_skill", entity_id: "Felyne Moxie", slug: "felyne-moxie", rank_tag: "x6", title: "Felyne Moxie", subtitle: "Canteen - Resilience x6" },
  { entity_type: "gl_region", entity_id: "Coral", slug: "coral", rank_tag: "MR", title: "Guiding Lands Coral Region", subtitle: "Guiding Lands - Matriks spawn Lv 1-7" },
];

function routeForHit(hit: SearchHit): string | null {
  switch (hit.entity_type) {
    case "item":
      return `/items/${hit.slug}`;
    case "monster":
      return `/monsters/${hit.slug}`;
    case "charm":
      return `/charms/${hit.slug}`;
    case "weapon":
      return `/weapons/${hit.slug}`;
    case "armor":
      return `/armors/${hit.slug}`;
    case "unlock":
      return `/unlocks?chain=${encodeURIComponent(hit.slug)}`;
    case "tool":
      return `/unlocks?tool=${encodeURIComponent(hit.slug)}`;
    case "gl_region":
      return `/guiding-lands?region=${encodeURIComponent(String(hit.entity_id))}`;
    case "canteen_skill":
      return `/canteen?skill=${encodeURIComponent(hit.title)}`;
    case "canteen_ingredient":
      return `/canteen?ingredient=${encodeURIComponent(hit.slug)}`;
    case "build":
      return `/builds?build=${encodeURIComponent(hit.slug)}`;
    case "playbook":
      return `/playbook/${encodeURIComponent(hit.slug)}`;
    case "decoration":
      return `/decorations?deco=${encodeURIComponent(hit.slug)}`;
    default:
      return null;
  }
}

const BUILD_PREFIX: Record<string, string> = {
  gs: "great-sword", ls: "long-sword", sns: "sword-and-shield", db: "dual-blades", hammer: "hammer",
  hh: "hunting-horn", lance: "lance", gl: "gunlance", sa: "switch-axe", cb: "charge-blade",
  ig: "insect-glaive", lbg: "light-bowgun", hbg: "heavy-bowgun", bow: "bow",
};

function HitIcon({ hit }: { hit: SearchHit }) {
  switch (hit.entity_type) {
    case "item":
      return <ItemIcon slug={hit.slug} size={34} />;
    case "monster":
      return <MonsterIcon slug={hit.slug} size={36} />;
    case "charm":
      return <ArmorIcon part="charm" size={34} />;
    case "playbook":
      return <WeaponIcon type={hit.slug} size={34} />;
    case "build":
      return <WeaponIcon type={BUILD_PREFIX[hit.slug.split("-")[0]] ?? ""} size={34} />;
    case "gl_region":
      return <RegionIcon region={String(hit.entity_id)} size={34} />;
    case "weapon":
      return <WeaponIcon type={/^Weapon - ([a-z-]+)/.exec(hit.subtitle)?.[1] ?? ""} size={34} />;
    case "armor":
      return <ArmorIcon part={/^Armor \((\w+)\)/.exec(hit.subtitle)?.[1] ?? ""} size={34} />;
    case "decoration": {
      const slot = Number(/slot\s+(\d)/i.exec(hit.subtitle)?.[1]) || 2;
      return (
        <span className="gi-socket" style={{ "--gi-size": "34px" } as React.CSSProperties} aria-hidden="true">
          <DecorationIcon slot={slot} size={22} />
        </span>
      );
    }
    case "tool":
      return <ArmorIcon part="mantle" size={34} />;
    case "unlock":
      if (hit.slug.startsWith("tool-")) return <ArmorIcon part="mantle" size={34} />;
      return (
        <span className="gi-socket" style={{ "--gi-size": "34px" } as React.CSSProperties} aria-hidden="true">
          <UiIcon name="camp" size={20} />
        </span>
      );
    case "canteen_skill":
      return (
        <span className="gi-socket" style={{ "--gi-size": "34px" } as React.CSSProperties} aria-hidden="true">
          <UiIcon name="armor_skill" size={20} />
        </span>
      );
    case "canteen_ingredient":
      return (
        <span className="gi-socket" style={{ "--gi-size": "34px" } as React.CSSProperties} aria-hidden="true">
          <UiIcon name="crafting" size={20} />
        </span>
      );
    default:
      return <ItemIcon slug="" size={34} />;
  }
}

function typeLabel(entityType: string): string {
  switch (entityType) {
    case "item":
      return "Material";
    case "monster":
      return "Monster";
    case "charm":
      return "Charm";
    case "weapon":
      return "Senjata";
    case "armor":
      return "Armor";
    case "quest":
      return "Quest";
    case "skill":
      return "Skill";
    case "tool":
      return "Tool";
    case "unlock":
      return "Unlock";
    case "gl_region":
      return "Guiding Lands";
    case "canteen_skill":
      return "Felyne Skill";
    case "canteen_ingredient":
      return "Bahan Canteen";
    case "build":
      return "Build";
    case "playbook":
      return "Playbook";
    case "decoration":
      return "Dekorasi";
    default:
      return entityType;
  }
}

export function CommandSearch() {
  const { searchOpen, setSearchOpen } = useLedger();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  // Enter pressed while results are still loading opens the first hit as soon as it arrives.
  const pendingEnterRef = useRef(false);
  const openHitRef = useRef<(hit: SearchHit) => void>(() => undefined);

  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [tookMs, setTookMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (searchOpen) {
      pendingEnterRef.current = false;
      setActiveIndex(0);
      // autoFocus handles the first frame; this keeps focus if the dialog was already mounted.
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    pendingEnterRef.current = false;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setTookMs(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .search(trimmed, filterType || undefined)
        .then((res) => {
          if (cancelled) return;
          const navigable = res.results.filter((r) => routeForHit(r) !== null);
          setResults(navigable);
          setTookMs(res.took_ms);
          setActiveIndex(0);
          setError(null);
          if (pendingEnterRef.current && navigable.length > 0) {
            pendingEnterRef.current = false;
            openHitRef.current(navigable[0]);
          }
        })
        .catch((err: Error) => {
          if (cancelled) return;
          setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, filterType, searchOpen]);

  if (!searchOpen) return null;

  const displayedList = query.trim() ? results : QUICK_PICKS;

  const openHit = (hit: SearchHit) => {
    const dest = routeForHit(hit);
    if (!dest) return;
    pendingEnterRef.current = false;
    setSearchOpen(false);
    setQuery("");
    navigate(dest);
  };
  openHitRef.current = openHit;

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(0, displayedList.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (query.trim() && loading) {
        pendingEnterRef.current = true;
      } else if (displayedList[activeIndex]) {
        openHit(displayedList[activeIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setSearchOpen(false);
    }
  };

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Cepat Hunter's Ledger"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="command-dialog">
        <div style={{ padding: "0.85rem 1rem", borderBottom: "1px solid var(--border-subtle)", backgroundColor: "var(--bg-inset)" }}>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input
              ref={inputRef}
              autoFocus
              type="search"
              className="field-input"
              placeholder="Ketik material, monster, charm, mantle, skill canteen (misal: rathian mantle, charm es, safeguard)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              aria-label="Kata kunci pencarian"
            />
            <button type="button" className="btn btn-compact" onClick={() => setSearchOpen(false)}>
              Tutup
            </button>
          </div>
          <div className="row-wrap" style={{ marginTop: "0.6rem" }}>
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id || "all"}
                type="button"
                className={`tab-btn ${filterType === tab.id ? "active" : ""}`}
                onClick={() => setFilterType(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ overflowY: "auto", padding: "0.75rem 1rem", flex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)", fontWeight: 600 }}>
              {query.trim() ? `Hasil Pencarian (${results.length})` : "Pintasan Referensi Cepat"}
            </span>
            {tookMs !== null ? (
              <span className="mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                {tookMs} ms
              </span>
            ) : null}
          </div>

          {loading ? (
            <p style={{ padding: "1rem 0", color: "var(--ink-secondary)" }}>Mencari di indeks SQLite lokal...</p>
          ) : error ? (
            <p role="alert" style={{ padding: "1rem 0", color: "var(--tone-ember)" }}>
              Pencarian gagal: {error}
            </p>
          ) : displayedList.length === 0 ? (
            <p style={{ padding: "1rem 0", color: "var(--ink-secondary)" }}>
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;. Coba kata kunci bahasa Inggris di game atau hapus filter kategori.
            </p>
          ) : (
            <div className="stack-sm">
              {displayedList.map((hit, idx) => (
                <button
                  key={`${hit.entity_type}-${hit.slug}-${idx}`}
                  type="button"
                  className="material-row"
                  style={
                    idx === activeIndex
                      ? { borderColor: "var(--accent-guild)", backgroundColor: "var(--accent-tint)" }
                      : undefined
                  }
                  onMouseMove={() => { if (activeIndex !== idx) setActiveIndex(idx); }}
                  onClick={() => openHit(hit)}
                >
                  <span className="with-icon" style={{ minWidth: 0 }}>
                    <HitIcon hit={hit} />
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 700, color: "var(--ink-primary)" }}>{hit.title}</span>
                      <span style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                        {hit.subtitle}
                      </span>
                    </span>
                  </span>
                  <div className="row-wrap" style={{ flexShrink: 0 }}>
                    {hit.rank_tag ? <span className="badge badge-ochre mono">{hit.rank_tag}</span> : null}
                    <span className="badge">{typeLabel(hit.entity_type)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
