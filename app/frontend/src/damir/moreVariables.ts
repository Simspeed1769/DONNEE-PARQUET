/** « Plus de variables » : le septième angle du Panorama.
 *
 *  Il lit les cubes détaillés (taux, praticiens, établissements, indemnités
 *  journalières) avec le périmètre du Panorama. Trois règles le distinguent de
 *  l'ancien onglet Variables :
 *
 *  - **seules les bases qui couvrent le grand poste choisi sont offertes** : on
 *    ne propose pas les motifs d'arrêt sur le dentaire ;
 *  - **les filtres de population du Panorama s'appliquent** quand la base porte
 *    la colonne, et ceux qu'elle ne porte pas sont nommés à l'écran ;
 *  - **le graphique ne dessine que ce qui pèse** : une modalité sous 1 % du
 *    montant remboursé rejoint « Autres modalités », et le tableau garde tout.
 */

import { buildOption, type ChartSeries } from "../charts/buildOption";
import type { EChartsOption } from "../charts/EChart";
import { mapOption } from "../charts/mapOption";
import type { ChartTokens } from "../charts/tokens";
import { evaluate, type ExploreMeasure } from "../explore/model";
import type { FormKey, FormOption, Slide } from "../panorama/slides";
import type { AdvancedFilters } from "../types";
import { formatValue } from "../utils";
import { SERVICE, type DetailBase, type DetailMetadata, type DetailScope, type DetailVariable, type DetailView } from "./detail";

/** En deçà, une modalité n'a pas de barre à elle. */
const SHARE = 0.01;
const MAX_BARS = 10;
const MAX_CURVES = 6;
const CHART_HEIGHT = 430;
const MAP_HEIGHT = 520;
/** Le Panorama a déjà un angle pour chacune : les reproposer ici ferait deux
 *  chemins vers la même question. Elles restent des filtres. */
const IN_PANORAMA = new Set(["age", "sexe", "region", "sec"]);
const REGION_VARIABLES = new Set(["org_reg", "exe_reg", "pre_reg", "etp_reg", "ete_reg"]);

export type VariableChoice = { value: string; base: DetailBase; variable: DetailVariable };
export type VariableGroup = { label: string; choices: VariableChoice[] };

/** La prestation, qui n'est pas une colonne de variable mais se croise comme une. */
const SERVICE_VARIABLE: DetailVariable = {
  key: SERVICE, label: "Prestation", group: "", ordered: false, note: null, source: "PRS_NAT", options: [],
};

/** Les variables offertes, rangées par base, pour le grand poste choisi.
 *
 *  `crossing` : pour un croisement, l'âge, le sexe ou la prestation redeviennent
 *  intéressants — c'est le taux *selon l'âge* qu'on cherche — et sont offerts. */
export function variableGroups(detail: DetailMetadata, grandPost: string | null, crossing = false): VariableGroup[] {
  return detail.bases
    .filter((base) => grandPost === null || base.grand_posts.includes(grandPost))
    .map((base) => ({
      label: base.label,
      choices: [...base.variables, ...(crossing ? [SERVICE_VARIABLE] : [])]
        .filter((variable) => crossing || !IN_PANORAMA.has(variable.key))
        .map((variable) => ({ value: `${base.key}:${variable.key}`, base, variable })),
    }))
    .filter((group) => group.choices.length);
}

/** Le choix demandé s'il est encore offert, sinon le premier. */
export function resolveChoice(groups: VariableGroup[], asked: string): VariableChoice | null {
  const all = groups.flatMap((group) => group.choices);
  return all.find((item) => item.value === asked) ?? all[0] ?? null;
}

const POPULATION: Array<[keyof AdvancedFilters, string, string]> = [
  ["regions", "region", "région"],
  ["ages", "age", "âge"],
  ["sexes", "sexe", "sexe"],
  ["insurances", "asu_nat", "nature d’assurance"],
  ["envelopes", "env", "enveloppe"],
  ["sectors", "sec", "secteur"],
  ["facilities", "ete_typ", "type d’établissement"],
  ["motives", "exo", "motif d’exonération"],
  ["c2s", "c2s", "complémentaire santé solidaire"],
];

/** Le périmètre du Panorama traduit pour une base détaillée. Les codes sont
 *  ceux d'Open DAMIR des deux côtés : un filtre passe tel quel, ou pas du tout. */
export function detailScope(base: DetailBase, filters: AdvancedFilters): { scope: DetailScope; ignored: string[] } {
  const applied: Record<string, number[]> = {};
  const ignored: string[] = [];
  const carried = new Set(base.variables.map((item) => item.key));
  POPULATION.forEach(([field, key, label]) => {
    const codes = filters[field] as number[];
    if (!codes.length) return;
    if (carried.has(key)) applied[key] = codes;
    else ignored.push(label);
  });
  if (filters.ald !== null) ignored.push("ALD");
  const first = base.years[0] ?? filters.start_year;
  const last = base.years.at(-1) ?? filters.end_year;
  return {
    scope: {
      base: base.key,
      start_year: Math.max(filters.start_year, first),
      end_year: Math.min(filters.end_year, last),
      branch: filters.branch, grand_post: filters.grand_post, post: filters.post, sub_post: filters.sub_post,
      service_codes: filters.service_codes, filters: applied,
    },
    ignored,
  };
}

