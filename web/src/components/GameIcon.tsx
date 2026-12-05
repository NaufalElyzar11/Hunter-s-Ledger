import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { MonsterAura } from "../lib/api";
import { imgUrl, useImages } from "../lib/images";
import { usePrefersReducedMotion } from "../lib/motion";
import { EmberField } from "./EmberField";

/** Original Hunter's Ledger mark: a brass-clasped ledger cut by three claw marks. */
export function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="hl-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F0D08E" />
          <stop offset="0.55" stopColor="#C99E52" />
          <stop offset="1" stopColor="#8C6A35" />
        </linearGradient>
      </defs>
      <rect x="5" y="3" width="22" height="26" rx="2.5" fill="#3A1F15" stroke="url(#hl-brass)" strokeWidth="1.6" />
      <rect x="5" y="3" width="4.2" height="26" rx="1.5" fill="url(#hl-brass)" />
      <path d="M13 9.5 L23.5 7.5 M12.5 15.5 L24 13 M12 21.5 L24.5 18.8" stroke="url(#hl-brass)" strokeWidth="2" strokeLinecap="round" />
      <rect x="25" y="13" width="4" height="6" rx="1" fill="url(#hl-brass)" />
    </svg>
  );
}

/** Shown where the dataset has no portrait: a neutral claw-mark crest, never a guessed monster. */
function CrestFallback({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="gi-crest">
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      <path d="M20 46 L30 16 M29 48 L38 18 M38 48 L46 22" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function Socket({ src, size, title, round = true }: { src?: string; size: number; title?: string; round?: boolean }) {
  return (
    <span
      className={`gi-socket ${round ? "" : "gi-socket-square"} ${src ? "" : "gi-socket-empty"}`}
      style={{ "--gi-size": `${size}px` } as CSSProperties}
      title={title}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : null}
    </span>
  );
}

export function ItemIcon({ slug, size = 30 }: { slug: string; size?: number }) {
  const m = useImages();
  const rel = m?.items[slug];
  return <Socket src={rel ? imgUrl(rel) : undefined} size={size} />;
}

const FOOD_SLUG: Record<string, string> = {
  Meat: "raw-meat",
  Fish: "goldenfish-bait",
  Veggie: "herb",
  Drink: "dash-juice",
};

/** Canteen ingredient category icon backed by transparent MHWorldData item glyphs. */
export function FoodIcon({ type, size = 24 }: { type: string; size?: number }) {
  return <ItemIcon slug={FOOD_SLUG[type] ?? "raw-meat"} size={size} />;
}

export function WeaponIcon({ type, size = 30, round = false }: { type: string; size?: number; round?: boolean }) {
  const m = useImages();
  const rel = m?.weapons[type];
  return <Socket src={rel ? imgUrl(rel) : undefined} size={size} round={round} />;
}

const ARMOR_PART: Record<string, string> = { head: "head", chest: "chest", arms: "arms", waist: "waist", legs: "legs", charm: "charm" };

export function ArmorIcon({ part, size = 26 }: { part: string; size?: number }) {
  const m = useImages();
  const rel = m?.armor[ARMOR_PART[part] ?? part];
  return <Socket src={rel ? imgUrl(rel) : undefined} size={size} round={false} />;
}

/** Bare game UI glyph (elements, status, slots, decorations, quest types). */
export function UiIcon({ name, size = 18, label }: { name: string; size?: number; label?: string }) {
  const m = useImages();
  const rel = m?.ui[name];
  if (!rel) return null;
  return (
    <img
      className="gi-ui"
      src={imgUrl(rel)}
      width={size}
      height={size}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      decoding="async"
    />
  );
}

export function ElementIcon({ element, size = 18 }: { element: string; size?: number }) {
  const key = element.toLowerCase();
  const name = ["fire", "water", "thunder", "ice", "dragon"].includes(key) ? `element_${key}` : `status_${key}`;
  return <UiIcon name={name} size={size} />;
}

export function SlotIcon({ level, size = 18 }: { level: number; size?: number }) {
  return <UiIcon name={level > 0 ? `slot_${Math.min(4, level)}_empty` : "slot_none"} size={size} />;
}

/** Decoration slot triplet using game icons, with a readable label for screen readers. */
export function SlotRow({
  slots,
  size = 16,
}: {
  slots: Array<number | null | undefined>;
  size?: number;
}) {
  const levels = slots.map((s) => (typeof s === "number" && s > 0 ? s : 0));
  const label = `Slots ${levels.map((l) => (l > 0 ? String(l) : "-")).join("/")}`;
  return (
    <span className="slot-row" aria-label={label} title={label}>
      {levels.map((lv, idx) => (
        <SlotIcon key={idx} level={lv} size={size} />
      ))}
    </span>
  );
}

export function DecorationIcon({ slot, size = 18 }: { slot: number; size?: number }) {
  return <UiIcon name={`decoration_${Math.min(4, Math.max(1, slot))}`} size={size} />;
}

export function RegionIcon({ region, size = 28 }: { region: string; size?: number }) {
  const m = useImages();
  const rel = m?.regions[region];
  return <Socket src={rel ? imgUrl(rel) : undefined} size={size} />;
}

/** Small round medallion for lists and chips. */
export function MonsterIcon({ slug, size = 40 }: { slug: string; size?: number }) {
  const m = useImages();
  const rel = m?.monsters[slug];
  return (
    <span className="gi-medallion" style={{ "--gi-size": `${size}px` } as CSSProperties} aria-hidden="true">
      {rel ? <img src={imgUrl(rel)} alt="" loading="lazy" decoding="async" /> : <CrestFallback size={size * 0.7} />}
    </span>
  );
}

/**
 * Hero portrait: the monster floats above rising embers and leans toward the pointer.
 * Under reduced motion it is a still image.
 */
export function MonsterPortrait({
  slug,
  name,
  size = 260,
  embers = true,
  aura = "fire",
}: {
  slug: string | null;
  name: string;
  size?: number;
  embers?: boolean;
  aura?: MonsterAura;
}) {
  const m = useImages();
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const rel = slug ? m?.monsters[slug] : undefined;

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) {
      setPaused(false);
      return;
    }
    let inView = true;
    const sync = () => setPaused(!inView || document.hidden);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reduced]);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduced || paused || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--tilt-x", `${(-y * 10).toFixed(2)}deg`);
    ref.current.style.setProperty("--tilt-y", `${(x * 14).toFixed(2)}deg`);
    ref.current.style.setProperty("--shift-x", `${(x * 14).toFixed(1)}px`);
    ref.current.style.setProperty("--shift-y", `${(y * 10).toFixed(1)}px`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--tilt-x", "0deg");
    ref.current?.style.setProperty("--tilt-y", "0deg");
    ref.current?.style.setProperty("--shift-x", "0px");
    ref.current?.style.setProperty("--shift-y", "0px");
  };

  return (
    <div
      ref={ref}
      className={`monster-portrait ${paused ? "is-paused" : ""}`}
      data-aura={aura}
      style={{ "--portrait-size": `${size}px` } as CSSProperties}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {embers ? <EmberField aura={aura} /> : null}
      <div className="monster-portrait-halo" aria-hidden="true" />
      <div className="monster-portrait-art">
        {rel ? (
          <img src={imgUrl(rel)} alt={name} width={size} height={size} decoding="async" />
        ) : (
          <span role="img" aria-label={name} className="monster-portrait-fallback">
            <CrestFallback size={size * 0.55} />
          </span>
        )}
      </div>
    </div>
  );
}
