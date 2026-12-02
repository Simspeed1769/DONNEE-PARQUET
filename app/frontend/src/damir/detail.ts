/** Les variables détaillées de DAMIR : les types, et le croisement.
 *
 *  Le serveur envoie des composantes brutes par modalité et par colonne — une
 *  année, ou une modalité de la seconde variable. Les mesures se dérivent ici
 *  avec le même code que le reste de DAMIR. Une variable seule se lit dans
 *  l'angle « Plus de variables » du Panorama (`moreVariables.ts`) ; deux
 *  variables croisées, dans `CrossSection.tsx` — débranché le 01/12/2026.
 */

import { buildOption, type ChartSeries } from "../charts/buildOption";
import type { EChartsOption } from "../charts/EChart";
import { resolveForm, type FormOption, type Reading } from "../charts/reading";
import type { ChartTokens } from "../charts/tokens";
import { evaluate, type ExploreMeasure } from "../explore/model";
import { formatValue } from "../utils";
import type { Branch } from "../types";

export type DetailVariable = {
  key: string; label: string; group: string; ordered: boolean; note: string | null; source: string;
  options: Array<{ code: number; label: string }>;
};
export type DetailBase = {
  key: string; label: string; hint: string; default: string; years: number[];
  grand_posts: string[]; variables: DetailVariable[]; limitations: string[];
};
export type DetailMetadata = { available: boolean; bases: DetailBase[]; source: string };

export type DetailScope = {
  base: string; start_year: number; end_year: number;
  branch: Branch | null;
  grand_post: string | null; post: string | null; sub_post: string | null; service_codes: number[];
  filters: Record<string, number[]>;
};
export type DetailRequest = DetailScope & { variable: string; split: string | null };
export type DetailExtractionRequest = DetailScope & { dimensions: string[]; measures: string[]; limit: number };

type Cell = Record<string, number> | null;
type Modality = { code: string; label: string; unknown: boolean; is_other: boolean };
export type DetailView = {
  base: string; variable: string; split: string | null;
  label: string; split_label: string | null; year: number;
  columns: Modality[]; total: Cell[];
  items: Array<Modality & { cells: Cell[] }>;
  measures: ExploreMeasure[]; notes: string[];
};

export const SERVICE = "service";

/** En deçà, une ligne ou une colonne n'a pas de case à elle. */
const SHARE = 0.01;
const MAX_ROWS = 12;
/** Au-delà, les noms de colonnes ne tiennent plus sous la carte. */
const MAX_COLUMNS = 8;

/** Les colonnes d'un croisement sont des noms, pas des années : sans bascule,
 *  ECharts en tait la plupart, et l'image exportée devient illisible. */
function withColumnNames(option: EChartsOption): EChartsOption {
  const axis = option.xAxis as Record<string, any>;
  return {
    ...option,
    grid: { ...(option.grid as object), bottom: 44 },
    xAxis: { ...axis, axisLabel: { ...axis.axisLabel, interval: 0, rotate: 38, width: 150, overflow: "truncate" } },
  } as EChartsOption;
}

type Group = { label: string; isOther: boolean; indexes: number[] };

/** Ce qui pèse garde sa place ; le reste se regroupe, ou se tait s'il ne pèse
 *  rien. L'ordre du serveur est gardé : il est déjà celui des codes quand
 *  l'ordre a un sens (âge, taux), celui des poids sinon. */
function fold(labels: Array<{ label: string; is_other: boolean }>, weights: number[], limit: number) {
  const whole = weights.reduce((sum, value) => sum + value, 0);
  const heavy = new Set(labels.map((_, index) => index)
    .filter((index) => !labels[index].is_other && whole > 0 && weights[index] / whole >= SHARE)
    .sort((left, right) => weights[right] - weights[left])
    .slice(0, limit));
  const rest = labels.map((_, index) => index).filter((index) => !heavy.has(index));
  const restShare = whole ? rest.reduce((sum, index) => sum + weights[index], 0) / whole : 0;
  const groups: Group[] = [...heavy].sort((left, right) => left - right)
    .map((index) => ({ label: labels[index].label, isOther: false, indexes: [index] }));
  if (rest.length && restShare >= SHARE) groups.push({ label: "Autres modalités", isOther: true, indexes: rest });
  return { groups, hidden: rest.length && restShare < SHARE ? restShare : 0, folded: rest.length > 0 };
}

