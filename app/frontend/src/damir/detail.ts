/** Les variables détaillées de DAMIR : le modèle.
 *
 *  Le serveur envoie des composantes brutes par modalité et par colonne — une
 *  année, ou une modalité de la seconde variable. Les mesures se dérivent ici
 *  avec le même code que le reste de DAMIR, et les formes licites aussi : une
 *  part n'est offerte que sur une mesure additive, une carte que sur une région.
 */

import { buildOption, type ChartForm, type ChartSeries } from "../charts/buildOption";
import type { EChartsOption } from "../charts/EChart";
import { mapOption } from "../charts/mapOption";
import { resolveForm, type FormOption, type Reading } from "../charts/reading";
import { paletteColor, type ChartTokens } from "../charts/tokens";
import { evaluate, type ExploreMeasure } from "../explore/model";
import { formatValue } from "../utils";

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
export type DetailReadingKey = "split" | "evolution" | "cross";

const CHART_HEIGHT = 430;
const MAP_HEIGHT = 520;
/** La palette ne distingue pas plus de séries. */
const CURVES = 8;
const MAX_SLICES = 8;
const REGION_VARIABLES = ["region", "org_reg", "exe_reg", "pre_reg", "etp_reg", "ete_reg"];

const valueOf = (cell: Cell, measure: ExploreMeasure) => (cell ? evaluate(cell, measure.formula_spec) : null);

/** Les mesures que ce périmètre permet de lire. Une mesure refusée n'est pas
 *  grisée : elle n'est pas proposée. */
export function offeredMeasures(view: DetailView | null): ExploreMeasure[] {
  return (view?.measures ?? []).filter((item) => !item.unavailable_reason);
}

export type DetailInput = {
  base: DetailBase;
  view: DetailView | null;
  cross: DetailView | null;
  measure: ExploreMeasure | null;
  year: number;
  mapReady: boolean;
  mapError: string | null;
  tokens: ChartTokens;
  forms: Partial<Record<DetailReadingKey, string>>;
};

export function offeredReadings(cross: boolean): FormOption[] {
  return [
    { key: "split", label: "Répartition" },
    { key: "evolution", label: "Évolution" },
    ...(cross ? [{ key: "cross", label: "Croisement" }] : []),
  ];
}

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

const percent = (part: number | null, whole: number | null) =>
  part === null || !whole ? null : 100 * part / whole;

