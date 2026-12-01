/** Plusieurs modalités des arrêts de travail mises en regard.
 *
 *  Les gestes sont ceux des autres bases — le rail « Ce que je compare », un
 *  périmètre réglable série par série, le repli « Reste du périmètre ». Une
 *  seule chose en plus : on choisit d'abord **selon quoi** comparer.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChoiceButtons, CompareChoice, CompareQuestionPanel, StepHead } from "../components/CompareQuestion";
import { getArretsOverview } from "../api";
import { ChartShell } from "../components/ChartShell";
import {
  SeriesRail, hasMixedPopulations, seriesName, type SeriesEntry, type SeriesScope,
} from "../components/SeriesRail";
import { paletteColor, useChartTokens } from "../charts/tokens";
import {
  MAX_COMPARED, buildArretsCompare, compareCatalogue, comparedMeasure, isAdditive, openingSelection,
  overviewKey, scopeFields, scopeOf, seriesValues, type CompareAxis,
} from "./compare";
import type { ArretsChoice, ArretsMetadata, ArretsOverview } from "./model";

type Props = {
  metadata: ArretsMetadata;
  /** Le risque de l'écran : le périmètre commun des séries. */
  risk: string;
  measure: ArretsChoice;
  year: number;
  routeVersion: number;
  onOpenExtraction: (params: URLSearchParams) => void;
  /** La carte des filtres de la page, posée sous « Sur quel périmètre ? ». */
  scopeCard: ReactNode;
  /** Le choix de la mesure, posé dans le bloc « Que comparez-vous ? ». */
  measureControl: ReactNode;
};

const SERIES_COUNTS = [2, 5, 8] as const;

