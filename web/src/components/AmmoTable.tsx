import type { RangedProfile } from "../lib/api";

export const AMMO_LABEL: Record<string, string> = {
  normal: "Normal",
  pierce: "Pierce",
  spread: "Spread",
  sticky: "Sticky",
  cluster: "Cluster",
  recover: "Recover",
  poison: "Poison",
  paralysis: "Paralysis",
  sleep: "Sleep",
  exhaust: "Exhaust",
  flaming: "Flaming",
  water: "Water",
  freeze: "Freeze",
  thunder: "Thunder",
  dragon: "Dragon",
  slicing: "Slicing",
  wyvern: "Wyvern",
  demon: "Demon",
  armor: "Armor",
  tranq: "Tranq",
};

export const COATING_LABEL: Record<string, string> = {
  close: "Close Range",
  power: "Power",
  paralysis: "Paralysis",
  poison: "Poison",
  sleep: "Sleep",
  blast: "Blast",
};

const RELOAD_LABEL: Record<string, string> = {
  fast: "Cepat",
  normal: "Normal",
  slow: "Lambat",
  "very slow": "Sangat lambat",
};

export function ammoName(ammo: string, level: number): string {
  const label = AMMO_LABEL[ammo] ?? ammo;
  // Elemental, special, and single-level ammo have no level number in game.
  const leveled = ["normal", "pierce", "spread", "sticky", "cluster", "recover", "poison", "paralysis", "sleep", "exhaust"];
  return leveled.includes(ammo) ? `${label} ${level}` : label;
}

export function reloadLabel(r: string | null): string {
  if (!r) return "-";
  return RELOAD_LABEL[r] ?? r;
}

export function recoilLabel(r: number | null): string {
  return r !== null && r > 0 ? String(r) : "-";
}

export function AmmoTable({
  ranged,
  focus,
}: {
  ranged: RangedProfile;
  focus?: { ammo: string; level: number } | null;
}) {
  if (ranged.kind === "bow") {
    return (
      <p style={{ margin: 0, fontSize: "var(--text-sm)" }}>
        Coating yang bisa dipakai:{" "}
        {ranged.coatings.length ? ranged.coatings.map((c) => COATING_LABEL[c] ?? c).join(", ") : "tidak ada data"}
      </p>
    );
  }
  return (
    <div className="stack-sm" style={{ gap: "0.4rem" }}>
      <p className="step-detail" style={{ margin: 0 }}>
        Deviation {ranged.deviation ?? "-"} · Special Ammo {ranged.special_ammo ?? "-"}
      </p>
      <div className="table-wrap">
        <table className="data-table ammo-table">
          <thead>
            <tr>
              <th scope="col">Ammo</th>
              <th scope="col">Clip</th>
              <th scope="col">Rapid Fire</th>
              <th scope="col">Recoil</th>
              <th scope="col">Reload</th>
            </tr>
          </thead>
          <tbody>
            {ranged.ammo.map((a) => {
              const isFocus = focus && focus.ammo === a.ammo && focus.level === a.level;
              return (
                <tr key={`${a.ammo}-${a.level}`} className={isFocus ? "ammo-focus" : undefined}>
                  <td>
                    {ammoName(a.ammo, a.level)}
                    {isFocus ? <span className="badge" style={{ marginLeft: "0.4rem" }}>Utama</span> : null}
                  </td>
                  <td className="mono">{a.clip}</td>
                  <td>{a.rapid ? "Ya" : "-"}</td>
                  <td className="mono">{recoilLabel(a.recoil)}</td>
                  <td>{reloadLabel(a.reload)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