/** La mesure du Panorama si la base la porte, sinon le montant remboursé. */
export function variableMeasure(view: DetailView | null, asked: string): ExploreMeasure | null {
  const offered = (view?.measures ?? []).filter((item) => !item.unavailable_reason);
  return offered.find((item) => item.key === asked) ?? offered.find((item) => item.key === "reimbursed") ?? offered[0] ?? null;
}

type Cell = Record<string, number> | null;
const weightOf = (cell: Cell) => Math.abs(cell?.rem ?? 0);
const valueOf = (cell: Cell, measure: ExploreMeasure) => (cell ? evaluate(cell, measure.formula_spec) : null);

function sumCells(cells: Cell[]): Cell {
  const present = cells.filter((cell): cell is Record<string, number> => cell !== null);
  if (!present.length) return null;
  const total: Record<string, number> = {};
  present.forEach((cell) => Object.entries(cell).forEach(([key, value]) => { total[key] = (total[key] ?? 0) + value; }));
  return total;
}

const lower = (text: string) => text.charAt(0).toLocaleLowerCase("fr-FR") + text.slice(1);
const percent = (part: number | null, whole: number | null) => (part === null || !whole ? null : 100 * part / whole);

export type VariableInput = {
  base: DetailBase;
  variable: DetailVariable;
  view: DetailView;
  measure: ExploreMeasure;
  year: number;
  form: FormKey | undefined;
  tokens: ChartTokens;
  mapReady: boolean;
  mapError: string | null;
};

