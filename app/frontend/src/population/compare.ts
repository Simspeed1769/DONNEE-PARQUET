/** Population · Comparer : plusieurs territoires, âges ou sexes dans le temps.
 *
 *  L'Évolution du panorama ne trace qu'une courbe. La question qu'un manager
 *  pose d'abord — « où la population vieillit-elle le plus vite ? » — en
 *  demande plusieurs : c'est l'objet de cette section. Chaque série est un
 *  périmètre région × âge × sexe ; on choisit **selon quoi** elles diffèrent.
 *
 *  Une forme qui additionne n'est offerte que si les séries ne se recouvrent
 *  pas : « France entière » contient chaque région, « 60 ans et plus » contient
 *  « 65-69 ans ». Les additionner compterait deux fois les mêmes habitants.
 */

import type { ChartSeries } from "../charts/buildOption";
import { buildCompareReading } from "../charts/compareReading";
import type { ChartTokens } from "../charts/tokens";
import type { Reading } from "../charts/reading";
import type { RailOption, ScopeField, SeriesEntry, SeriesScope } from "../components/SeriesRail";
import type { PopulationMetadata } from "../types";
import type { PopulationMeasure } from "./model";

export type CompareAxis = "region" | "age" | "sex";

export const COMPARE_AXES: Array<{ value: CompareAxis; label: string }> = [
  { value: "region", label: "Territoire" },
  { value: "age", label: "Âge" },
  { value: "sex", label: "Sexe" },
];

/** La même limite que les autres bases : au-delà, deux teintes ne se
 *  séparent plus de façon sûre. */
export const MAX_COMPARED = 8;

const FRANCE = "99";
const ALL_AGES = "tsage";
const ALL_SEXES = "tous sexes";

/** Une série lue : l'effectif et la part, année par année. */
export type ComparedSeries = {
  label: string;
  annual: Array<{ year: number; population: number | null; share: number | null }>;
};

function ageOptions(metadata: PopulationMetadata): RailOption[] {
  return [
    ...(metadata.age_groups ?? []).map((item) => ({ code: item.code, label: item.label, group: "Grandes tranches" })),
    ...metadata.ages.filter((item) => item.code !== ALL_AGES)
      .map((item) => ({ code: item.code, label: item.label, group: "Tranches de cinq ans" })),
  ];
}

/** Ce qu'on peut mettre en regard, selon l'axe. `weights` classe les
 *  territoires par population au dernier millésime. */
export function compareCatalogue(metadata: PopulationMetadata, axis: CompareAxis,
                                 weights: Record<string, number | null> = {}): RailOption[] {
  if (axis === "age") return ageOptions(metadata);
  if (axis === "sex") {
    return metadata.sexes.filter((item) => item.code !== ALL_SEXES)
      .map((item) => ({ code: item.code, label: item.label, group: "Sexe" }));
  }
  return metadata.regions.map((item) => ({
    code: item.code,
    label: item.label,
    group: item.code === FRANCE ? "National" : Number(item.code) < 10 ? "Outre-mer" : "Région",
    weight: weights[item.code] ?? null,
  }));
}

/** La sélection d'ouverture : la question type de chaque axe. */
export function openingSelection(catalogue: RailOption[], axis: CompareAxis, count = 3): SeriesEntry[] {
  if (axis === "age") {
    return ["g00-19", "g20-64", "g65+"].filter((code) => catalogue.some((item) => item.code === code))
      .map((code) => ({ code }));
  }
  if (axis === "sex") return catalogue.map((item) => ({ code: item.code }));
  return catalogue
    .filter((item) => item.code !== FRANCE)
    .sort((left, right) => (right.weight ?? 0) - (left.weight ?? 0))
    .slice(0, count)
    .map((item) => ({ code: item.code }));
}

/** Les filtres qu'une série peut porter en propre : tous, sauf celui qui la
 *  définit. La période n'en est jamais. */