function readList<T>(params: URLSearchParams, key: string): T[] {
  try {
    const parsed = JSON.parse(params.get(key) ?? "[]");
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch { return []; }
}

function entriesFromParams(params: URLSearchParams): SeriesEntry[] {
  const codes = (params.get("compare") ?? "").split("~").filter(Boolean);
  const names = readList<string | null>(params, "series_names");
  const scopes = readList<SeriesScope | null>(params, "series_scopes");
  return codes.slice(0, MAX_COMPARED).map((code, index) => ({
    code, name: names[index] ?? undefined, scope: scopes[index] ?? undefined,
  }));
}

export function CompareSection({ metadata, risk, measure, year, routeVersion, onOpenExtraction, scopeCard, measureControl }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const riskInfo = metadata.risks.find((item) => item.key === risk);

  const [axis, setAxis] = useState<CompareAxis>(() => (params.get("axis") ?? "duree") as CompareAxis);
  const [entries, setEntries] = useState<SeriesEntry[]>(() => entriesFromParams(params));
  const [count, setCount] = useState(2);
  const [view, setView] = useState(params.get("view_compare") ?? "line");
  const [showOther, setShowOther] = useState(params.get("other") === "1");
  const [overviews, setOverviews] = useState<Record<string, ArretsOverview>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const base = useMemo<SeriesScope>(() => ({ risk, population: "ensemble" }), [risk]);
  const shared = overviews[overviewKey(risk, "ensemble")];

  // Seuls les axes que ce risque publie sont offerts.
  const axes = useMemo(() => [
    ...metadata.axes.filter((item) => !shared || shared.axes[item.key]).map((item) => ({ value: item.key as CompareAxis, label: item.label })),
    { value: "risque" as CompareAxis, label: "Risque" },
  ], [metadata, shared]);
  const activeAxis: CompareAxis = axes.some((item) => item.value === axis) ? axis : "duree";
  const catalogue = useMemo(() => compareCatalogue(metadata, shared, activeAxis), [metadata, shared, activeAxis]);
  const fields = useMemo(() => scopeFields(metadata, activeAxis), [metadata, activeAxis]);

  // Les modalités d'un axe n'ont pas de sens sur un autre, ni forcément d'un
  // risque à l'autre : ce qui n'est plus au catalogue s'en va.
  useEffect(() => {
    if (!catalogue.length) return;
    setEntries((current) => {
      const valid = current.filter((entry) => catalogue.some((item) => item.code === entry.code));
      if (valid.length === current.length && valid.length) return current;
      return valid.length ? valid : openingSelection(catalogue, activeAxis, count);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogue, activeAxis]);

  /** Les combinaisons risque × population que les séries demandent et que la
   *  source publie. Une combinaison non publiée ne part pas au serveur. */
  const needed = useMemo(() => {
    const keys = new Set([overviewKey(risk, "ensemble")]);
    entries.forEach((entry) => {
      const scope = scopeOf(entry, base, activeAxis);
      const info = metadata.risks.find((item) => item.key === scope.risk);
      if (info?.populations.includes(scope.population)) keys.add(overviewKey(scope.risk, scope.population));
    });
    return [...keys].sort().join(" ");
  }, [entries, base, activeAxis, metadata, risk]);

  useEffect(() => {
    const missing = needed.split(" ").filter((key) => !overviews[key]);
    if (!missing.length) { setLoading(false); return; }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all(missing.map((key) => {
      const [wantedRisk, population] = key.split("|");
      return getArretsOverview({ risk: wantedRisk, population }, controller.signal).then((next) => [key, next] as const);
    }))
      .then((rows) => { if (active) setOverviews((current) => ({ ...current, ...Object.fromEntries(rows) })); })
      .catch((reason: Error) => { if (active && reason.name !== "AbortError") setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needed]);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    next.set("axis", activeAxis);
    next.set("view_compare", view);
    next.set("other", showOther ? "1" : "0");
    const put = (key: string, list: Array<unknown>, written: string) => {
      if (list.some(Boolean)) next.set(key, written); else next.delete(key);
    };
    const names = entries.map((entry) => entry.name?.trim() || null);
    const scopes = entries.map((entry) => entry.scope ?? null);
    put("compare", entries, entries.map((entry) => entry.code).join("~"));
    put("series_names", names, JSON.stringify(names));
    put("series_scopes", scopes, JSON.stringify(scopes));
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [activeAxis, entries, view, showOther]);

  const { share, spec } = comparedMeasure(metadata, measure, activeAxis);
  const names = entries.map((entry) => seriesName(entry, catalogue, base, fields));
  const values = entries.map((entry) => {
    const scope = scopeOf(entry, base, activeAxis);
    return seriesValues(overviews[overviewKey(scope.risk, scope.population)], activeAxis, entry.code, spec, share);
  });
  const years = shared?.years ?? [];
  const mixed = hasMixedPopulations(entries, base, fields);
  const absent = loading ? [] : names.filter((_, index) => values[index].length > 0
    ? !values[index].some((value) => value !== null) : true);

  // Le reste n'existe que sur un tout publié, une fois, dans un seul périmètre.
  const distinct = new Set(entries.map((entry) => entry.code)).size === entries.length;
  const otherAvailable = activeAxis !== "risque" && !mixed && distinct && isAdditive(activeAxis, spec, share, entries);
  const total = showOther && otherAvailable
    ? shared?.axes[activeAxis]?.total[spec.key] ?? null : null;

  const scopeLabel = activeAxis === "risque" ? "total de chaque risque" : riskInfo?.label ?? "";
  const caveats = [
    ...metadata.limitations,
    ...(activeAxis === "risque" ? [] : riskInfo?.limitations ?? []),
    ...(activeAxis === "risque" ? ["La maladie contient déjà le temps partiel thérapeutique : ces deux risques ne s’additionnent pas."] : []),
    ...(spec.key === "beneficiaires" && !isAdditive(activeAxis, spec, share, entries)
      ? ["Les personnes ne s’additionnent pas : une même personne peut compter dans plusieurs séries."] : []),
    ...(activeAxis === "naf" ? [metadata.naf_limitation] : []),
  ];
  const input = {
    metadata, axis: activeAxis, measure, entries, names, values, total, years, mixed, view, scopeLabel, caveats,
  };
  const current = buildArretsCompare({ ...input, tokens });
  const at = years.indexOf(year);
  const sourceLine = `Source · ${metadata.source} · ${metadata.scope}`;

  return (
    <>
      <CompareQuestionPanel measure={measureControl}>
        <CompareChoice label="Selon">
          <ChoiceButtons options={axes} value={activeAxis} onChange={(next) => { setEntries([]); setAxis(next); }} />
        </CompareChoice>
      </CompareQuestionPanel>
      <SeriesRail
        catalogue={catalogue}
        entries={entries}
        onChange={setEntries}
        maximum={MAX_COMPARED}
        noun="série"
        nounPlural="séries"
        fields={fields}
        base={base}
        baseLabel={scopeLabel}
        colorOf={(index) => paletteColor(tokens, index, entries.length)}
        valueOf={(_entry, index) => values[index]?.[at] ?? null}
        kind={share ? "percent" : spec.kind === "days" ? "quantity" : spec.kind}
        other={otherAvailable ? { label: "Reste du périmètre", on: showOther, onToggle: setShowOther, color: tokens.seriesOther } : null}
        count={count}
        counts={SERIES_COUNTS}
        onCountChange={(next) => { setCount(next); setEntries(openingSelection(catalogue, activeAxis, next)); }}
      />
      <StepHead number={2} title="Sur quel périmètre ?" />
      {scopeCard}
      {error ? <div className="analysis-error"><strong>La comparaison n’a pas pu être lue</strong><span>{error}</span></div> : null}
      <ChartShell
        kicker={activeAxis === "risque" ? undefined : riskInfo?.label}
        scopeLine="Régime général hors indépendants"
        title={current.title}
        forms={current.forms}
        form={current.form}
        onForm={setView}
        height={current.height}
        option={loading && !shared ? null : current.option}
        exportOption={(palette) => buildArretsCompare({ ...input, tokens: palette }).option ?? current.option!}
        empty={loading ? null : current.empty}
        loading={loading}
        ariaLabel={current.ariaLabel}
        legend={current.legend}
        afterChart={mixed || absent.length ? (
          <p className="damir-note">
            {mixed ? "Une ou plusieurs séries portent leur propre périmètre : elles ne décrivent pas la même population et ne s’additionnent pas. " : ""}
            {absent.length ? `Non publié à la source, donc absent du graphique : ${absent.join(", ")}.` : ""}
          </p>
        ) : null}
        tableColumns={current.table.columns}
        tableRows={current.table.rows}
        caveats={current.caveats}
        sourceLine={sourceLine}
        filenamePrefix="arrets_de_travail_comparaison"
        scope={scopeLabel}
        onExtract={() => onOpenExtraction(new URLSearchParams({
          source: "arrets", risk: activeAxis === "risque" ? "__all__" : risk,
          axis: activeAxis === "risque" ? "age" : activeAxis,
        }))}
        className="mortality-stage"
      />
    </>
  );
}
