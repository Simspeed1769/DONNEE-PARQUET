/** Comparer, pour les arrêts de travail : plusieurs modalités d'un même axe.
 *
 *  On choisit d'abord **selon quoi** comparer, puis les modalités — les axes
 *  n'étant jamais croisés à la source, deux axes ne se mêlent pas dans une même
 *  comparaison. « Risque » est le seul axe qui n'est pas publié comme tel : il
 *  met en regard les totaux des quatre risques.
 *
 *  Chaque série peut porter son propre risque, et sa population là où la source
 *  la publie. Une combinaison non publiée n'est pas devinée : la série est vide
 *  et l'écran le dit.
 */

import { buildCompareReading } from "../charts/compareReading";
import type { ChartSeries } from "../charts/buildOption";
import type { Reading } from "../charts/reading";
import type { ChartTokens } from "../charts/tokens";
import type { RailOption, ScopeField, SeriesEntry, SeriesScope } from "../components/SeriesRail";
import type { ArretsAxis, ArretsChoice, ArretsMeasure, ArretsMetadata, ArretsOverview } from "./model";

export type CompareAxis = ArretsAxis | "risque";

export const MAX_COMPARED = 8;
/** Les axes que la source publie aussi pour les femmes et pour les hommes. */
const SEXED_AXES: CompareAxis[] = ["duree", "age", "risque"];
const UNKNOWN = "inconnu";

export const overviewKey = (risk: string, population: string) => `${risk}|${population}`;

/** Le risque et la population d'une série : les siens, sinon ceux de l'écran. */
export function scopeOf(entry: SeriesEntry, base: SeriesScope, axis: CompareAxis) {
  const scope = entry.scope ?? base;
  return {
    risk: axis === "risque" ? entry.code : scope.risk ?? base.risk,
    population: SEXED_AXES.includes(axis) ? scope.population ?? "ensemble" : "ensemble",
  };
}

export function scopeFields(metadata: ArretsMetadata, axis: CompareAxis): ScopeField[] {
  return [
    ...(axis === "risque" ? [] : [{
      key: "risk", label: "Risque",
      options: metadata.risks.map((item) => ({ value: item.key, label: item.label })),
    }]),
    ...(SEXED_AXES.includes(axis) ? [{
      key: "population", label: "Population (maladie seulement)",
      options: metadata.populations.map((item) => ({ value: item.code, label: item.label })),
    }] : []),
  ];
}

/** Le catalogue, dans l'ordre de la source pour ce qui est ordonné — durées,
 *  âges — et par montant pour le reste. */
export function compareCatalogue(
  metadata: ArretsMetadata, overview: ArretsOverview | undefined, axis: CompareAxis,
): RailOption[] {
  if (axis === "risque") {
    return metadata.risks.map((item) => ({ code: item.key, label: item.label, group: "Risque" }));
  }
  const block = overview?.axes[axis];
  if (!block) return [];
  const last = block.total.montant.length - 1;
  const group = metadata.axes.find((item) => item.key === axis)?.label ?? "";
  const options = block.items.filter((item) => item.code !== UNKNOWN).map((item) => ({
    code: item.code, label: item.label, group, weight: item.values.montant[last],
  }));
  return axis === "duree" || axis === "age"
    ? options
    : options.sort((left, right) => (right.weight ?? 0) - (left.weight ?? 0));
}

/** À l'ouverture : les plus lourdes pour ce qui se classe, les plus longues
 *  pour les durées — c'est d'elles qu'on vient parler —, les premières sinon. */
export function openingSelection(catalogue: RailOption[], axis: CompareAxis, howMany: number): SeriesEntry[] {
  const kept = axis === "duree" ? catalogue.slice(-howMany) : catalogue.slice(0, howMany);
  return kept.map((item) => ({ code: item.code }));
}

/** La mesure effectivement lue : une part suppose un total qu'on répartit, et
 *  l'axe « Risque » n'en a pas. */
