/** Population · Comparer — plusieurs périmètres de population dans le temps.
 *
 *  Les gestes sont ceux des autres bases : ① ce qu'on compare et en quoi on le
 *  mesure, le rail des séries, ② le périmètre commun, puis le graphique. Le
 *  modèle (`compare.ts`) décide des formes licites.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getPopulationOverview } from "../api";
import { ChartShell } from "../components/ChartShell";
import { ChoiceButtons, CompareChoice, CompareQuestionPanel, StepHead } from "../components/CompareQuestion";
import { SeriesRail, hasMixedPopulations, seriesName, type SeriesEntry, type SeriesScope } from "../components/SeriesRail";
import { paletteColor, useChartTokens } from "../charts/tokens";
import type { PopulationMetadata } from "../types";
import {
  COMPARE_AXES, MAX_COMPARED, buildPopulationCompare, compareCatalogue, openingSelection, overlaps,
  scopeFields, seriesScope, type CompareAxis, type ComparedSeries,
} from "./compare";
import type { PopulationMeasure } from "./model";

type Props = {
  metadata: PopulationMetadata;
  startYear: number;
  year: number;
  region: string;
  age: string;
  sex: string;
  measure: PopulationMeasure;
  measureControl: ReactNode;
  /** La carte des filtres de la page, posée sous « Sur quel périmètre ? ». */
  scopeCard: ReactNode;
  scopeLabel: string;
  sourceLine: string;
  routeVersion: number;
  onOpenExtraction: () => void;
};

const SERIES_COUNTS = [3, 5, 8] as const;
const FRANCE = "99";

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