export function variableSlide(input: VariableInput): Slide {
  const { base, variable, view, measure, year, tokens } = input;
  const { kind, unit_label: unitLabel, additive } = measure;
  const forms: FormOption[] = [
    { key: variable.ordered ? "bar" : "rank", label: "Répartition" },
    { key: "line", label: "Évolution" },
    ...(REGION_VARIABLES.has(variable.key) ? [{ key: "map" as FormKey, label: "Carte" }] : []),
  ];
  const form = forms.some((item) => item.key === input.form) ? input.form! : forms[0].key;
  const caveats = [...base.limitations, ...view.notes, ...(measure.caveat ? [measure.caveat] : [])];
  const empty = "Aucune donnée sur ce périmètre.";
  const named = lower(variable.label);
  const common = { key: "variables" as const, nav: "Plus de variables", forms, form };

  if (form === "line") {
    const years = view.columns.map((item) => Number(item.code));
    const items = view.items.filter((item) => !item.is_other);
    const weight = (item: (typeof items)[number]) => item.cells.reduce((sum, cell) => sum + weightOf(cell), 0);
    const whole = items.reduce((sum, item) => sum + weight(item), 0);
    const kept = [...items]
      .filter((item) => whole > 0 && weight(item) / whole >= SHARE)
      .sort((left, right) => weight(right) - weight(left))
      .slice(0, MAX_CURVES);
    const series: ChartSeries[] = kept.map((item, index) => ({
      key: item.code, label: item.label, isOther: item.unknown, colorIndex: index,
      values: item.cells.map((cell) => valueOf(cell, measure)),
    }));
    const title = `${measure.label} par ${named}, ${years[0]}–${years.at(-1)}`;
    return {
      ...common, title, ariaLabel: title, height: CHART_HEIGHT,
      caveats: [...caveats, ...(items.length > kept.length
        ? [`Les ${kept.length} modalités les plus lourdes sur ${view.items.length} : les autres pèsent moins de 1 % ou ne tiennent pas dans la palette.`] : [])],
      option: series.length ? buildOption({
        form: "line", categories: years, series, kind, unitLabel, tokens, directLabels: true, xTitle: "Année de soins",
      }) : {},
      table: {
        columns: ["Année", ...series.map((item) => item.label)],
        rows: years.map((item, index) => [String(item), ...series.map((serie) => formatValue(serie.values[index], kind))]),
      },
      empty: series.length ? null : empty,
    };
  }

  const at = view.columns.findIndex((item) => Number(item.code) === year);
  const cellAt = (cells: Cell[]) => (at < 0 ? null : cells[at]);
  const total = valueOf(cellAt(view.total), measure);
  const whole = view.items.reduce((sum, item) => sum + weightOf(cellAt(item.cells)), 0);
  const rows = view.items.map((item) => ({ ...item, value: valueOf(cellAt(item.cells), measure) }));
  const title = `${measure.label} par ${named}, ${year}`;
  const unknownShare = whole ? view.items.filter((item) => item.unknown)
    .reduce((sum, item) => sum + weightOf(cellAt(item.cells)), 0) / whole : 0;
  const table = {
    columns: [variable.label, measure.label, ...(additive ? ["Part du total"] : [])],
    rows: rows.filter((item) => item.value !== null).map((item) => [item.label, formatValue(item.value, kind),
      ...(additive ? [formatValue(percent(item.value, total), "percent")] : [])]),
  };
  const notes = [...caveats, ...(unknownShare >= 0.0005
    ? [`Modalité inconnue ou non renseignée : ${formatValue(100 * unknownShare, "percent")} du montant remboursé en ${year}.`] : [])];

  if (form === "map") {
    const drawn = rows.filter((item) => !item.unknown && !item.is_other && item.value !== null && Number(item.code) >= 11);
    return {
      ...common, title, ariaLabel: title, table, height: MAP_HEIGHT,
      caveats: [...notes, "L’outre-mer est hors du cadrage métropolitain ; la Corse est comptée avec la Provence-Alpes-Côte d’Azur. Un total suit d’abord la taille de la région."],
      option: input.mapReady && drawn.length ? mapOption({
        rows: drawn.map((item) => ({ code: item.code, label: item.label, value: item.value as number })),
        highlighted: null, kind, tokens,
      }) : {},
      empty: !drawn.length ? empty : input.mapReady ? null : input.mapError ?? null,
    };
  }

  // Ce qui pèse a sa barre ; le reste se regroupe, ou se tait s'il ne pèse rien.
  const heavy = new Set([...view.items]
    .filter((item) => !item.is_other && whole > 0 && weightOf(cellAt(item.cells)) / whole >= SHARE)
    .sort((left, right) => weightOf(cellAt(right.cells)) - weightOf(cellAt(left.cells)))
    .slice(0, MAX_BARS)
    .map((item) => item.code));
  const folded = view.items.filter((item) => !heavy.has(item.code));
  const foldedShare = whole ? folded.reduce((sum, item) => sum + weightOf(cellAt(item.cells)), 0) / whole : 0;
  const other = foldedShare >= SHARE ? valueOf(sumCells(folded.map((item) => cellAt(item.cells))), measure) : null;
  const bars = [
    ...rows.filter((item) => heavy.has(item.code) && item.value !== null).map((item) => ({ label: item.label, value: item.value })),
    ...(other !== null ? [{ label: "Autres modalités", value: other }] : []),
  ];
  const foldNote = folded.length
    ? [other !== null
      ? `Les modalités qui pèsent chacune moins de 1 % du montant remboursé sont réunies dans « Autres modalités » (${formatValue(100 * foldedShare, "percent")}). Le détail est dans « Voir les valeurs ».`
      : `${folded.length} modalité${folded.length > 1 ? "s" : ""} pesant ensemble ${formatValue(100 * foldedShare, "percent")} du montant remboursé ne ${folded.length > 1 ? "sont" : "est"} pas dessinée${folded.length > 1 ? "s" : ""} ; le détail est dans « Voir les valeurs ».`]
    : [];
  const option: EChartsOption = bars.length ? buildOption({
    form: form === "bar" ? "bar" : "rank", categories: bars.map((item) => item.label),
    series: [{ key: "value", label: measure.label, isOther: false, colorIndex: 0, values: bars.map((item) => item.value) }],
    kind, unitLabel, tokens, directLabels: false, rankBy: "category", xTitle: variable.label,
  }) : {};
  return {
    ...common, title, ariaLabel: title, table, caveats: [...notes, ...foldNote], option,
    height: form === "rank" ? Math.max(300, 90 + bars.length * 38) : CHART_HEIGHT,
    empty: bars.length ? null : empty,
  };
}

/** Les deux repères de la bande : le niveau de l'année et l'écart à la précédente. */
export function variableHighlights(view: DetailView | null, measure: ExploreMeasure | null, year: number) {
  if (!view || !measure) return [];
  const at = view.columns.findIndex((item) => Number(item.code) === year);
  if (at < 0) return [];
  const now = valueOf(view.total[at], measure);
  const before = at > 0 ? valueOf(view.total[at - 1], measure) : null;
  const delta = now === null || before === null ? null
    : measure.kind === "percent" ? now - before : before !== 0 ? 100 * (now - before) / Math.abs(before) : null;
  return [
    { key: "last", value: formatValue(now, measure.kind), label: String(year) },
    ...(delta !== null ? [{
      key: "delta",
      value: measure.kind === "percent"
        ? `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(delta)} points`
        : formatValue(delta, "percent", true),
      label: `vs ${year - 1}`, tone: delta >= 0 ? "up" : "down",
    }] : []),
  ];
}
