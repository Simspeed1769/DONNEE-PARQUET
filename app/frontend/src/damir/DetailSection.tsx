/** Variables : celles que le cube principal ne porte pas.
 *
 *  Une base à la fois : deux bases ne se croisent pas, et l'écran ne laisse pas
 *  croire le contraire. Le périmètre de prestations et la période sont ceux de
 *  DAMIR, communs aux trois sections ; les filtres de population ne le sont pas,
 *  parce que toutes les bases n'ont pas les mêmes colonnes — et c'est dit.
 */

import { useEffect, useMemo, useState } from "react";
import { getDetailView, getHierarchy } from "../api";
import { ChartShell } from "../components/ChartShell";
import { ChoiceSelect } from "../components/ChoiceSelect";
import { MultiSelect } from "../components/MultiSelect";
import { useFrenchMap } from "../charts/frenchMap";
import { useChartTokens } from "../charts/tokens";
import type { HierarchyOptions } from "../types";
import {
  SERVICE, buildDetailReading, detailHighlights, offeredMeasures, offeredReadings,
  type DetailMetadata, type DetailReadingKey, type DetailView,
} from "./detail";
import type { SectionProps } from "./PanoramaSection";
import "../arrets/arrets.css";
import "./detail.css";

type Props = SectionProps & { detail: DetailMetadata };

const NONE = "";
const EMPTY_OPTIONS: HierarchyOptions = { posts: [], sub_posts: [], services: [] };

function filtersFromAddress(params: URLSearchParams): Record<string, number[]> {
  const result: Record<string, number[]> = {};
  params.forEach((raw, name) => {
    if (name.startsWith("dv_f_")) result[name.slice(5)] = raw.split(",").map(Number).filter(Number.isFinite);
  });
  return result;
}

