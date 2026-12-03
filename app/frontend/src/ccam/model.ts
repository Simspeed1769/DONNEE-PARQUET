/** Le modèle de la base Actes CCAM : ses lectures, leurs mesures, leurs formes
 *  licites, ses réserves.
 *
 *  **Quatre lectures.** Évolution (2021 à la dernière année), Territoire (les
 *  territoires de l'ATIH, en classement), Répartition (par chapitre ou par
 *  sous-chapitre, quand le périmètre en contient plusieurs) et Actes (les
 *  actes du périmètre, du plus fréquent au moins fréquent).
 *
 *  **Ce que le modèle refuse d'offrir.**
 *  - Pas de carte : l'ATIH regroupe la Corse avec PACA et les DROM deux à deux,
 *    le fond des 13 régions mentirait sur trois territoires.
 *  - Les séjours et la durée moyenne n'existent que pour un acte seul : un même
 *    séjour porte souvent plusieurs actes, les sommer compterait deux fois.
 *  - Le camembert n'est offert que sur des actes comptés (une part ou une
 *    variation ne s'additionnent pas) et sur peu de parts.
 */

import { buildOption, type ChartForm, type ChartSeries } from "../charts/buildOption";
import { resolveForm, type FormOption, type Reading } from "../charts/reading";
import type { ChartTokens } from "../charts/tokens";
import { formatValue } from "../utils";
import type { CcamOverview } from "../types";

export type CcamReadingKey = "evolution" | "territory" | "breakdown" | "acts";
export type CcamMeasure = "actes" | "ambu" | "sejours" | "dms" | "per_1000" | "change";

export const CCAM_READINGS: FormOption[] = [
  { key: "evolution", label: "Évolution" },
  { key: "territory", label: "Territoire" },
  { key: "breakdown", label: "Répartition" },
  { key: "acts", label: "Actes" },
];

type MeasureSpec = { key: CcamMeasure; label: string; short: string; kind: string; unit: string };

const MEASURES: Record<CcamMeasure, MeasureSpec> = {
  actes: { key: "actes", label: "Actes réalisés", short: "Actes", kind: "quantity", unit: "actes" },
  ambu: { key: "ambu", label: "Part des actes en ambulatoire", short: "Ambulatoire", kind: "percent", unit: "% des actes" },
  sejours: { key: "sejours", label: "Séjours et séances avec l’acte", short: "Séjours", kind: "quantity", unit: "séjours" },
  dms: { key: "dms", label: "Durée moyenne des séjours avec l’acte", short: "Durée", kind: "rate", unit: "nuitées" },
  per_1000: { key: "per_1000", label: "Actes pour 1 000 habitants", short: "Pour 1 000 hab.", kind: "rate", unit: "actes pour 1 000 hab." },
  change: { key: "change", label: "Évolution du volume", short: "Évolution", kind: "percent", unit: "%" },
};

const CHART_HEIGHT = 430;
/** Le classement des actes : assez pour voir la tête de la distribution, pas
 *  au point d'en faire une liste. Le tableau, lui, porte tout le périmètre. */
const TOP_ACTS = 25;

const TERRITORY_NOTE = "Les territoires sont ceux de l’établissement qui a réalisé l’acte, pas du domicile du patient : un territoire qui soigne des patients venus d’ailleurs paraît plus actif.";
const RATE_NOTE = "Taux pour 1 000 habitants : actes réalisés dans les établissements du territoire, rapportés à sa population moyenne de l’année (Insee). C’est une activité de soin, pas un recours de la population.";
const NO_MAP_NOTE = "Pas de carte : les territoires regroupés par l’ATIH ne se superposent pas aux 13 régions.";
const DMS_NOTE = "Durée moyenne en nuitées des séjours où l’acte a été réalisé ; une séance compte zéro nuit. L’ATIH la publie arrondie au centième en 2023 et au dixième depuis 2024 : un acte presque toujours ambulatoire peut y valoir 0.";

/** Les mesures qu'une lecture peut porter, sur ce périmètre. */
export function ccamMeasures(reading: CcamReadingKey, overview: CcamOverview | null): MeasureSpec[] {
  const single = overview?.context.kind === "act";
  const offered: Record<CcamReadingKey, CcamMeasure[]> = {
    evolution: ["actes", "ambu", ...(single ? ["sejours", "dms"] as CcamMeasure[] : [])],
    territory: ["actes", ...(overview?.quality.population ? ["per_1000"] as CcamMeasure[] : []), "ambu"],
    breakdown: ["actes", "ambu"],
    acts: ["actes", "ambu", "change"],
  };
  const keys = offered[reading];
  return keys.map((key) => MEASURES[key]);
}

