/** Le modèle de la base Arrêts de travail : ses lectures, leurs formes licites,
 *  ses réserves.
 *
 *  **Les axes ne se croisent pas**, parce que la source ne publie aucun
 *  croisement : une lecture prend un axe entier, jamais le filtre d'un autre.
 *  Le sexe fait exception pour la seule maladie, que la source publie aussi
 *  pour les femmes et pour les hommes — mais par durée et par âge uniquement :
 *  Territoire et Secteur disparaissent alors.
 *
 *  **L'additivité dépend de la mesure et de l'axe**, et c'est le serveur qui la
 *  dit (`additive_axes`). Les personnes ne s'additionnent pas d'une durée à
 *  l'autre ; un camembert de personnes par durée compterait plusieurs fois les
 *  mêmes.
 */

import { buildOption, type ChartForm, type ChartSeries } from "../charts/buildOption";
import { mapOption } from "../charts/mapOption";
import { resolveForm, type FormOption, type Reading } from "../charts/reading";
import type { ChartTokens } from "../charts/tokens";
import { formatValue } from "../utils";

export type ArretsReadingKey = "evolution" | "duration" | "age" | "sex" | "territory" | "sector";
export type ArretsMeasureKey = "arrets" | "beneficiaires" | "jours" | "montant" | "montant_jour" | "duree_moyenne";
/** La septième mesure n'est pas publiée : elle se calcule, et seulement sur les
 *  lectures qui répartissent un total. */
export type ArretsChoice = ArretsMeasureKey | "part";
export type ArretsAxis = "duree" | "age" | "region" | "departement" | "naf";

export type ArretsMeasure = {
  key: ArretsMeasureKey;
  label: string;
  kind: "quantity" | "money" | "days";
  unit: string;
  additive_axes: ArretsAxis[];
};

export type ArretsMetadata = {
  available: boolean;
  years: number[];
  default_year: number;
  risks: Array<{ key: string; label: string; populations: string[]; limitations: string[] }>;
  populations: Array<{ code: string; label: string }>;
  axes: Array<{ key: ArretsAxis; label: string }>;
  measures: ArretsMeasure[];
  over_one_year: string[];
  source: string;
  scope: string;
  limitations: string[];
  naf_limitation: string;
  sex_limitation: string;
};

type Values = Record<ArretsMeasureKey, Array<number | null>>;
export type ArretsItem = { code: string; label: string; values: Values };

export type ArretsOverview = {
  context: { risk: string; risk_label: string; population: string; population_label: string };
  years: number[];
  axes: Partial<Record<ArretsAxis, { items: ArretsItem[]; total: Values; years: number[] }>>;
  sexes: ArretsItem[];
};

export const ALL_READINGS: Array<FormOption & { key: ArretsReadingKey }> = [
  { key: "evolution", label: "Évolution" },
  { key: "duration", label: "Durée" },
  { key: "age", label: "Âge" },
  { key: "sex", label: "Sexe" },
  { key: "territory", label: "Territoire" },
  { key: "sector", label: "Secteur" },
];

const CHART_HEIGHT = 430;
const MAP_HEIGHT = 520;
/** Au-delà, un classement de départements ne se lit plus ; le tableau les porte
 *  tous. */
const DEPARTMENTS_SHOWN = 30;
/** Ce que l'axe ne sait pas situer : énoncé en réserve, jamais colorié. */
const UNKNOWN = "inconnu";

export type ArretsInput = {
  metadata: ArretsMetadata;
  overview: ArretsOverview | null;
  measure: ArretsChoice;
  year: number;
  mapReady: boolean;
  mapError: string | null;
  tokens: ChartTokens;
  forms: Partial<Record<ArretsReadingKey, string>>;
};

