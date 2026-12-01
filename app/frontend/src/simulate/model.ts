/** Simuler une réforme : le modèle.
 *
 *  Le serveur renvoie des **bases de remboursement** ; le transfert s'en déduit
 *  ici, en une multiplication, pour que le curseur du nouveau taux réponde sans
 *  rien redemander : transfert = base × (taux actuel − nouveau taux) / 100.
 */

export type SimulationRequest = {
  perimeter: string;
  grand_post: string | null;
  post: string | null;
  sub_post: string | null;
  current_rate: number | null;
  year: number | null;
  contracts_only: boolean;
  exclude_zero_charge: boolean;
};

export type BreakdownRow = {
  code: string; label: string; base: number; unknown: boolean; population: number | null;
};
export type BreakdownKey = "age" | "sexe" | "region" | "family";

export type Simulation = {
  perimeter: string;
  label: string;
  presets: Array<{ key: string; label: string; detail: string; rate: number; proposed: number; has_zero_charge: boolean }>;
  years: number[];
  year: number;
  rates: Array<{ rate: number; base: number }>;
  current_rate: number;
  proposed_rate: number;
  /** Toute la base au taux actuel. */
  base: number;
  /** Ce qui reste après les exclusions demandées. */
  kept_base: number;
  reimbursed: number;
  excluded: { c2s: number; local_regime: number; zero_charge: number | null };
  reference: { value: number; label: string; source: string } | null;
  breakdowns: Record<BreakdownKey, BreakdownRow[]>;
  caveats: string[];
  population_note: string;
};

export const BREAKDOWNS: Array<{ key: BreakdownKey; label: string }> = [
  { key: "age", label: "Âge" },
  { key: "sexe", label: "Sexe" },
  { key: "region", label: "Région" },
  { key: "family", label: "Type de soin" },
];

/** Les tranches d'âge du portefeuille : celles du cube, hors âge inconnu. */
export const AGE_BANDS = ["0", "20", "30", "40", "50", "60", "70", "80"];

export const transferOf = (base: number, current: number, proposed: number) => base * (current - proposed) / 100;

/** Ce qu'un portefeuille paierait : chaque assuré reçoit la moyenne nationale
 *  par habitant de sa tranche d'âge. */
export function portfolioCost(rows: BreakdownRow[], counts: Record<string, number>, delta: number) {
  let total = 0;
  let people = 0;
  rows.forEach((row) => {
    const count = counts[row.code] ?? 0;
    if (!count || !row.population) return;
    total += count * row.base * delta / 100 / row.population;
    people += count;
  });
  return { total, people };
}