export function CompareSection({
  metadata, startYear, year, region, age, sex, measure, measureControl, scopeCard, scopeLabel,
  sourceLine, routeVersion, onOpenExtraction,
}: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();

  const [axis, setAxis] = useState<CompareAxis>(() => {
    const raw = params.get("compare_by");
    return COMPARE_AXES.some((item) => item.value === raw) ? raw as CompareAxis : "region";
  });
  const [entries, setEntries] = useState<SeriesEntry[]>(() => entriesFromParams(params));
  const [count, setCount] = useState(3);
  const [view, setView] = useState(params.get("view_compare") ?? "line");
  const [weights, setWeights] = useState<Record<string, number | null>>({});
  const [compared, setCompared] = useState<ComparedSeries[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const base = useMemo<SeriesScope>(() => ({ region, age, sex }), [region, age, sex]);
  const catalogue = useMemo(() => compareCatalogue(metadata, axis, weights), [metadata, axis, weights]);
  const fields = useMemo(() => scopeFields(metadata, axis), [metadata, axis]);

  // Le poids des territoires au millésime, pour classer la recherche et
  // désigner les trois plus peuplés à l'ouverture.
  useEffect(() => {
    const controller = new AbortController();
    getPopulationOverview({ year, start_year: year, end_year: year, region: FRANCE, age, sex }, controller.signal)
      .then((next) => setWeights(Object.fromEntries(next.territories.map((item) => [item.code, item.population]))))
      .catch(() => null);
    return () => controller.abort();
  }, [year, age, sex]);

  // Ce qui n'est plus au catalogue de l'axe s'en va ; une liste vide reprend
  // la sélection d'ouverture.
  useEffect(() => {
    if (!catalogue.length || (axis === "region" && !Object.keys(weights).length)) return;
    setEntries((current) => {
      const valid = current.filter((entry) => catalogue.some((item) => item.code === entry.code));
      if (valid.length === current.length && valid.length) return current;
      return valid.length ? valid : openingSelection(catalogue, axis, count);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogue, axis]);

  const scopes = useMemo(() => entries.map((entry) => seriesScope(entry, base, axis)), [entries, base, axis]);
  const fetchKey = JSON.stringify([scopes, startYear, year]);

  useEffect(() => {
    if (!entries.length) { setCompared([]); return; }
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all(scopes.map((scope, index) => getPopulationOverview(
      { year, start_year: startYear, end_year: year, ...scope }, controller.signal,
    ).then((next): ComparedSeries => ({
      label: seriesName(entries[index], catalogue, base, fields),
      annual: next.annual,
    }))))
      .then((rows) => { if (active) setCompared(rows); })
      .catch((reason: Error) => {
        if (active && reason.name !== "AbortError") { setError(reason.message); setCompared([]); }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchKey]);

  // Les noms suivent le rail sans relire le serveur.
  const named = compared.map((item, index) => (entries[index]
    ? { ...item, label: seriesName(entries[index], catalogue, base, fields) } : item));

  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    next.set("compare_by", axis);
    next.set("view_compare", view);
    const names = entries.map((entry) => entry.name?.trim() || null);
    const written = entries.map((entry) => entry.scope ?? null);
    if (entries.length) next.set("compare", entries.map((entry) => entry.code).join("~"));
    else next.delete("compare");
    if (names.some(Boolean)) next.set("series_names", JSON.stringify(names)); else next.delete("series_names");
    if (written.some(Boolean)) next.set("series_scopes", JSON.stringify(written)); else next.delete("series_scopes");
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [axis, entries, view]);

  const mixed = hasMixedPopulations(entries, base, fields);
  const disjoint = !overlaps(metadata, scopes);
  const input = {
    compared: named, measure, disjoint, mixed, scopeLabel, view, limitations: metadata.limitations,
  };
  const current = buildPopulationCompare({ ...input, tokens });

  // Les avertissements de comparabilité restent sous le graphique, visibles.
  const firstShared = (() => {
    const lists = named.map((item) => item.annual
      .filter((row) => (measure === "share" ? row.share : row.population) !== null).map((row) => row.year));
    return lists.length ? Math.min(...lists.reduce((all, next) => all.filter((value) => next.includes(value)))) : null;
  })();
  const shortened = !loading && firstShared !== null && Number.isFinite(firstShared) && firstShared > startYear;
  const ruptureDrom = startYear < 1990 && (firstShared ?? startYear) < 1990
    && scopes.some((scope) => scope.region === FRANCE);
  const notes = [
    ...(mixed ? ["Une ou plusieurs séries portent leur propre périmètre : elles ne décrivent pas la même population et ne s’additionnent pas."] : []),
    ...(shortened ? [`Période ramenée à ${firstShared}–${year} : une série n’est pas publiée avant (Mayotte n’entre dans la source qu’en 2014, les DROM en 1990).`] : []),
    ...(ruptureDrom ? ["« France entière » change de champ en 1990 : avant, métropole seule ; le saut de 1990 est l’entrée des DROM, pas une hausse de population."] : []),
  ];

  const valueOf = (_entry: SeriesEntry, index: number) => {
    const rows = named[index]?.annual ?? [];
    const last = [...rows].reverse().find((row) => (measure === "share" ? row.share : row.population) !== null);
    return last ? (measure === "share" ? last.share : last.population) : null;
  };

  return <>
    <CompareQuestionPanel measure={measureControl}>
      <CompareChoice label="Selon">
        <ChoiceButtons options={COMPARE_AXES} value={axis} onChange={(next) => { setEntries([]); setAxis(next); }} />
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
      valueOf={valueOf}
      kind={measure === "share" ? "percent" : "quantity"}
      other={null}
      count={count}
      counts={SERIES_COUNTS}
      onCountChange={(next) => { setCount(next); setEntries(openingSelection(catalogue, axis, next)); }}
    />

    <StepHead number={2} title="Sur quel périmètre ?" />
    {scopeCard}

    {error ? <div className="analysis-error"><strong>La comparaison n’a pas pu être calculée</strong><span>{error}</span></div> : null}

    <ChartShell
      title={current.title}
      forms={current.forms}
      form={current.form}
      onForm={setView}
      height={current.height}
      option={current.option}
      exportOption={(palette) => buildPopulationCompare({ ...input, tokens: palette }).option ?? current.option!}
      empty={loading ? null : current.empty}
      loading={loading}
      ariaLabel={current.ariaLabel}
      legend={current.legend}
      afterChart={notes.length ? <p className="damir-note">{notes.join(" ")}</p> : null}
      tableColumns={current.table.columns}
      tableRows={current.table.rows}
      caveats={current.caveats}
      sourceLine={sourceLine}
      filenamePrefix="population-comparaison"
      scope={scopeLabel}
      onExtract={onOpenExtraction}
      className="csp-stage"
    />
  </>;
}