export function comparedMeasure(metadata: ArretsMetadata, choice: ArretsChoice, axis: CompareAxis) {
  const share = choice === "part" && axis !== "risque";
  const key = choice === "part" ? "montant" : choice;
  return { share, spec: metadata.measures.find((item) => item.key === key) as ArretsMeasure };
}

export function seriesValues(
  overview: ArretsOverview | undefined, axis: CompareAxis, code: string, spec: ArretsMeasure, share: boolean,
): Array<number | null> {
  if (!overview) return [];
  const empty = overview.years.map(() => null);
  if (axis === "risque") return overview.axes.age?.total[spec.key] ?? empty;
  const block = overview.axes[axis];
  const item = block?.items.find((candidate) => candidate.code === code);
  if (!block || !item) return empty;
  if (!share) return item.values[spec.key];
  return item.values[spec.key].map((value, index) => {
    const whole = block.total.montant[index];
    return value === null || !whole ? null : 100 * value / whole;
  });
}

/** Les modalités d'un axe composent-elles un tout pour cette mesure ? Les
 *  risques, oui, sauf la maladie et le temps partiel thérapeutique ensemble :
 *  la première contient déjà le second. */
export function isAdditive(axis: CompareAxis, spec: ArretsMeasure, share: boolean, entries: SeriesEntry[]): boolean {
  if (share) return false;
  if (axis !== "risque") return spec.additive_axes.includes(axis);
  const codes = entries.map((entry) => entry.code);
  return spec.additive_axes.includes("duree")
    && !(codes.includes("maladie") && codes.includes("tpt"));
}

export type ArretsCompareInput = {
  metadata: ArretsMetadata;
  axis: CompareAxis;
  measure: ArretsChoice;
  entries: SeriesEntry[];
  names: string[];
  values: Array<Array<number | null>>;
  /** Le total publié du périmètre commun, pour le reste ; absent, pas de reste. */
  total: Array<number | null> | null;
  years: number[];
  mixed: boolean;
  view: string;
  scopeLabel: string;
  tokens: ChartTokens;
  caveats: string[];
};

export function buildArretsCompare(input: ArretsCompareInput): Reading {
  const { metadata, axis, measure, entries, names, values, total, years, mixed, view, scopeLabel, tokens, caveats } = input;
  const { share, spec } = comparedMeasure(metadata, measure, axis);
  const published = values.filter((list) => list.some((value) => value !== null));
  // Les années communes aux séries publiées : une série entièrement absente est
  // dite à part, elle ne vide pas la comparaison des autres.
  const kept = years.map((year, index) => ({ year, index }))
    .filter(({ index }) => published.length > 0 && published.every((list) => list[index] !== null));
  const series: ChartSeries[] = entries.map((entry, position) => ({
    key: `${position}-${entry.code}`, label: names[position], isOther: false, colorIndex: position,
    values: kept.map(({ index }) => values[position][index] ?? null),
  })).filter((item) => item.values.some((value) => value !== null));
  if (total && series.length) {
    series.push({
      key: "reste", label: "Reste du périmètre", isOther: true, colorIndex: series.length,
      values: kept.map(({ index }, row) => {
        const whole = total[index];
        const parts = series.map((item) => item.values[row]);
        if (whole === null || whole === undefined || parts.some((value) => value === null)) return null;
        return Math.max(0, whole - parts.reduce<number>((sum, value) => sum + (value ?? 0), 0));
      }),
    });
  }
  const axisLabel = axis === "risque" ? "Risque" : metadata.axes.find((item) => item.key === axis)?.label ?? "";
  return buildCompareReading({
    periods: kept.map((item) => item.year),
    series,
    additive: isAdditive(axis, spec, share, entries),
    mixed,
    kind: share ? "percent" : spec.kind === "days" ? "quantity" : spec.kind,
    unitLabel: share ? "% du montant versé" : spec.unit,
    measureLabel: share ? "Part du montant versé" : spec.label,
    tokens, view,
    nounPlural: "séries",
    periodTitle: "Année",
    seriesTitle: axisLabel,
    scopeLabel,
    caveats,
  });
}
