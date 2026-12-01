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
  /** Les dépassements des mêmes lignes : prix facturé = base + dépassement. */
  kept_overrun: number;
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

/** Ce que deviennent 100 € facturés : prix = base de remboursement + dépassement.
 *  La Sécu paie le taux de la base, le ticket modérateur en est le reste, le
 *  dépassement ne bouge pas. Arrondi à l'euro, le total fait toujours 100. */
export function perHundred(base: number, overrun: number, rate: number) {
  const price = base + Math.max(0, overrun);
  const share = price > 0 ? base / price : 1;
  const overrunPart = Math.round(100 * (1 - share));
  const secu = Math.round(rate * share);
  return { secu, copay: 100 - overrunPart - secu, overrun: overrunPart };
}

/** Les tranches d'âge du cube : moins de 20 ans, puis par dizaine, 80 et plus. */
const bandOf = (age: number) => (age < 20 ? "0" : String(Math.min(80, Math.floor(age / 10) * 10)));

/** Une structure de portefeuille collée depuis un tableur : une ligne par âge
 *  ou par tranche, l'âge (ou le début de tranche) d'abord, l'effectif en
 *  dernier. Les âges fins s'additionnent dans leur tranche ; les lignes sans
 *  nombre (en-têtes) sont ignorées. */
export function parsePortfolio(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  text.split(/\r?\n/).forEach((line) => {
    const separator = /[\t;]/.test(line) ? /[\t;]/ : /,/;
    const cells = line.split(separator).map((cell) => cell.trim()).filter(Boolean);
    if (cells.length < 2) return;
    const age = cells[0].match(/\d+/);
    const count = Number(cells[cells.length - 1].replace(/[\s  ]/g, "").replace(",", "."));
    if (!age || !Number.isFinite(count) || count <= 0) return;
    const band = bandOf(Number(age[0]));
    counts[band] = (counts[band] ?? 0) + Math.round(count);
  });
  return counts;
}

/** Un scénario gardé pour la comparaison côte à côte. */
export type Scenario = { scope: string; transfer: number; base: number; overrun: number; current: number; target: number };
