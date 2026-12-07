/** Le modèle de la base Actes CCAM : ses lectures, leurs mesures, leurs formes
 *  licites, ses réserves.
 *
 *  **Quatre lectures.** Évolution (2021 à la dernière année), Territoire (les
 *  territoires de l'ATIH, en carte ou en classement), Répartition (par chapitre ou par
 *  sous-chapitre, quand le périmètre en contient plusieurs) et Actes (les
 *  actes du périmètre, du plus fréquent au moins fréquent).
 *
 *  **La carte dit les regroupements de l'ATIH.** La Corse est comptée avec
 *  PACA : les deux régions portent la même valeur, et l'infobulle le dit. Les
 *  territoires d'outre-mer, regroupés deux à deux, sont hors du cadrage
 *  métropolitain : le classement les porte.
 *
 *  **Ce que le modèle refuse d'offrir.**
 *  - Une barre « Autres » dans la Répartition : le classement trie par valeur,
 *    elle s'y glisserait en tête. Les premiers seulement, et « Afficher plus ».
 *  - Les séjours et la durée moyenne n'existent que pour un acte seul : un même
 *    séjour porte souvent plusieurs actes, les sommer compterait deux fois.
 *  - Le camembert n'est offert que sur des actes comptés (une part ou une
 *    variation ne s'additionnent pas) et sur peu de parts.
 */

import { buildOption, type ChartForm, type ChartSeries } from "../charts/buildOption";
import { mapOption } from "../charts/mapOption";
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
  ambu: { key: "ambu", label: "Part des actes en ambulatoire", short: "Part ambulatoire", kind: "percent", unit: "% des actes" },
  sejours: { key: "sejours", label: "Séjours et séances avec l’acte", short: "Séjours", kind: "quantity", unit: "séjours" },
  dms: { key: "dms", label: "Durée moyenne des séjours avec l’acte", short: "Durée", kind: "rate", unit: "nuitées" },
  per_1000: { key: "per_1000", label: "Actes pour 1 000 habitants", short: "Pour 1 000 hab.", kind: "rate", unit: "actes pour 1 000 hab." },
  change: { key: "change", label: "Évolution du volume", short: "Évolution", kind: "percent", unit: "%" },
};

/** Ce que veulent dire les mesures, derrière l'icône « ? ». */
export const CCAM_HINTS: Partial<Record<string, string>> = {
  actes: "Un acte est un geste médical codé dans la CCAM : une coloscopie, une pose de prothèse de hanche… Chaque réalisation compte une fois, même s’il y en a plusieurs pendant le même séjour.",
  ambu: "Part des actes réalisés sans nuit à l’hôpital : le patient entre et sort le même jour (séjours de 0 nuit et séances). Exemple : 70 coloscopies sur 100 faites dans la journée, c’est 70 %.",
  change: "Variation du nombre d’actes par rapport à l’année précédente, sur le même périmètre.",
  dms: "Nombre moyen de nuits passées à l’hôpital lors des séjours où l’acte a été réalisé.",
};

/** Les chapitres de la CCAM dits en langage courant. Le libellé officiel reste
 *  le premier : c'est lui qu'on retrouve dans la nomenclature. */
const CHAPTER_PLAIN: Record<string, string> = {
  "Système nerveux central, périphérique et autonome": "cerveau, moelle épinière, nerfs",
  "Oeil et annexes": "œil, paupières, voies lacrymales",
  "Oreille": "oreille et audition",
  "Appareil respiratoire": "nez, gorge, poumons, respiration assistée",
  "Appareil circulatoire": "cœur et vaisseaux",
  "Système immunitaire et système hématopoïétique": "sang, ganglions, rate",
  "Appareil digestif": "bouche, estomac, intestins, foie",
  "Appareil urinaire et génital": "reins, vessie, organes génitaux",
  "Actes concernant la procréation, la grossesse et le nouveau-né": "grossesse, accouchement, nouveau-né",
  "Glandes endocrines et métabolisme": "thyroïde et autres glandes hormonales",
  "Appareil ostéoarticulaire et musculaire de la tête": "os et muscles de la tête et du visage",
  "Appareil ostéoarticulaire et musculaire du cou et du tronc": "colonne, thorax, bassin",
  "Appareil ostéoarticulaire et musculaire du membre supérieur": "épaule, bras, main",
  "Appareil ostéoarticulaire et musculaire du membre inférieur": "hanche, genou, pied",
  "Appareil ostéoarticulaire et musculaire, sans précision topographique": "os et muscles, sans localisation",
  "Système tégumentaire - glande mammaire": "peau et sein",
  "Actes sans précision topographique": "radiothérapie, analyses de tissus…",
  "Anesthésies complémentaires et gestes complémentaires": "gestes ajoutés à un acte principal",
  "Adaptations pour la CCAM transitoire": "forfaits et suppléments",
  "Hors nomenclature en vigueur": "codes supprimés depuis",
};

/** « Appareil circulatoire — cœur et vaisseaux ». */
export function chapterLabel(label: string): string {
  const plain = CHAPTER_PLAIN[label];
  return plain ? `${label} — ${plain}` : label;
}

