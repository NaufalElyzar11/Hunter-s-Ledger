import type { CalcReferenceResponse } from "./api";

export interface CalcInput {
  multiplier: number;
  attackDisplay: number;
  baseAffinity: number;
  levels: Record<string, number>;
  conditions: Record<string, boolean>;
  extraTrueRaw: number;
}

export interface CalcLine {
  source: string;
  attack: number;
  affinity: number;
}

export interface CalcResult {
  trueRaw: number;
  bonusRaw: number;
  totalTrueRaw: number;
  affinityRaw: number;
  affinity: number;
  overCap: number;
  critBonusPct: number;
  critMultiplier: number;
  effectiveRaw: number;
  effectiveDisplay: number;
  lines: CalcLine[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Effective Raw = (True Raw + bonus raw) x (1 + crit damage x Affinity), with a 25% penalty for negative
 * Affinity (formula: Fextralife "Damage Type" and "Affinity"). True Raw = displayed Attack / class multiplier.
 */
export function computeCalc(ref: CalcReferenceResponse, input: CalcInput): CalcResult {
  const trueRaw = Math.floor(input.attackDisplay / input.multiplier + 1e-9);
  const lines: CalcLine[] = [{ source: "Senjata", attack: 0, affinity: input.baseAffinity }];
  let critBonusPct = ref.crit.positive_bonus_pct;

  for (const skill of ref.skills) {
    const lv = input.levels[skill.name] ?? 0;
    if (lv <= 0) continue;
    const row = skill.levels.find((l) => l.level === Math.min(lv, skill.max_level));
    if (!row) continue;
    if (row.crit_bonus !== null) {
      critBonusPct = row.crit_bonus;
      continue;
    }
    if (skill.condition === "weak") {
      if (input.conditions.weak && row.affinity) lines.push({ source: `${skill.name} Lv ${lv} (weak spot)`, attack: 0, affinity: row.affinity });
      if (input.conditions.wound && row.affinity_wound)
        lines.push({ source: `${skill.name} Lv ${lv} (bagian terluka)`, attack: 0, affinity: row.affinity_wound });
      continue;
    }
    const active = skill.condition === "always" || input.conditions[skill.condition];
    if (active && (row.attack || row.affinity)) {
      lines.push({ source: `${skill.name} Lv ${lv}`, attack: row.attack, affinity: row.affinity });
    }
  }
  if (input.extraTrueRaw) lines.push({ source: "Bonus raw lain", attack: input.extraTrueRaw, affinity: 0 });

  const bonusRaw = lines.reduce((a, l) => a + l.attack, 0);
  const affinityRaw = lines.reduce((a, l) => a + l.affinity, 0);
  const affinity = clamp(affinityRaw, -100, 100);
  const overCap = Math.max(0, affinityRaw - 100);
  const totalTrueRaw = trueRaw + bonusRaw;
  const critMultiplier =
    affinity >= 0 ? 1 + (critBonusPct / 100) * (affinity / 100) : 1 + (ref.crit.negative_penalty_pct / 100) * (affinity / 100);
  const effectiveRaw = totalTrueRaw * critMultiplier;
  return {
    trueRaw,
    bonusRaw,
    totalTrueRaw,
    affinityRaw,
    affinity,
    overCap,
    critBonusPct,
    critMultiplier,
    effectiveRaw,
    effectiveDisplay: effectiveRaw * input.multiplier,
    lines,
  };
}