/** Une durée moyenne est un nombre, pas une quantité qu'on abrège. */
export function formatArrets(value: number | null | undefined, kind: string): string {
  if (kind === "days") {
    return value === null || value === undefined ? "—"
      : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value)} jours`;
  }
  return formatValue(value, kind);
}

/** Les lectures que la source permet pour ce risque, cette population, cette
 *  mesure. Une lecture impossible n'est pas grisée : elle n'existe pas. */
export function offeredReadings(overview: ArretsOverview | null, measure: ArretsChoice) {
  return ALL_READINGS.filter(({ key }) => {
    if (!overview) return key === "evolution";
    switch (key) {
      // La part d'un total dans lui-même vaut 100 % tous les ans.
      case "evolution": return measure !== "part";
      case "duration": return Boolean(overview.axes.duree);
      case "age": return Boolean(overview.axes.age);
      // Une population déjà choisie ne se répartit plus entre femmes et hommes.
      case "sex": return overview.sexes.length === 2 && overview.context.population === "ensemble";
      case "territory": return Boolean(overview.axes.region);
      case "sector": return Boolean(overview.axes.naf);
      default: return false;
    }
  });
}

type Row = { code: string; label: string; value: number | null };

export function buildArretsReadings(input: ArretsInput): Reading[] {
  const { metadata, overview, measure, year, mapReady, mapError, tokens, forms } = input;
  if (!overview) return [];

  const isShare = measure === "part";
  const spec = metadata.measures.find((item) => item.key === (isShare ? "montant" : measure))!;
  const kind = isShare ? "percent" : spec.kind === "days" ? "quantity" : spec.kind;
  const textKind = isShare ? "percent" : spec.kind;
  const unitLabel = isShare ? "% du montant versé" : spec.unit;
  const measureLabel = isShare ? "Part du montant versé" : spec.label;
  const risk = metadata.risks.find((item) => item.key === overview.context.risk);
  const scope = `${overview.context.risk_label} · ${overview.context.population_label}`;
  const at = overview.years.indexOf(year);
  const base = [...metadata.limitations, ...(risk?.limitations ?? [])];
  const pairNote = spec.key === "duree_moyenne"
    ? ["La durée moyenne porte sur les seuls arrêts terminés dans l’année, comptés depuis leur début. Elle est publiée à partir de 2011 ou 2012 selon le risque."]
    : [];

  const additiveOn = (axis: ArretsAxis) => !isShare && spec.additive_axes.includes(axis);
  const valueOf = (item: ArretsItem, total: Values): number | null => {
    const raw = item.values[spec.key][at] ?? null;
    if (!isShare) return raw;
    const whole = total.montant[at];
    return raw === null || !whole ? null : 100 * raw / whole;
  };
  const rowsOf = (axis: ArretsAxis): Row[] => {
    const block = overview.axes[axis];
    if (!block || at < 0) return [];
    return block.items.map((item) => ({ code: item.code, label: item.label, value: valueOf(item, block.total) }));
  };
  const firstYear = (axis: ArretsAxis) => overview.axes[axis]?.years[0] ?? "";
  const emptyOf = (axis: ArretsAxis, rows: Row[]) =>
    (rows.some((row) => row.value !== null) ? null
      : `Cette série n’est pas publiée pour ${year} : elle commence en ${firstYear(axis)}.`);

  const table = (head: string, rows: Row[]) => ({
    columns: [head, measureLabel],
    rows: rows.map((row) => [row.label, formatArrets(row.value, textKind)]),
  });

  const categorical = (
    key: ArretsReadingKey, nav: string, title: string, xTitle: string, axis: ArretsAxis,
    all: Row[], offered: FormOption[], extra: string[] = [], shown?: Row[],
  ): Reading => {
    const form = resolveForm(offered, forms[key]);
    const rows = (shown ?? all).filter((row) => row.value !== null);
    const pie = form === "pie";
    const series: ChartSeries[] = pie
      ? rows.map((row, index) => ({ key: row.code, label: row.label, isOther: false, colorIndex: index, values: [row.value] }))
      : [{ key, label: measureLabel, isOther: false, colorIndex: 0, values: rows.map((row) => row.value) }];
    const empty = emptyOf(axis, all);
    return {
      key, nav, title,
      caveats: [...base, ...pairNote, ...extra],
      forms: offered, form,
      option: empty ? null : buildOption({
        form: (form === "rank_department" ? "rank" : form) as ChartForm,
        categories: pie ? [String(year)] : rows.map((row) => row.label),
        series, kind, unitLabel, tokens, directLabels: false, rankBy: "category",
        xTitle: pie ? undefined : xTitle,
      }),
      table: table(xTitle, all),
      ariaLabel: `${title} · ${scope}`,
      height: form.startsWith("rank") ? Math.max(CHART_HEIGHT, 80 + rows.length * 26) : CHART_HEIGHT,
      empty, xTitle,
    };
  };

  const unknownNote = (axis: ArretsAxis, what: string): string[] => {
    const block = overview.axes[axis];
    const item = block?.items.find((candidate) => candidate.code === UNKNOWN);
    const raw = item?.values.montant[at];
    const whole = block?.total.montant[at];
    if (!raw || !whole || Math.abs(raw / whole) < 0.0005) return [];
    return [`${what} : ${formatValue(100 * raw / whole, "percent")} du montant versé.`];
  };
  const peopleNote = (axis: ArretsAxis) =>
    (spec.key === "beneficiaires" && !isShare && !additiveOn(axis)
      ? ["Les personnes ne s’additionnent pas ici : une même personne peut avoir plusieurs arrêts et compter dans plusieurs lignes."]
      : []);

  const build: Record<ArretsReadingKey, () => Reading> = {
    /* — Évolution : le total du risque, tiré de la série par âge, la plus longue — */
    evolution: () => {
      const total = overview.axes.age?.total ?? overview.axes.duree?.total;
      const points = overview.years
        .map((item, index) => ({ year: item, value: total?.[spec.key][index] ?? null }))
        .filter((item) => item.value !== null);
      const offered: FormOption[] = [{ key: "line", label: "Courbe" }, { key: "bar", label: "Barres" }];
      const form = resolveForm(offered, forms.evolution);
      return {
        key: "evolution", nav: "Évolution",
        title: `${measureLabel}, ${points[0]?.year ?? ""}–${points.at(-1)?.year ?? ""}`,
        caveats: [...base, ...pairNote],
        forms: offered, form,
        option: points.length ? buildOption({
          form: form as ChartForm, categories: points.map((item) => item.year),
          series: [{ key: "total", label: scope, isOther: false, colorIndex: 0, values: points.map((item) => item.value) }],
          kind, unitLabel, tokens, directLabels: false, xTitle: "Année",
        }) : null,
        table: table("Année", points.map((item) => ({ code: String(item.year), label: String(item.year), value: item.value }))),
        ariaLabel: `${measureLabel} par année · ${scope}`,
        height: CHART_HEIGHT,
        empty: points.length ? null : "Aucune année publiée sur ce périmètre.",
        xTitle: "Année",
      };
    },

    /* — Durée : pas de courbe. Les tranches vont de 7 jours à plus d'un an, et
         une ligne entre elles ferait lire une pente là où il n'y a qu'une
         inégalité de largeur. — */
    duration: () => {
      const rows = rowsOf("duree");
      return categorical("duration", "Durée", `${measureLabel} selon la durée de l’arrêt, ${year}`,
        "Durée indemnisée depuis le début de l’arrêt", "duree", rows,
        [
          { key: "bar", label: "Barres" },
          ...(additiveOn("duree") ? [{ key: "pie", label: "Camembert" }] : []),
        ],
        [
          "Les tranches n’ont pas la même largeur : leurs hauteurs se comparent, elles ne dessinent pas une pente.",
          `Un arrêt est rangé selon sa durée totale depuis son début, mais seules les journées payées dans l’année sont comptées.${
            rows.some((row) => metadata.over_one_year.includes(row.code))
              ? " La tranche « 366 à 731 jours » contient donc aussi des journées d’avant le 366e jour." : ""}`,
          ...peopleNote("duree"),
        ]);
    },

    age: () => {
      const rows = rowsOf("age").filter((row) => row.code !== UNKNOWN);
      return categorical("age", "Âge", `${measureLabel} par âge, ${year}`, "Âge au 31 décembre", "age", rows,
        [
          { key: "bar", label: "Barres" },
          { key: "line", label: "Courbe" },
          ...(additiveOn("age") ? [{ key: "pie", label: "Camembert" }] : []),
        ],
        [
          "La première et la dernière tranche sont ouvertes : elles ne couvrent pas cinq ans.",
          ...unknownNote("age", "Âge inconnu, hors du graphique"),
        ]);
    },

    /* — Sexe : deux courbes, ou les deux valeurs de l'année — */
    sex: () => {
      const offered: FormOption[] = [
        ...(isShare ? [] : [{ key: "line", label: "Courbe" }]),
        { key: "bar", label: "Barres" },
        ...(additiveOn("age") ? [{ key: "pie", label: "Camembert" }] : []),
      ];
      const form = resolveForm(offered, forms.sex);
      const whole = overview.sexes.reduce((sum, item) => sum + (item.values.montant[at] ?? 0), 0);
      const rows: Row[] = overview.sexes.map((item) => {
        const raw = item.values[spec.key][at] ?? null;
        return { code: item.code, label: item.label, value: isShare ? (raw === null || !whole ? null : 100 * raw / whole) : raw };
      });
      const extra = [metadata.sex_limitation];
      if (form !== "line") {
        return categorical("sex", "Sexe", `${measureLabel} selon le sexe, ${year}`, "Sexe", "age", rows, offered, extra);
      }
      const kept = overview.years.map((item, index) => ({ year: item, index }))
        .filter(({ index }) => overview.sexes.some((item) => item.values[spec.key][index] !== null));
      const series: ChartSeries[] = overview.sexes.map((item, colorIndex) => ({
        key: item.code, label: item.label, isOther: false, colorIndex,
        values: kept.map(({ index }) => item.values[spec.key][index]),
      }));
      return {
        key: "sex", nav: "Sexe", title: `${measureLabel} selon le sexe`,
        caveats: [...base, ...pairNote, ...extra],
        forms: offered, form,
        option: buildOption({
          form: "line", categories: kept.map((item) => item.year), series, kind, unitLabel, tokens,
          directLabels: true, xTitle: "Année",
        }),
        table: {
          columns: ["Année", ...series.map((item) => item.label)],
          rows: kept.map((item, row) => [String(item.year), ...series.map((serie) => formatArrets(serie.values[row], textKind))]),
        },
        ariaLabel: `${measureLabel} par année et par sexe · ${scope}`,
        height: CHART_HEIGHT, empty: null, xTitle: "Année",
        legend: series.map((item, index) => ({
          key: item.key, label: item.label, color: tokens.series[index % tokens.series.length],
        })),
      };
    },

    territory: () => {
      const regions = rowsOf("region").filter((row) => row.code !== UNKNOWN);
      const departments = rowsOf("departement").filter((row) => row.code !== UNKNOWN);
      const offered: FormOption[] = [
        { key: "map", label: "Carte" },
        { key: "rank", label: "Régions" },
        ...(departments.length ? [{ key: "rank_department", label: "Départements" }] : []),
      ];
      const form = resolveForm(offered, forms.territory);
      const sizeNote = spec.additive_axes.length && !isShare
        ? ["Un total suit d’abord la taille du territoire. Pour comparer des territoires, prendre le montant moyen par journée ou la durée moyenne."]
        : [];
      const extra = ["Le territoire est celui de la caisse d’affiliation.", ...sizeNote, ...peopleNote("region"),
        ...unknownNote("region", "Région inconnue, hors du graphique")];
      const title = `${measureLabel} par territoire, ${year}`;
      if (form === "rank_department") {
        const ranked = [...departments].filter((row) => row.value !== null)
          .sort((left, right) => (right.value ?? 0) - (left.value ?? 0));
        const shown = ranked.slice(0, DEPARTMENTS_SHOWN);
        return categorical("territory", "Territoire", title, "Département", "departement", ranked, offered,
          [...extra, ...(ranked.length > shown.length
            ? [`Les ${shown.length} départements les plus élevés sur ${ranked.length} ; le tableau les porte tous.`] : [])],
          shown);
      }
      if (form === "rank") {
        return categorical("territory", "Territoire", title, "Région", "region", regions, offered, extra);
      }
      const drawn = regions.filter((row) => row.value !== null && Number(row.code) >= 11);
      const empty = emptyOf("region", regions) ?? (mapReady ? null : mapError);
      return {
        key: "territory", nav: "Territoire", title,
        caveats: [...base, ...pairNote, ...extra,
          "Les départements d’outre-mer sont hors du cadrage métropolitain de la carte ; le classement les porte."],
        forms: offered, form,
        option: mapReady && drawn.length ? mapOption({
          rows: drawn.map((row) => ({ code: row.code, label: row.label, value: row.value as number })),
          highlighted: null, kind, tokens,
        }) : null,
        table: table("Région", regions),
        ariaLabel: `${title} · ${scope}`,
        height: MAP_HEIGHT, empty, xTitle: "Région",
      };
    },

    sector: () => {
      const rows = rowsOf("naf").filter((row) => row.code !== UNKNOWN);
      return categorical("sector", "Secteur", `${measureLabel} par secteur de l’employeur, ${year}`,
        "Secteur d’activité (NAF)", "naf", rows,
        [{ key: "rank", label: "Classement" }],
        [metadata.naf_limitation,
          "Un total suit la taille du secteur : sans effectif salarié dans la source, il ne dit pas un risque.",
          ...peopleNote("naf"), ...unknownNote("naf", "Secteur inconnu, hors du graphique")]);
    },
  };

  return offeredReadings(overview, measure).map(({ key }) => build[key]());
}

export type ArretsHighlight = { key: string; label: string; value: string };

/** Trois repères : le niveau, sa variation, et ce que pèsent les arrêts de plus
 *  d'un an — le seul seuil qu'une réforme vient de déplacer. */
export function arretsHighlights(
  metadata: ArretsMetadata, overview: ArretsOverview | null, measure: ArretsChoice, year: number,
): ArretsHighlight[] {
  if (!overview) return [];
  const key = measure === "part" ? "montant" : measure;
  const spec = metadata.measures.find((item) => item.key === key)!;
  const total = overview.axes.age?.total ?? overview.axes.duree?.total;
  const at = overview.years.indexOf(year);
  const now = total?.[key][at] ?? null;
  const before = at > 0 ? total?.[key][at - 1] ?? null : null;
  const list: ArretsHighlight[] = [
    { key: "level", label: `${spec.label} · ${year}`, value: formatArrets(now, spec.kind) },
  ];
  if (now !== null && before) {
    list.push({ key: "change", label: `par rapport à ${year - 1}`,
      value: formatValue(100 * (now / before - 1), "percent", true) });
  }
  const duration = overview.axes.duree;
  const whole = duration?.total[key][at];
  const long = duration?.items.filter((item) => metadata.over_one_year.includes(item.code)) ?? [];
  if (whole && long.length && spec.additive_axes.includes("duree")) {
    const sum = long.reduce((value, item) => value + (item.values[key][at] ?? 0), 0);
    list.push({ key: "long", label: "pour les arrêts de plus d’un an",
      value: formatValue(100 * sum / whole, "percent") });
  }
  return list;
}