const CHART_HEIGHT = 430;
const MAP_HEIGHT = 520;
/** La Répartition montre les premiers, puis s'étend à la demande. */
export const BREAKDOWN_STEP = 10;
/** Le territoire ATIH « PACA et Corse » couvre deux régions du fond de carte. */
const MAP_GROUPS: Record<string, string[]> = { "93": ["93", "94"] };
/** Le classement des actes : assez pour voir la tête de la distribution, pas
 *  au point d'en faire une liste. Le tableau, lui, porte tout le périmètre. */
const TOP_ACTS = 25;

const TERRITORY_NOTE = "Les territoires sont ceux de l’établissement qui a réalisé l’acte, pas du domicile du patient : un territoire qui soigne des patients venus d’ailleurs paraît plus actif.";
const RATE_NOTE = "Taux pour 1 000 habitants : actes réalisés dans les établissements du territoire, rapportés à sa population moyenne de l’année (Insee). C’est une activité de soin, pas un recours de la population.";
const MAP_NOTE = "Sur la carte, la Corse porte la valeur de PACA : l’ATIH compte les deux ensemble. Antilles-Guyane et La Réunion-Mayotte sont hors du cadrage métropolitain ; le classement les porte.";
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
  /** Le fond de carte est-il chargé ? Sans lui, la carte dit pourquoi elle manque. */
  mapReady: boolean;
  mapError: string | null;
  /** Le territoire choisi, cerné sur la carte. */
  region: string;
  /** Combien de lignes la Répartition montre. */
  breakdownShown: number;
};

export function buildCcamReadings(input: CcamInput): Reading[] {
  const { overview, measure, firstYear, tokens, forms, mapReady, mapError, region, breakdownShown } = input;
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
  // Les barres verticales ne laissaient lire qu'un nom de territoire sur
  // trois : la carte et le classement les remplacent.
  const territoryForms: FormOption[] = [{ key: "map", label: "Carte" }, { key: "rank", label: "Classement" }];
  const territoryForm = resolveForm(territoryForms, forms.territory);
  const territoryTitle = `${territorySpec.label} par territoire · ${context?.year ?? ""}`;
  const territoryNotes = [TERRITORY_NOTE, ...(territorySpec.key === "per_1000" ? [RATE_NOTE] : [])];
  const territory = categorical("territory", "Territoire", territoryTitle,
    "Territoire", territorySpec, territoryRows, territoryForms, territoryForm === "map" ? "rank" : territoryForm,
    territoryNotes);
  if (territoryForm === "map") {
    const drawn = (overview?.territories ?? []).flatMap((row) => {
      const value = territoryValue(row);
      if (value === null || Number(row.code) < 11) return [];
      return (MAP_GROUPS[row.code] ?? [row.code]).map((code) => ({ code, label: row.label, value }));
    });
    territory.form = "map";
    territory.caveats = [...base, ...territoryNotes, MAP_NOTE];
    territory.option = mapReady && drawn.length
      ? mapOption({ rows: drawn, highlighted: null, kind: territorySpec.kind, tokens })
      : null;
    // Le territoire choisi est cerné, PACA et Corse ensemble.
    const series = (territory.option as any)?.series?.[0];
    if (series && region) {
      const chosen = MAP_GROUPS[region] ?? [region];
      series.data = series.data.map((item: any) => (chosen.includes(item.name)
        ? { ...item, itemStyle: { borderColor: tokens.ink, borderWidth: 2.5 } } : item));
    }
    territory.height = MAP_HEIGHT;
    territory.empty = drawn.length ? (mapReady ? null : mapError ?? "Chargement du fond de carte…")
      : "Aucune donnée publiée sur ce périmètre.";
  }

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
  const breakdownForm = resolveForm(breakdownForms, forms.breakdown);
  // Les premiers seulement, puis « Afficher plus » ; le camembert, offert sur
  // huit parts au plus, les montre toutes. Le tableau porte toujours tout.
  const breakdownCut = breakdownForm === "pie" ? breakdownRows : breakdownRows.slice(0, breakdownShown);
  const groupNoun = byChapter ? "chapitres" : "sous-chapitres";
  const breakdown = categorical("breakdown", "Répartition",
    `${breakdownSpec.label} par ${byChapter ? "chapitre" : "sous-chapitre"} · ${context?.year ?? ""}`,
    byChapter ? "Chapitre de la CCAM" : "Sous-chapitre", breakdownSpec, breakdownCut, breakdownForms,
    breakdownForm,
    breakdownCut.length < breakdownRows.length
      ? [`Les ${breakdownCut.length} premiers ${groupNoun} sur ${breakdownRows.length} ; le tableau les porte tous.`] : [],
    {
      columns: [byChapter ? "Chapitre de la CCAM" : "Sous-chapitre", breakdownSpec.label],
      rows: breakdownRows.map((row) => [row.label, formatValue(row.value, breakdownSpec.kind)]),
    });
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
      columns: ["Code", "Acte", `Actes ${context?.year ?? ""}`, `Actes ${firstYear}`, "Évolution", "Part ambulatoire"],
      rows: allActs.map((row) => [
        row.code, row.label, formatValue(row.actes, "quantity"), formatValue(row.first, "quantity"),
        formatValue(row.change, "percent", true), formatValue(row.ambu_share, "percent"),
      ]),
    });

  return [evolution, territory, breakdown, acts];
}