export function DetailSection({ detail, filters, setFilters, measureKey, onOpenExtraction, routeVersion }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const { ready: mapReady, error: mapError } = useFrenchMap();

  const [baseKey, setBaseKey] = useState(() => params.get("dv_base") ?? "");
  const base = detail.bases.find((item) => item.key === baseKey) ?? detail.bases[0];
  const [variableAsked, setVariable] = useState(() => params.get("dv_variable") ?? "");
  const [splitAsked, setSplit] = useState(() => params.get("dv_split") ?? NONE);
  const [measureAsked, setMeasure] = useState(() => params.get("dv_measure") ?? measureKey);
  const [yearAsked, setYear] = useState(() => Number(params.get("dv_year")) || 0);
  const [readingAsked, setReading] = useState<DetailReadingKey>(() => (params.get("dv_view") ?? "split") as DetailReadingKey);
  const [picked, setPicked] = useState<Record<string, number[]>>(() => filtersFromAddress(params));
  const [forms, setForms] = useState<Partial<Record<DetailReadingKey, string>>>({});
  const [filtersOpen, setFiltersOpen] = useState(false);

  const variableOptions = [
    ...base.variables.map((item) => ({ value: item.key, label: item.label })),
    { value: SERVICE, label: "Prestation" },
  ];
  const known = (key: string) => variableOptions.some((item) => item.value === key);
  const variable = known(variableAsked) ? variableAsked : known(base.default) ? base.default : variableOptions[0].value;
  const split = splitAsked && known(splitAsked) && splitAsked !== variable ? splitAsked : NONE;
  // Un filtre posé sur une variable que la base n'a pas ne la suit pas.
  const active = Object.fromEntries(Object.entries(picked)
    .filter(([key, codes]) => codes.length && base.variables.some((item) => item.key === key)));

  const years = base.years.filter((item) => item >= filters.start_year && item <= filters.end_year);
  const year = years.includes(yearAsked) ? yearAsked : years.at(-1) ?? filters.end_year;
  // Un grand poste que la base ne couvre pas n'est pas un périmètre vide : la
  // liste affiche alors « Tous les grands postes », et c'est ce qui est lu.
  const covered = filters.grand_post !== null && base.grand_posts.includes(filters.grand_post);
  const dropped = filters.grand_post !== null && !covered;
  const scope = {
    base: base.key, start_year: filters.start_year, end_year: filters.end_year,
    grand_post: covered ? filters.grand_post : null, post: covered ? filters.post : null,
    sub_post: covered ? filters.sub_post : null, service_codes: covered || !filters.grand_post ? filters.service_codes : [],
    filters: active,
  };
  const scopeKey = JSON.stringify(scope);

  const [options, setOptions] = useState<HierarchyOptions>(EMPTY_OPTIONS);
  useEffect(() => {
    const controller = new AbortController();
    getHierarchy(scope.grand_post, scope.post, scope.sub_post, controller.signal)
      .then(setOptions)
      .catch((reason: Error) => { if (reason.name !== "AbortError") setOptions(EMPTY_OPTIONS); });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope.grand_post, scope.post, scope.sub_post]);

  const [view, setView] = useState<DetailView | null>(null);
  const [cross, setCross] = useState<DetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    setLoading(true);
    setError(null);
    getDetailView({ ...scope, variable, split: null }, controller.signal)
      .then((next) => { if (alive) setView(next); })
      .catch((reason: Error) => { if (alive && reason.name !== "AbortError") { setError(reason.message); setView(null); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, variable]);
  useEffect(() => {
    setCross(null);
    if (!split) return;
    const controller = new AbortController();
    let alive = true;
    getDetailView({ ...scope, variable, split, end_year: year }, controller.signal)
      .then((next) => { if (alive) setCross(next); })
      .catch((reason: Error) => { if (alive && reason.name !== "AbortError") setError(reason.message); });
    return () => { alive = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, variable, split, year]);

  // Une réponse d'une autre base ou d'une autre variable n'est jamais dessinée.
  const current = view && view.base === base.key && view.variable === variable ? view : null;
  const measures = offeredMeasures(current);
  const measure = measures.find((item) => item.key === measureAsked) ?? measures[0] ?? null;
  const refused = current?.measures.find((item) => item.unavailable_reason)?.unavailable_reason;
  const readings = offeredReadings(Boolean(split));
  const reading = (readings.some((item) => item.key === readingAsked) ? readingAsked : "split") as DetailReadingKey;

  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    [...next.keys()].filter((name) => name.startsWith("dv_f_")).forEach((name) => next.delete(name));
    Object.entries(active).forEach(([key, codes]) => next.set(`dv_f_${key}`, codes.join(",")));
    Object.entries({
      dv_base: base.key, dv_variable: variable, dv_split: split, dv_measure: measureAsked,
      dv_year: String(year), dv_view: reading,
    }).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  });

  const input = { base, view: current, cross, measure, year, mapReady, mapError, forms };
  const chart = buildDetailReading({ ...input, tokens }, reading);
  const filterText = Object.entries(active).map(([key, codes]) => {
    const item = base.variables.find((candidate) => candidate.key === key)!;
    return codes.length === 1
      ? item.options.find((option) => option.code === codes[0])?.label ?? item.label
      : `${item.label} : ${codes.length} modalités`;
  });
  const serviceText = scope.service_codes.length
    ? `prestation${scope.service_codes.length > 1 ? "s" : ""} ${scope.service_codes.join(", ")}` : "";
  const scopeText = [
    base.label, scope.sub_post ?? scope.post ?? scope.grand_post ?? "Toutes prestations", serviceText, ...filterText,
  ].filter(Boolean).join(" · ");
  const population = filters.regions.length || filters.ages.length || filters.sexes.length || filters.insurances.length
    || filters.envelopes.length || filters.sectors.length || filters.facilities.length || filters.motives.length
    || filters.c2s.length || filters.ald !== null;
  const patch = (partial: Partial<typeof filters>) => setFilters((value) => ({ ...value, ...partial }));

  const extract = () => {
    const next = new URLSearchParams({
      source: "detail", base: base.key,
      dimensions: ["year", variable, ...(split ? [split] : [])].join(","), measures: measure?.key ?? "reimbursed",
      start_year: String(filters.start_year), end_year: String(filters.end_year),
    });
    (["grand_post", "post", "sub_post"] as const).forEach((key) => { if (scope[key]) next.set(key, scope[key] as string); });
    if (scope.service_codes.length) next.set("service_codes", scope.service_codes.join(","));
    Object.entries(active).forEach(([key, codes]) => next.set(`dv_f_${key}`, codes.join(",")));
    onOpenExtraction(next);
  };

  return (
    <>
      <div className="time-basis-controls">
        <span>Base</span>
        <div className="pathology-toggle" role="group" aria-label="Base de variables">
          {detail.bases.map((item) => (
            <button key={item.key} type="button" className={item.key === base.key ? "active" : ""} title={item.hint}
              aria-pressed={item.key === base.key} onClick={() => setBaseKey(item.key)}>{item.label}</button>
          ))}
        </div>
      </div>
      <section className="panel mortality-context">
        <div className="scope-bar-row arrets-filter-row arrets-motifs-row">
          <div className="scope-bar-field"><span>Variable</span>
            <ChoiceSelect label="Variable" value={variable} onChange={setVariable} options={variableOptions} /></div>
          <div className="scope-bar-field"><span>Croiser avec</span>
            <ChoiceSelect label="Croiser avec" value={split}
              onChange={(next) => { setSplit(next); setReading(next ? "cross" : "split"); }}
              options={[{ value: NONE, label: "Aucune" }, ...variableOptions.filter((item) => item.value !== variable)]} /></div>
          <div className="scope-bar-field"><span>Mesure</span>
            <ChoiceSelect label="Mesure" value={measure?.key ?? ""} onChange={setMeasure}
              options={measures.map((item) => ({ value: item.key, label: item.label }))} /></div>
          <div className="scope-bar-field"><span>Année</span>
            <ChoiceSelect label="Année" value={year} onChange={setYear}
              options={[...years].reverse().map((item) => ({ value: item, label: String(item) }))} /></div>
          <div className="scope-bar-field"><span>Grand poste</span>
            <ChoiceSelect label="Grand poste" value={scope.grand_post ?? NONE}
              onChange={(next) => patch({ grand_post: next || null, post: null, sub_post: null, service_codes: [] })}
              options={[{ value: NONE, label: "Tous les grands postes" }, ...base.grand_posts.map((item) => ({ value: item, label: item }))]} /></div>
          <div className="scope-bar-field"><span>Poste</span>
            <ChoiceSelect label="Poste" value={scope.post ?? NONE} disabled={!scope.grand_post}
              onChange={(next) => patch({ post: next || null, sub_post: null, service_codes: [] })}
              options={[{ value: NONE, label: "Tout le grand poste" }, ...options.posts.map((item) => ({ value: item, label: item }))]} /></div>
          <div className="scope-bar-field"><span>Sous-poste</span>
            <ChoiceSelect label="Sous-poste" value={scope.sub_post ?? NONE} disabled={!scope.post}
              onChange={(next) => patch({ sub_post: next || null, service_codes: [] })}
              options={[{ value: NONE, label: "Tout le poste" }, ...options.sub_posts.map((item) => ({ value: item, label: item }))]} /></div>
          <div className="scope-bar-field"><span>Filtres</span>
            <button type="button" className={`scope-bar-more ${filtersOpen ? "open" : ""}`} aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}>
              Filtrer les variables{filterText.length ? <em>{filterText.length}</em> : null}
            </button></div>
        </div>
        {filtersOpen ? (
          <div className="detail-filters">
            {base.variables.map((item) => (
              <MultiSelect key={item.key} label={item.label} searchable={item.options.length > 12}
                options={item.options.map((option) => ({ value: option.code, label: option.label }))}
                value={active[item.key] ?? []} onChange={(codes) => setPicked((value) => ({ ...value, [item.key]: codes }))} />
            ))}
            {filterText.length ? <button type="button" className="scope-bar-reset" onClick={() => setPicked({})}>Retirer les filtres</button> : null}
          </div>
        ) : null}
        <div className={`pathology-loading-track ${loading ? "active" : ""}`}><span /></div>
      </section>

      {population ? <p className="damir-note">Les filtres de population du Panorama ne s’appliquent pas ici : utilisez « Filtrer les variables ».</p> : null}
      {dropped ? <p className="damir-note">« {filters.grand_post} » n’est pas dans cette base : tous ses grands postes sont lus.</p> : null}
      {refused ? <p className="damir-note">Volume, dénombrement et montants moyens ne sont pas proposés : {refused.charAt(0).toLocaleLowerCase("fr-FR") + refused.slice(1)}</p> : null}
      {error ? <div className="analysis-error"><strong>Les variables n’ont pas pu être lues</strong><span>{error}</span></div> : null}

      {chart ? (
        <ChartShell
          kicker={base.label}
          scopeLine={`${scopeText} · ${reading === "evolution" ? `${filters.start_year}–${filters.end_year}` : year}`}
          highlights={detailHighlights(current, measure, year)}
          title={chart.title}
          readings={readings}
          reading={reading}
          onReading={(key) => setReading(key as DetailReadingKey)}
          forms={chart.forms}
          form={chart.form}
          onForm={(key) => setForms((value) => ({ ...value, [reading]: key }))}
          height={chart.height}
          option={chart.option}
          exportOption={(palette) => buildDetailReading({ ...input, tokens: palette }, reading)?.option ?? chart.option!}
          empty={chart.empty}
          loading={loading}
          ariaLabel={chart.ariaLabel}
          legend={chart.legend}
          tableColumns={chart.table.columns}
          tableRows={chart.table.rows}
          caveats={chart.caveats}
          sourceLine={`Source · ${detail.source} · année de soins · variable ${base.variables.find((item) => item.key === variable)?.source ?? "PRS_NAT"}`}
          filenamePrefix="damir_variables"
          scope={`${scopeText} · ${year}`}
          onExtract={extract}
          className="mortality-stage"
        />
      ) : null}
    </>
  );
}