/** La mesure retenue : celle demandée si la lecture la porte, sinon la première. */
export function resolveMeasure(reading: CcamReadingKey, overview: CcamOverview | null, asked: CcamMeasure): MeasureSpec {
  const offered = ccamMeasures(reading, overview);
  return offered.find((item) => item.key === asked) ?? offered[0];
}

/** Le libellé d'un acte dans un classement : le code d'abord, qui se cherche. */
export function actLabel(act: { code: string; label: string }): string {
  return `${act.code} · ${act.label}`;
}

export type CcamInput = {
  overview: CcamOverview | null;
  measure: CcamMeasure;
  /** La première année de la base : le repère de la variation des actes. */
  firstYear: number;
  tokens: ChartTokens;
  forms: Partial<Record<CcamReadingKey, string>>;
};

export function buildCcamReadings(input: CcamInput): Reading[] {
  const { overview, measure, firstYear, tokens, forms } = input;
  const context = overview?.context;
  const scope = context ? `${context.subject} · ${context.region_label} · ${context.year}` : "";
  const base = overview?.quality.limitations ?? [];

  const categorical = (
    key: CcamReadingKey, nav: string, title: string, xTitle: string, spec: MeasureSpec,
    rows: Array<{ label: string; value: number | null }>, offered: FormOption[], form: string,
    extra: string[] = [], table?: Reading["table"],
  ): Reading => {
    const pie = form === "pie";
    const series: ChartSeries[] = pie
      ? rows.map((row, index) => ({ key: row.label, label: row.label, isOther: false, colorIndex: index, values: [row.value] }))
      : [{ key, label: spec.label, isOther: false, colorIndex: 0, values: rows.map((row) => row.value) }];
    return {
      key, nav, title,
      caveats: [...base, ...extra],
      forms: offered, form,
      option: rows.length
        ? buildOption({
          form: form as ChartForm,
          categories: pie ? [title] : rows.map((row) => row.label),
          series, kind: spec.kind, unitLabel: spec.unit, tokens, directLabels: false,
          rankBy: "category",
          xTitle: pie ? undefined : xTitle,
        })
        : null,
      table: table ?? {
        columns: [xTitle, spec.label],
        rows: rows.map((row) => [row.label, formatValue(row.value, spec.kind)]),
      },
      ariaLabel: `${title} · ${scope}`,
      height: form === "rank" ? Math.max(CHART_HEIGHT, 80 + rows.length * 26) : CHART_HEIGHT,
      empty: rows.length ? null : "Aucune donnée publiée sur ce périmètre.",
      xTitle,
    };
  };

  /* — Évolution — */
  const annual = overview?.annual ?? [];
  const evolutionSpec = resolveMeasure("evolution", overview, measure);
  const evolutionValue = (row: CcamOverview["annual"][number]) => ({
    actes: row.actes, ambu: row.ambu_share, sejours: row.sejours, dms: row.dms,
  } as Partial<Record<CcamMeasure, number | null>>)[evolutionSpec.key] ?? null;
  const evolutionForms: FormOption[] = [{ key: "line", label: "Courbe" }, { key: "bar", label: "Barres" }];
  const evolutionForm = resolveForm(evolutionForms, forms.evolution);
  const evolution: Reading = {
    key: "evolution",
    nav: "Évolution",
    title: `${evolutionSpec.label}, ${annual[0]?.year ?? ""}–${annual.at(-1)?.year ?? ""}`,
    caveats: [...base, ...(evolutionSpec.key === "dms" ? [DMS_NOTE] : [])],
    forms: evolutionForms,
    form: evolutionForm,
    option: annual.length
      ? buildOption({
        form: evolutionForm as ChartForm,
        categories: annual.map((row) => row.year),
        series: [{ key: evolutionSpec.key, label: evolutionSpec.label, isOther: false, colorIndex: 0, values: annual.map(evolutionValue) }],
        kind: evolutionSpec.kind, unitLabel: evolutionSpec.unit, tokens,
        directLabels: false, xTitle: "Année",
      })
      : null,
    table: {
      columns: ["Année", evolutionSpec.label],
      rows: annual.map((row) => [String(row.year), formatValue(evolutionValue(row), evolutionSpec.kind)]),
    },
    ariaLabel: `${evolutionSpec.label} par année · ${scope}`,
    height: CHART_HEIGHT,
    empty: annual.length ? null : "Aucune année publiée sur ce périmètre.",
    xTitle: "Année",
  };

  /* — Territoire — */
  const territorySpec = resolveMeasure("territory", overview, measure);
  const territoryValue = (row: CcamOverview["territories"][number]) =>
    (territorySpec.key === "per_1000" ? row.per_1000 : territorySpec.key === "ambu" ? row.ambu_share : row.actes);
  const territoryRows = (overview?.territories ?? [])
    .map((row) => ({ label: row.label, value: territoryValue(row) }))
    .filter((row) => row.value !== null)
    .sort((left, right) => (right.value ?? 0) - (left.value ?? 0));
  const territoryForms: FormOption[] = [{ key: "rank", label: "Classement" }, { key: "bar", label: "Barres" }];
  const territory = categorical("territory", "Territoire", `${territorySpec.label} par territoire · ${context?.year ?? ""}`,
    "Territoire", territorySpec, territoryRows, territoryForms, resolveForm(territoryForms, forms.territory),
    [TERRITORY_NOTE, NO_MAP_NOTE, ...(territorySpec.key === "per_1000" ? [RATE_NOTE] : [])]);

  /* — Répartition — */
  const breakdownSpec = resolveMeasure("breakdown", overview, measure);
  const breakdownRows = (overview?.breakdown ?? [])
    .map((row) => ({ label: row.label, value: breakdownSpec.key === "ambu" ? row.ambu_share : row.actes }))
    .filter((row) => row.value !== null)
    .sort((left, right) => (right.value ?? 0) - (left.value ?? 0));
  const byChapter = context?.kind === "all";
  const breakdownForms: FormOption[] = [
    { key: "rank", label: "Classement" },
    { key: "bar", label: "Barres" },
    ...(breakdownSpec.key === "actes" && breakdownRows.length <= 8 ? [{ key: "pie", label: "Camembert" }] : []),
  ];
  const breakdown = categorical("breakdown", "Répartition",
    `${breakdownSpec.label} par ${byChapter ? "chapitre" : "sous-chapitre"} · ${context?.year ?? ""}`,
    byChapter ? "Chapitre de la CCAM" : "Sous-chapitre", breakdownSpec, breakdownRows, breakdownForms,
    resolveForm(breakdownForms, forms.breakdown));
  if (!breakdownRows.length && overview) {
    breakdown.empty = context?.kind === "act"
      ? "Un acte seul ne se répartit pas : choisissez un chapitre ou « Tous les chapitres »."
      : "Un sous-chapitre se lit acte par acte : ouvrez la lecture « Actes ».";
  }

  /* — Actes — */
  const actsSpec = resolveMeasure("acts", overview, measure);
  const actValue = (row: CcamOverview["acts"][number]) =>
    (actsSpec.key === "ambu" ? row.ambu_share : actsSpec.key === "change" ? row.change : row.actes);
  const allActs = overview?.acts ?? [];
  // Le classement suit la mesure choisie : la plus forte progression n'est pas
  // l'acte le plus fréquent. Sur une part ou une variation, seuls les actes
  // courants entrent en lice — un acte rare double ou s'effondre sans rien dire.
  const ranked = allActs
    .filter((row) => actValue(row) !== null)
    .slice(0, actsSpec.key === "actes" ? allActs.length : 100)
    .sort((left, right) => (actValue(right) ?? 0) - (actValue(left) ?? 0))
    .slice(0, TOP_ACTS);
  const actsTitle = actsSpec.key === "change"
    ? `Évolution du volume de ${firstYear} à ${context?.year ?? ""}, parmi les 100 actes les plus fréquents`
    : actsSpec.key === "ambu"
      ? `Part en ambulatoire, parmi les 100 actes les plus fréquents · ${context?.year ?? ""}`
      : `Les ${TOP_ACTS} actes les plus fréquents · ${context?.year ?? ""}`;
  const acts = categorical("acts", "Actes", actsTitle, "Acte CCAM",
    actsSpec, ranked.map((row) => ({ label: actLabel(row), value: actValue(row) })),
    [{ key: "rank", label: "Classement" }], "rank",
    actsSpec.key === "change" ? [`Variation entre ${firstYear} et ${context?.year ?? ""} ; un acte créé ou recodé entre-temps n’a pas de point de départ.`] : [],
    {
      columns: ["Code", "Acte", `Actes ${context?.year ?? ""}`, `Actes ${firstYear}`, "Évolution", "Ambulatoire"],
      rows: allActs.map((row) => [
        row.code, row.label, formatValue(row.actes, "quantity"), formatValue(row.first, "quantity"),
        formatValue(row.change, "percent", true), formatValue(row.ambu_share, "percent"),
      ]),
    });

  return [evolution, territory, breakdown, acts];
}
