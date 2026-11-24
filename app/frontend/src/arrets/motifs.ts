/** Motifs et prescripteurs : les indemnités journalières vues par DAMIR.
 *
 *  Autre source, autre champ que le Panorama : rien ici ne s'additionne ni ne se
 *  compare à lui. En revanche tout se croise — c'est ce que DAMIR apporte.
 *
 *  Les deux mesures publiées, euros et journées, s'additionnent sur toutes les
 *  facettes. La modalité inconnue reste dans les classements : elle pèse
 *  souvent lourd, et l'ôter ferait croire à une répartition complète.
 */

import { buildOption, type ChartForm, type ChartSeries } from "../charts/buildOption";
import { mapOption } from "../charts/mapOption";
import { resolveForm, type FormOption, type Reading } from "../charts/reading";
import { paletteColor, type ChartTokens } from "../charts/tokens";
import { formatValue } from "../utils";

export type IjFacet = "motive" | "specialty" | "prescriber" | "fund" | "age" | "sex" | "recipient" | "service";
export type IjMeasure = "rem" | "qte" | "mean" | "part";
export type IjReadingKey = "evolution" | "month" | IjFacet;

export type IjMetadata = {
  available: true;
  years: Record<string, number[]>;
  risks: Array<{ key: string; label: string }>;
  stages: Array<{ key: string; label: string }>;
  bases: Array<{ key: string; label: string }>;
  motive_groups: Array<{ key: string; label: string }>;
  sexes: Array<{ key: number; label: string }>;
  ages: Array<{ key: number; label: string }>;
  facets: Array<{ key: IjFacet; label: string }>;
  ald_motives: number[];
  source: string;
  scope: string;
  limitations: string[];
  basis_limits: Record<string, string>;
};

type Values = { rem: Array<number | null>; qte: Array<number | null> };
export type IjOverview = {
  context: { risk: string; risk_label: string; stage_label: string; basis: string };
  years: number[];
  total: Values;
  facets: Record<IjFacet, { items: Array<{ code: string; label: string; unknown: boolean; values: Values }> }>;
  months: Array<{ year: number; month: number; rem: number; qte: number }>;
};

export const IJ_MEASURES: Array<{ key: IjMeasure; label: string; kind: string; unit: string }> = [
  { key: "rem", label: "Montant remboursé", kind: "money", unit: "€" },
  { key: "qte", label: "Journées indemnisées", kind: "quantity", unit: "journées" },
  { key: "mean", label: "Montant moyen par journée", kind: "money", unit: "€ par journée" },
  { key: "part", label: "Part du montant", kind: "percent", unit: "% du montant" },
];

const CHART_HEIGHT = 430;
const MAP_HEIGHT = 520;
/** La palette ne distingue pas plus de séries. */
const CURVES = 8;
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const READINGS: Array<{ key: IjReadingKey; label: string }> = [
  { key: "evolution", label: "Évolution" },
  { key: "month", label: "Mois" },
  { key: "motive", label: "Motif" },
  { key: "specialty", label: "Spécialité" },
  { key: "prescriber", label: "Prescripteur" },
  { key: "fund", label: "Caisse" },
  { key: "age", label: "Âge" },
  { key: "sex", label: "Sexe" },
  { key: "recipient", label: "Destinataire" },
  { key: "service", label: "Prestation" },
];

export function offeredIjReadings(overview: IjOverview | null, measure: IjMeasure): FormOption[] {
  return READINGS.filter(({ key }) => {
    if (key === "evolution") return measure !== "part";
    // Le mois de soins n'existe qu'en année de soins.
    if (key === "month") return measure !== "part" && Boolean(overview?.months.length);
    return Boolean(overview);
  });
}

const read = (measure: IjMeasure, rem: number | null, qte: number | null, whole: number | null): number | null => {
  if (measure === "qte") return qte;
  if (measure === "mean") return rem === null || !qte ? null : rem / qte;
  if (measure === "part") return rem === null || !whole ? null : 100 * rem / whole;
  return rem;
};

export type IjInput = {
  metadata: IjMetadata;
  overview: IjOverview | null;
  measure: IjMeasure;
  year: number;
  mapReady: boolean;
  mapError: string | null;
  tokens: ChartTokens;
  forms: Partial<Record<IjReadingKey, string>>;
};

