import type { WeaponSharpness } from "../lib/api";

const TIERS = [
  { key: "red", label: "Merah", color: "#C63E36" },
  { key: "orange", label: "Oranye", color: "#D97B30" },
  { key: "yellow", label: "Kuning", color: "#E0BC44" },
  { key: "green", label: "Hijau", color: "#57B85B" },
  { key: "blue", label: "Biru", color: "#4E8FE8" },
  { key: "white", label: "Putih", color: "#F1ECE2" },
  { key: "purple", label: "Ungu", color: "#B87BF2" },
] as const;

type TierKey = (typeof TIERS)[number]["key"];

/** Derives Handicraft +0 sharpness by peeling 50 units from the top of the Handicraft +5 profile. */
function deriveBaseSharpness(s: WeaponSharpness): Record<TierKey, number> {
  const out: Record<TierKey, number> = {
    red: s.red,
    orange: s.orange,
    yellow: s.yellow,
    green: s.green,
    blue: s.blue,
    white: s.white,
    purple: s.purple,
  };
  if (s.maxed === 1) return out;
  let rem = 50;
  for (let i = TIERS.length - 1; i >= 0 && rem > 0; i--) {
    const k = TIERS[i].key;
    const cut = Math.min(out[k], rem);
    out[k] -= cut;
    rem -= cut;
  }
  return out;
}

function topTierLabel(values: Record<TierKey, number>): string {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (values[TIERS[i].key] > 0) return TIERS[i].label;
  }
  return "-";
}

function SharpnessTrack({
  values,
  maxTotal,
}: {
  values: Record<TierKey, number>;
  maxTotal: number;
}) {
  return (
    <span className="sharpness-track" aria-hidden="true">
      {TIERS.map((tier) => {
        const amt = values[tier.key];
        if (amt <= 0) return null;
        return (
          <span
            key={tier.key}
            className="sharpness-seg"
            style={{
              width: `${(amt / maxTotal) * 100}%`,
              backgroundColor: tier.color,
            }}
          />
        );
      })}
    </span>
  );
}

/** Visual melee sharpness gauge comparing base sharpness against Handicraft +5. */
export function SharpnessBar({
  sharpness,
  compact = false,
}: {
  sharpness: WeaponSharpness;
  compact?: boolean;
}) {
  const plusFive: Record<TierKey, number> = {
    red: sharpness.red,
    orange: sharpness.orange,
    yellow: sharpness.yellow,
    green: sharpness.green,
    blue: sharpness.blue,
    white: sharpness.white,
    purple: sharpness.purple,
  };
  const base = deriveBaseSharpness(sharpness);
  const fullTotal = TIERS.reduce((sum, t) => sum + plusFive[t.key], 0);
  const maxTotal = Math.max(400, fullTotal);
  const baseTop = topTierLabel(base);
  const plusTop = topTierLabel(plusFive);
  const isMaxed = sharpness.maxed === 1;

  const ariaLabel = isMaxed
    ? `Sharpness maksimal alami ${baseTop}`
    : `Sharpness dasar ${baseTop}, dengan Handicraft +5 mencapai ${plusTop}`;

  if (compact) {
    return (
      <span className="sharpness-compact" title={ariaLabel} aria-label={ariaLabel}>
        <SharpnessTrack values={base} maxTotal={maxTotal} />
        <span className="sharpness-tier-text">
          {isMaxed || baseTop === plusTop ? baseTop : `${baseTop}->${plusTop}`}
        </span>
      </span>
    );
  }

  return (
    <div className="sharpness-panel" role="group" aria-label={ariaLabel}>
      <div className="sharpness-row">
        <span className="sharpness-label">Dasar</span>
        <SharpnessTrack values={base} maxTotal={maxTotal} />
        <span className="sharpness-tier-text">{baseTop}</span>
      </div>
      {!isMaxed ? (
        <div className="sharpness-row">
          <span className="sharpness-label">+5 HC</span>
          <SharpnessTrack values={plusFive} maxTotal={maxTotal} />
          <span className="sharpness-tier-text">{plusTop}</span>
        </div>
      ) : (
        <p className="muted sharpness-note">Bar penuh alami (tidak terpengaruh Handicraft).</p>
      )}
    </div>
  );
}