export function scopeFields(metadata: PopulationMetadata, axis: CompareAxis): ScopeField[] {
  const fields: ScopeField[] = [
    { key: "region", label: "Territoire", options: metadata.regions.map((item) => ({ value: item.code, label: item.label })) },
    { key: "age", label: "Âge", options: [
      { value: ALL_AGES, label: "Tous âges" },
      ...ageOptions(metadata).map((item) => ({ value: item.code, label: item.label })),
    ] },
    { key: "sex", label: "Sexe", options: metadata.sexes.map((item) => ({ value: item.code, label: item.label })) },
  ];
  return fields.filter((field) => field.key !== axis);
}

/** Le périmètre complet d'une série : le commun, ce qu'elle porte en propre,
 *  puis l'objet comparé lui-même. */
export function seriesScope(entry: SeriesEntry, base: SeriesScope, axis: CompareAxis) {
  const scope = { ...base, ...(entry.scope ?? {}), [axis]: entry.code };
  return { region: scope.region ?? FRANCE, age: scope.age ?? ALL_AGES, sex: scope.sex ?? ALL_SEXES };
}

/** Les tranches quinquennales que couvre un code d'âge. */
function agesOf(metadata: PopulationMetadata, code: string): string[] {
  if (code === ALL_AGES) return metadata.ages.filter((item) => item.code !== ALL_AGES).map((item) => item.code);
  return metadata.age_groups?.find((item) => item.code === code)?.ages ?? [code];
}

/** Vrai si deux séries comptent une partie des mêmes habitants. */
export function overlaps(metadata: PopulationMetadata, scopes: Array<ReturnType<typeof seriesScope>>): boolean {
  for (let i = 0; i < scopes.length; i += 1) {
    for (let j = i + 1; j < scopes.length; j += 1) {
      const [a, b] = [scopes[i], scopes[j]];
      const region = a.region === b.region || a.region === FRANCE || b.region === FRANCE;
      const sex = a.sex === b.sex || a.sex === ALL_SEXES || b.sex === ALL_SEXES;
      const agesA = new Set(agesOf(metadata, a.age));
      const age = agesOf(metadata, b.age).some((code) => agesA.has(code));
      if (region && sex && age) return true;
    }
  }
  return false;
}

export type PopulationCompareInput = {
  compared: ComparedSeries[];
  measure: PopulationMeasure;
  /** Faux si deux séries se recouvrent : aucune forme cumulative. */
  disjoint: boolean;
  mixed: boolean;
  scopeLabel: string;
  view: string;
  limitations: string[];
  tokens: ChartTokens;
};

export function buildPopulationCompare(input: PopulationCompareInput): Reading {
  const { compared, measure, disjoint, mixed, scopeLabel, view, limitations, tokens } = input;
  const isShare = measure === "share";

  // Les années communes à toutes les séries : une année où l'une manque
  // ferait passer une absence pour une chute.
  const years = compared.length
    ? compared
      .map((item) => item.annual.filter((row) => (isShare ? row.share : row.population) !== null).map((row) => row.year))
      .reduce((shared, next) => shared.filter((year) => next.includes(year)))
    : [];

  const series: ChartSeries[] = compared.map((item, index) => ({
    key: `${index}-${item.label}`,
    label: item.label,
    isOther: false,
    colorIndex: index,
    values: years.map((year) => {
      const row = item.annual.find((candidate) => candidate.year === year);
      return row ? (isShare ? row.share : row.population) : null;
    }),
  }));

  return buildCompareReading({
    periods: years,
    series,
    additive: !isShare && disjoint,
    mixed,
    kind: isShare ? "percent" : "quantity",
    unitLabel: isShare ? "% de la population du territoire" : "habitants",
    measureLabel: isShare ? "Part dans la population du territoire" : "Population au 1er janvier",
    tokens, view,
    nounPlural: "séries",
    periodTitle: "Année",
    seriesTitle: "Séries comparées",
    scopeLabel,
    caveats: [
      ...limitations,
      ...(isShare
        ? ["Part = 100 × habitants de la série ÷ habitants de son territoire, tous âges et tous sexes. Les parts ne s’additionnent pas."]
        : []),
      ...(!isShare && !disjoint
        ? ["Certaines séries se recouvrent (un territoire et la France entière, une grande tranche et l’une de ses tranches de cinq ans) : les formes qui additionnent ne sont pas offertes."]
        : []),
    ],
  });
}