export function buildDetailReading(input: DetailInput, key: DetailReadingKey): Reading | null {
  const { base, view, cross, measure, year, mapReady, mapError, tokens, forms } = input;
  if (!view || !measure) return null;
  const { kind, label: measureLabel, unit_label: unitLabel, additive } = measure;
  const caveats = [...base.limitations, ...view.notes, ...(measure.caveat ? [measure.caveat] : [])];
  const empty = "Aucune donnée sur ce périmètre.";

  if (key === "cross") {
    if (!cross) return null;
    const offered: FormOption[] = [
      // Les parts d'abord : en montants, une seule case écrase l'échelle.
      ...(additive ? [{ key: "row", label: "Parts par ligne" }] : []),
      { key: "heatmap", label: kind === "money" ? "Montants" : "Valeurs" },
    ];
    const form = resolveForm(offered, forms.cross);
    const share = form === "row";
    const shownKind = share ? "percent" : kind;
    const series: ChartSeries[] = cross.items.map((item, index) => {
      const values = item.cells.map((cell) => valueOf(cell, measure));
      const whole = values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      return {
        key: item.code, label: item.label, isOther: item.is_other, colorIndex: index,
        values: share ? values.map((value) => percent(value, whole)) : values,
      };
    });
    const title = `${share ? `Part de ${measureLabel.toLocaleLowerCase("fr-FR")}` : measureLabel} · ${view.label} × ${cross.split_label}, ${cross.year}`;
    return {
      key, nav: "Croisement", title,
      caveats: [...caveats, ...cross.notes.filter((note) => !view.notes.includes(note)),
        ...(share ? ["Chaque ligne fait 100 % : les couleurs se comparent d’une ligne à l’autre, pas les montants."] : [])],
      forms: offered, form,
      option: series.length ? withColumnNames(buildOption({
        form: "heatmap", categories: cross.columns.map((item) => item.label),
        // La carte de chaleur se dessine de bas en haut : la plus lourde en tête.
        series: [...series].reverse(),
        kind: shownKind, unitLabel: share ? "% de la ligne" : unitLabel, tokens, directLabels: false,
      })) : null,
      table: {
        columns: [view.label, ...cross.columns.map((item) => item.label)],
        rows: series.map((serie) => [serie.label, ...serie.values.map((value) => formatValue(value, shownKind))]),
      },
      ariaLabel: title, height: Math.max(CHART_HEIGHT, 220 + series.length * 28),
      empty: series.length ? null : empty, xTitle: cross.split_label ?? "",
    };
  }

  if (key === "evolution") {
    const offered: FormOption[] = [{ key: "line", label: "Courbes" }, { key: "heatmap", label: "Carte de chaleur" }];
    const form = resolveForm(offered, forms.evolution);
    const kept = view.items.filter((item) => !item.is_other);
    // Les plus lourdes d'abord, quel que soit l'ordre d'affichage.
    const weight = (item: (typeof kept)[number]) => item.cells.reduce((sum, cell) => sum + Math.abs(cell?.rem ?? 0), 0);
    const heaviest = [...kept].sort((left, right) => weight(right) - weight(left)).slice(0, form === "line" ? CURVES : 20);
    const series: ChartSeries[] = heaviest.map((item, index) => ({
      key: item.code, label: item.label, isOther: false, colorIndex: index,
      values: item.cells.map((cell) => valueOf(cell, measure)),
    }));
    const years = view.columns.map((item) => Number(item.code));
    const title = `${measureLabel} · ${view.label.toLocaleLowerCase("fr-FR")}, ${years[0]}–${years.at(-1)}`;
    return {
      key, nav: "Évolution", title,
      caveats: [...caveats, ...(view.items.length > heaviest.length
        ? [`Les ${heaviest.length} modalités les plus lourdes sur ${view.items.length} ; la répartition les porte toutes.`] : [])],
      forms: offered, form,
      option: series.length ? buildOption({
        form: form as ChartForm, categories: years, series: form === "heatmap" ? [...series].reverse() : series, kind, unitLabel, tokens,
        directLabels: series.length <= 6, xTitle: "Année de soins",
      }) : null,
      table: {
        columns: ["Année", ...series.map((item) => item.label)],
        rows: years.map((item, index) => [String(item), ...series.map((serie) => formatValue(serie.values[index], kind))]),
      },
      ariaLabel: title, height: form === "heatmap" ? Math.max(CHART_HEIGHT, 130 + series.length * 26) : CHART_HEIGHT,
      empty: series.length ? null : empty, xTitle: "Année de soins",
      ...(form === "line" ? {
        legend: series.map((item, index) => ({ key: item.key, label: item.label, color: paletteColor(tokens, index, series.length, false) })),
      } : {}),
    };
  }

  const at = view.columns.findIndex((item) => Number(item.code) === year);
  const total = at < 0 ? null : valueOf(view.total[at], measure);
  const ordered = base.variables.find((item) => item.key === view.variable)?.ordered ?? false;
  const rows = view.items
    .map((item) => ({ ...item, value: at < 0 ? null : valueOf(item.cells[at], measure) }))
    .filter((item) => item.value !== null);
  const regional = REGION_VARIABLES.includes(view.variable);
  const positive = rows.every((item) => (item.value ?? 0) >= 0);
  const offered: FormOption[] = [
    ...(ordered ? [{ key: "bar", label: "Barres" }, { key: "rank", label: "Classement" }] : [{ key: "rank", label: "Classement" }]),
    ...(regional ? [{ key: "map", label: "Carte" }] : []),
    ...(additive && positive && rows.length >= 2 && rows.length <= MAX_SLICES ? [{ key: "pie", label: "Camembert" }] : []),
  ];
  const form = resolveForm(offered, forms.split);
  const rem = (cell: Cell) => cell?.rem ?? 0;
  const whole = at < 0 ? 0 : rem(view.total[at]);
  const unknown = at < 0 ? 0 : view.items.filter((item) => item.unknown).reduce((sum, item) => sum + rem(item.cells[at]), 0);
  const notes = [
    ...caveats,
    ...(whole && Math.abs(unknown / whole) >= 0.0005
      ? [`Modalité inconnue ou non renseignée : ${formatValue(100 * unknown / whole, "percent")} du montant remboursé en ${year}.`] : []),
    ...(form === "map" ? ["L’outre-mer est hors du cadrage métropolitain ; la Corse est comptée avec la Provence-Alpes-Côte d’Azur. Un total suit d’abord la taille de la région."] : []),
  ];
  const title = `${measureLabel} · ${view.label.toLocaleLowerCase("fr-FR")}, ${year}`;
  const table = {
    columns: [view.label, measureLabel, ...(additive ? ["Part du total"] : [])],
    rows: rows.map((item) => [item.label, formatValue(item.value, kind),
      ...(additive ? [formatValue(percent(item.value, total), "percent")] : [])]),
  };
  const common = { key, nav: "Répartition", title, caveats: notes, forms: offered, form, table, ariaLabel: title, xTitle: view.label };
  if (form === "map") {
    const drawn = rows.filter((item) => !item.unknown && Number(item.code) >= 11);
    return {
      ...common,
      option: mapReady && drawn.length ? mapOption({
        rows: drawn.map((item) => ({ code: item.code, label: item.label, value: item.value as number })),
        highlighted: null, kind, tokens,
      }) : null,
      height: MAP_HEIGHT, empty: !drawn.length ? empty : mapReady ? null : mapError,
    };
  }
  const pie = form === "pie";
  const series: ChartSeries[] = pie
    ? rows.map((item, index) => ({ key: item.code, label: item.label, isOther: item.unknown || item.is_other, colorIndex: index, values: [item.value] }))
    : [{ key: "value", label: measureLabel, isOther: false, colorIndex: 0, values: rows.map((item) => item.value) }];
  return {
    ...common,
    option: rows.length ? buildOption({
      form: form as ChartForm, categories: pie ? [String(year)] : rows.map((item) => item.label), series,
      kind, unitLabel, tokens, directLabels: false, rankBy: "category", xTitle: pie ? undefined : view.label,
    }) : null,
    height: form === "rank" ? Math.max(CHART_HEIGHT, 80 + rows.length * 26) : CHART_HEIGHT,
    empty: rows.length ? null : empty,
  };
}

export function detailHighlights(view: DetailView | null, measure: ExploreMeasure | null, year: number) {
  if (!view || !measure) return [];
  const at = view.columns.findIndex((item) => Number(item.code) === year);
  if (at < 0) return [];
  const now = valueOf(view.total[at], measure);
  const before = at > 0 ? valueOf(view.total[at - 1], measure) : null;
  return [
    { key: "level", label: `${measure.label} · ${year}`, value: formatValue(now, measure.kind) },
    ...(now !== null && before && measure.kind !== "percent"
      ? [{ key: "change", label: `par rapport à ${year - 1}`, value: formatValue(100 * (now / before - 1), "percent", true) }] : []),
  ];
}