export function buildIjReading(input: IjInput, key: IjReadingKey): Reading | null {
  const { metadata, overview, measure, year, mapReady, mapError, tokens, forms } = input;
  if (!overview) return null;
  const spec = IJ_MEASURES.find((item) => item.key === measure)!;
  const { kind, unit: unitLabel, label: measureLabel } = spec;
  const additive = measure === "rem" || measure === "qte";
  const at = overview.years.indexOf(year);
  const nav = READINGS.find((item) => item.key === key)?.label ?? "";
  const scope = overview.context.risk_label;
  const caveats = [...metadata.limitations, metadata.basis_limits[overview.context.basis]].filter(Boolean);
  const empty = "Aucune indemnité journalière sur ce périmètre.";

  if (key === "evolution") {
    const offered: FormOption[] = [{ key: "line", label: "Courbe" }, { key: "bar", label: "Barres" }];
    const form = resolveForm(offered, forms.evolution);
    const values = overview.years.map((_, index) =>
      read(measure, overview.total.rem[index], overview.total.qte[index], null));
    const filled = values.some((value) => value !== null);
    return {
      key, nav, title: `${measureLabel}, ${overview.years[0] ?? ""}–${overview.years.at(-1) ?? ""}`,
      caveats, forms: offered, form,
      option: filled ? buildOption({
        form: form as ChartForm, categories: overview.years,
        series: [{ key: "total", label: scope, isOther: false, colorIndex: 0, values }],
        kind, unitLabel, tokens, directLabels: false, xTitle: "Année",
      }) : null,
      table: { columns: ["Année", measureLabel], rows: overview.years.map((item, index) => [String(item), formatValue(values[index], kind)]) },
      ariaLabel: `${measureLabel} par année · ${scope}`, height: CHART_HEIGHT, empty: filled ? null : empty, xTitle: "Année",
    };
  }

  if (key === "month") {
    // Les trois dernières années, superposées : la saison se lit d'une année
    // sur l'autre, pas au bout d'une courbe de cent points.
    const shown = overview.years.slice(-3);
    const series: ChartSeries[] = shown.map((item, index) => ({
      key: String(item), label: String(item), isOther: false, colorIndex: index,
      values: MONTHS.map((_, month) => {
        const row = overview.months.find((candidate) => candidate.year === item && candidate.month === month + 1);
        return row ? read(measure, row.rem, row.qte, null) : null;
      }),
    }));
    return {
      key, nav, title: `${measureLabel} par mois de soins, ${shown.join(", ")}`,
      caveats, forms: [{ key: "line", label: "Courbes" }], form: "line",
      option: buildOption({ form: "line", categories: MONTHS, series, kind, unitLabel, tokens, directLabels: true, xTitle: "Mois de soins" }),
      table: {
        columns: ["Mois", ...series.map((item) => item.label)],
        rows: MONTHS.map((label, month) => [label, ...series.map((item) => formatValue(item.values[month], kind))]),
      },
      ariaLabel: `${measureLabel} par mois · ${scope}`, height: CHART_HEIGHT, empty: null, xTitle: "Mois de soins",
      legend: series.map((item, index) => ({ key: item.key, label: item.label, color: paletteColor(tokens, index, series.length, false) })),
    };
  }

  const facetLabel = metadata.facets.find((item) => item.key === key)?.label ?? nav;
  const items = overview.facets[key].items;
  const whole = at < 0 ? null : overview.total.rem[at];
  const rows = items.map((item) => ({
    ...item,
    value: at < 0 ? null : read(measure, item.values.rem[at], item.values.qte[at], whole),
  }));
  const ordered = key === "age" ? [...rows].sort((left, right) => Number(left.code) - Number(right.code)) : rows;
  const unknown = rows.filter((row) => row.unknown).reduce((sum, row) => sum + (at < 0 ? 0 : row.values.rem[at] ?? 0), 0);
  const notes = [
    ...(whole && unknown / whole >= 0.0005
      ? [`Modalité inconnue ou non renseignée : ${formatValue(100 * unknown / whole, "percent")} du montant en ${year}.`] : []),
    ...(key === "fund" && additive
      ? ["Un total suit d’abord la taille de la caisse : pour comparer des territoires, prendre le montant moyen par journée."] : []),
  ];
  const offered: FormOption[] = [
    ...(key === "fund" ? [{ key: "map", label: "Carte" }] : []),
    ...(key === "age" ? [{ key: "bar", label: "Barres" }] : [{ key: "rank", label: "Classement" }]),
    { key: "line", label: "Courbes" },
    ...(additive && (key === "sex" || key === "age") ? [{ key: "pie", label: "Camembert" }] : []),
  ];
  const form = resolveForm(offered, forms[key]);
  const title = `${measureLabel} · ${facetLabel.toLocaleLowerCase("fr-FR")}`;
  const filled = ordered.filter((row) => row.value !== null);

  if (form === "line") {
    // Les plus lourdes d'abord, et l'on dit combien on en laisse.
    const kept = items.slice(0, CURVES);
    const series: ChartSeries[] = kept.map((item, index) => ({
      key: item.code, label: item.label, isOther: false, colorIndex: index,
      values: overview.years.map((_, position) =>
        read(measure, item.values.rem[position], item.values.qte[position], overview.total.rem[position])),
    }));
    return {
      key, nav, title: `${title}, ${overview.years[0] ?? ""}–${overview.years.at(-1) ?? ""}`,
      caveats: [...caveats, ...notes, ...(items.length > kept.length
        ? [`Les ${kept.length} modalités les plus lourdes sur ${items.length} ; le classement les porte toutes.`] : [])],
      forms: offered, form,
      option: series.length ? buildOption({
        form: "line", categories: overview.years, series, kind, unitLabel, tokens,
        directLabels: series.length <= 6, xTitle: "Année",
      }) : null,
      table: {
        columns: ["Année", ...series.map((item) => item.label)],
        rows: overview.years.map((item, position) => [String(item), ...series.map((serie) => formatValue(serie.values[position], kind))]),
      },
      ariaLabel: `${title} par année · ${scope}`, height: CHART_HEIGHT, empty: series.length ? null : empty, xTitle: "Année",
      legend: series.map((item, index) => ({ key: item.key, label: item.label, color: paletteColor(tokens, index, series.length, false) })),
    };
  }

  const table = { columns: [facetLabel, measureLabel], rows: ordered.map((row) => [row.label, formatValue(row.value, kind)]) };
  const common = { key, nav, title: `${title}, ${year}`, forms: offered, form, table, ariaLabel: `${title} · ${scope} · ${year}`, xTitle: facetLabel };

  if (form === "map") {
    const drawn = filled.filter((row) => !row.unknown && Number(row.code) >= 11);
    return {
      ...common,
      caveats: [...caveats, ...notes, "L’outre-mer est hors du cadrage métropolitain ; la Corse est comptée avec la Provence-Alpes-Côte d’Azur."],
      option: mapReady && drawn.length ? mapOption({
        rows: drawn.map((row) => ({ code: row.code, label: row.label, value: row.value as number })),
        highlighted: null, kind, tokens,
      }) : null,
      height: MAP_HEIGHT, empty: !drawn.length ? empty : mapReady ? null : mapError,
    };
  }
  const pie = form === "pie";
  const series: ChartSeries[] = pie
    ? filled.map((row, index) => ({ key: row.code, label: row.label, isOther: row.unknown, colorIndex: index, values: [row.value] }))
    : [{ key, label: measureLabel, isOther: false, colorIndex: 0, values: filled.map((row) => row.value) }];
  return {
    ...common,
    caveats: [...caveats, ...notes],
    option: filled.length ? buildOption({
      form: form as ChartForm, categories: pie ? [String(year)] : filled.map((row) => row.label),
      series, kind, unitLabel, tokens, directLabels: false, rankBy: "category", xTitle: pie ? undefined : facetLabel,
    }) : null,
    height: form === "rank" ? Math.max(CHART_HEIGHT, 80 + filled.length * 26) : CHART_HEIGHT,
    empty: filled.length ? null : empty,
  };
}

export function ijHighlights(metadata: IjMetadata, overview: IjOverview | null, measure: IjMeasure, year: number) {
  if (!overview) return [];
  const at = overview.years.indexOf(year);
  if (at < 0) return [];
  const key = measure === "part" ? "rem" : measure;
  const spec = IJ_MEASURES.find((item) => item.key === key)!;
  const now = read(key, overview.total.rem[at], overview.total.qte[at], null);
  const before = at > 0 ? read(key, overview.total.rem[at - 1], overview.total.qte[at - 1], null) : null;
  const ald = overview.facets.motive.items
    .filter((item) => metadata.ald_motives.includes(Number(item.code)))
    .reduce((sum, item) => sum + (item.values.rem[at] ?? 0), 0);
  const whole = overview.total.rem[at];
  return [
    { key: "level", label: `${spec.label} · ${year}`, value: formatValue(now, spec.kind) },
    ...(now !== null && before ? [{ key: "change", label: `par rapport à ${year - 1}`, value: formatValue(100 * (now / before - 1), "percent", true) }] : []),
    ...(whole ? [{ key: "ald", label: "du montant en ALD exonérante", value: formatValue(100 * ald / whole, "percent") }] : []),
  ];
}