function sumCells(cells: Cell[]): Cell {
  const present = cells.filter((cell): cell is Record<string, number> => cell !== null);
  if (!present.length) return null;
  const total: Record<string, number> = {};
  present.forEach((cell) => Object.entries(cell).forEach(([key, value]) => { total[key] = (total[key] ?? 0) + value; }));
  return total;
}

const valueOf = (cell: Cell, measure: ExploreMeasure) => (cell ? evaluate(cell, measure.formula_spec) : null);
const weightOf = (cell: Cell) => Math.abs(cell?.rem ?? 0);
const percent = (part: number | null, whole: number | null) =>
  part === null || !whole ? null : 100 * part / whole;

export type CrossInput = {
  base: DetailBase;
  view: DetailView;
  measure: ExploreMeasure;
  form: string | undefined;
  tokens: ChartTokens;
};

/** Deux variables croisées sur une année : une carte de chaleur, en parts de
 *  chaque ligne quand la mesure s'additionne. */
export function crossReading({ base, view, measure, form: asked, tokens }: CrossInput): Reading {
  const { kind, label: measureLabel, unit_label: unitLabel, additive } = measure;
  const offered: FormOption[] = [
    // Les parts d'abord : en montants, une seule case écrase l'échelle.
    ...(additive ? [{ key: "row", label: "Parts par ligne" }] : []),
    { key: "heatmap", label: kind === "money" ? "Montants" : "Valeurs" },
  ];
  const form = resolveForm(offered, asked);
  const share = form === "row";
  const shownKind = share ? "percent" : kind;

  const rowWeights = view.items.map((item) => item.cells.reduce((sum, cell) => sum + weightOf(cell), 0));
  const columnWeights = view.columns.map((_, column) =>
    view.items.reduce((sum, item) => sum + weightOf(item.cells[column]), 0));
  const rows = fold(view.items, rowWeights, MAX_ROWS);
  const columns = fold(view.columns, columnWeights, MAX_COLUMNS);
  const allColumns = view.columns.map((_, index) => index);
  const cellOf = (row: Group, columnIndexes: number[]) =>
    sumCells(row.indexes.flatMap((item) => columnIndexes.map((column) => view.items[item].cells[column])));

  const series: ChartSeries[] = rows.groups.map((row, index) => {
    const values = columns.groups.map((column) => valueOf(cellOf(row, column.indexes), measure));
    // Le tout d'une ligne compte aussi les colonnes trop légères pour être dessinées.
    const whole = valueOf(cellOf(row, allColumns), measure);
    return {
      key: row.label, label: row.label, isOther: row.isOther, colorIndex: index,
      values: share ? values.map((value) => percent(value, whole)) : values,
    };
  });
  const hidden = rows.hidden + columns.hidden;
  const title = `${measureLabel}${share ? ", en parts de chaque ligne" : ""} · ${view.label} × ${view.split_label}, ${view.year}`;
  const caveats = [
    ...base.limitations, ...view.notes, ...(measure.caveat ? [measure.caveat] : []),
    ...(rows.folded || columns.folded
      ? [`Les modalités qui pèsent moins de 1 % du montant remboursé sont réunies dans « Autres modalités »${hidden
        ? ` ou, pesant ensemble ${formatValue(100 * hidden, "percent")}, ne sont pas dessinées` : ""} ; le détail est dans « Voir les valeurs ».`]
      : []),
    ...(share ? ["Chaque ligne fait 100 % : les couleurs se comparent d’une ligne à l’autre, pas les montants."] : []),
  ];
  return {
    key: "cross", nav: "Croisement", title, caveats, forms: offered, form,
    option: series.length ? withColumnNames(buildOption({
      form: "heatmap", categories: columns.groups.map((item) => item.label),
      // La carte de chaleur se dessine de bas en haut : la première ligne en tête.
      series: [...series].reverse(),
      kind: shownKind, unitLabel: share ? "% de la ligne" : unitLabel, tokens, directLabels: false,
    })) : null,
    // Le tableau garde tout ce que le serveur a renvoyé.
    table: {
      columns: [view.label, ...view.columns.map((item) => item.label)],
      rows: view.items.map((item) => [item.label, ...item.cells.map((cell) => formatValue(valueOf(cell, measure), kind))]),
    },
    ariaLabel: title, height: Math.max(360, 180 + series.length * 34),
    empty: series.length ? null : "Aucune donnée sur ce périmètre.",
    xTitle: view.split_label ?? "",
  };
}
