/* ────────────────────────────────────────────────────────────────────────────
   THESIS: le Panorama montre **une prestation**, sous six angles. Il ne
   demande plus quelle dimension observer — question à laquelle personne ne
   savait répondre, et dont la réponse ne disait pas ce qu'on mesurait. Deux
   choix suffisent : quelle prestation, quel indicateur.
   OWN-WORLD: le monde DAMIR existant, hérité sans retouche — papier chaud,
   encre presque noire, accent rouge Forsides, palette de séries validée pour
   les visions atypiques dans les deux thèmes.
   STORY: le visiteur choisit sa prestation dans la hiérarchie qu'il connaît,
   son indicateur, puis parcourt quatre lectures par onglets — le graphique est
   déjà à l'écran, il n'a rien à faire défiler.
   FIRST VIEWPORT: le titre, la barre de portée sur deux lignes, les onglets et
   le graphique. Rien d'autre : ni phrase de commentaire, ni rappel de montant,
   ni réserve dépliée.
   FORM: fiche d'analyse, la forme des écrans Pathologies / CSP / Mortalité.
   FINISH: unreviewed and undocumented is unfinished; this build ends with the
   finish review, the verdict, and DESIGN.md.
   ──────────────────────────────────────────────────────────────────────────── */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { ECharts } from "echarts/core";
import { getDetailView, runPanorama, type PanoramaRequest } from "../api";
import type { DetailMetadata, DetailView } from "./detail";
import {
  detailScope, resolveChoice, variableGroups, variableHighlights, variableMeasure, variableSlide,
} from "./moreVariables";
import "./moreVariables.css";
import { ScopeBar } from "../components/ScopeBar";
import { InfoHint } from "../components/InfoHint";
import { EChart } from "../charts/EChart";
import { useChartTokens } from "../charts/tokens";
import { OFF_MAP_REGIONS, useFrenchMap } from "../charts/frenchMap";
import { buildSlides, type FormKey, type Slide, type SlideKey } from "../panorama/slides";
import { SOURCE_LINE } from "../panorama/exportSlide";
import { ExportPngButton } from "../components/ExportPngButton";
import { PaletteChoice } from "../components/PaletteChoice";
import { downloadText } from "../api";
import { periodValue, yearValues, type PanoramaResponse } from "../panorama/model";
import type { ExploreMeasure } from "../explore/model";
import type { AdvancedFilters, Metadata } from "../types";
import { csvFromRows, formatValue, motivesShortcutLabel, scopeSubject, writeFilters } from "../utils";

/** Le périmètre et la mesure appartiennent à l'écran DAMIR, pas à la section :
 *  passer d'une section à l'autre est un changement de question, pas de sujet. */
export type SectionProps = {
  metadata: Metadata;
  routeVersion: number;
  filters: AdvancedFilters;
  setFilters: Dispatch<SetStateAction<AdvancedFilters>>;
  measureKey: string;
  setMeasureKey: Dispatch<SetStateAction<string>>;
  onOpenExtraction: (params: URLSearchParams) => void;
  /** Les cubes détaillés, s'ils sont sur ce poste : ils ouvrent l'angle
   *  « Plus de variables ». Absents, l'angle n'existe pas. */
  detail?: DetailMetadata | null;
};

/** Huit sujets au plus : c'est la borne du serveur, et celle au-delà de laquelle
 *  la palette catégorielle ne sépare plus les teintes de façon fiable. */
const MAX_SUBJECTS = 8;
/** `grand_post` n'alimente aucune lecture d'état : il sert à la Décomposition.
 *
 *  Il est demandé **dans la même requête** et non par un appel séparé, parce
 *  que le serveur balaie toutes les facettes en une passe (`_facet_rows`) —
 *  interroger facette par facette relirait le cube autant de fois. La règle du
 *  point 3.5 est tenue : aucune requête supplémentaire. */
const FACETS = ["region", "age", "sex", "sector", "grand_post"];
const SLIDE_KEYS: SlideKey[] = ["evolution", "territory", "age", "sex", "sector", "decomposition", "variables"];

/** Les formes retenues par lecture voyagent dans l'adresse : une analyse
 *  partagée doit revenir sous la forme sous laquelle elle a été composée. */
function formsFromParams(params: URLSearchParams): Partial<Record<SlideKey, FormKey>> {
  const forms: Partial<Record<SlideKey, FormKey>> = {};
  SLIDE_KEYS.forEach((key) => {
    const raw = params.get(`form_${key}`);
    if (raw) forms[key] = raw as FormKey;
  });
  return forms;
}

/** Le périmètre en une ligne.
 *
 *  Il a quitté l'écran — le titre et la barre de portée le disent déjà, chacun
 *  à sa place — mais il reste **dans l'image exportée**, où il est la seule
 *  chose qui empêche une courbe de circuler sans qu'on sache sur quelle
 *  population elle porte.
 */
export function scopeSummary(metadata: Metadata, filters: AdvancedFilters,
                      subjectLabel: string): string {
  const named = (codes: number[], options: Array<{ code: number; label: string }>,
                 whole: string, plural: (count: number) => string): string => {
    if (!codes.length) return whole;
    if (codes.length <= 2) {
      return codes
        .map((code) => options.find((option) => option.code === code)?.label ?? String(code))
        .join(" et ");
    }
    return plural(codes.length);
  };

  return [
    filters.start_year === filters.end_year
      ? String(filters.start_year)
      : `${filters.start_year}–${filters.end_year}`,
    subjectLabel,
    named(filters.regions, metadata.regions, "France entière",
          (count) => `${count} territoires`),
    named(filters.ages, metadata.ages, "tous âges",
          (count) => `${count} tranches d’âge`),
    named(filters.sexes, metadata.sexes, "femmes et hommes",
          (count) => `${count} modalités de sexe`),
    filters.branch || filters.grand_post ? (() => {
      const subject = scopeSubject(metadata, filters);
      return subject === subjectLabel ? null : subject;
    })() : null,
    filters.ald === null ? null : filters.ald ? "ALD uniquement" : "hors ALD",
    filters.motives.length ? motivesShortcutLabel(metadata, filters.motives) ?? named(filters.motives, metadata.motives, "", (count) => `${count} motifs d’exonération`) : null,
    filters.c2s.length ? named(filters.c2s, metadata.c2s, "", (count) => `${count} modalités de C2S`) : null,
  ].filter((part): part is string => Boolean(part)).join(" · ");
}

export function PanoramaSection({
  metadata, routeVersion, filters, setFilters, measureKey, setMeasureKey, onOpenExtraction, detail = null,
}: SectionProps) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const map = useFrenchMap();

  const keys = useMemo(() => SLIDE_KEYS.filter((key) => key !== "variables" || detail), [detail]);
  const [viewAsked, setView] = useState<SlideKey>(() => {
    const raw = params.get("view");
    return SLIDE_KEYS.includes(raw as SlideKey) ? raw as SlideKey : "evolution";
  });
  // L'angle attend les métadonnées détaillées sans perdre l'adresse demandée.
  const view: SlideKey = keys.includes(viewAsked) ? viewAsked : "evolution";
  const [forms, setForms] = useState<Partial<Record<SlideKey, FormKey>>>(() => formsFromParams(params));
  /** Exclure 2020-2021 de l'ajustement de tendance. Vrai par défaut, et
   *  l'adresse ne porte que la **dérogation** : un lien partagé sans ce
   *  paramètre revient donc toujours sur le réglage prudent. */
  const [excludeCovid, setExcludeCovid] = useState(() => params.get("covid") !== "inclus");

  const [response, setResponse] = useState<PanoramaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const stageChart = useRef<ECharts | null>(null);

  /** Le sujet observé **est** la prestation choisie : plus de dimension à
   *  désigner séparément. Une prestation précise devient un sujet à part
   *  entière ; aucune, et le panorama porte sur tout le périmètre décrit par la
   *  hiérarchie — ce qui est exactement ce qu'on attend d'un grand poste. */
  const subjects = useMemo(
    () => filters.service_codes.slice(0, MAX_SUBJECTS).map(String),
    [filters.service_codes],
  );

  const request = useMemo<PanoramaRequest>(() => ({
    ...filters,
    subject_dimension: "service",
    subjects,
    facets: FACETS,
  }), [filters, subjects]);

  const fetchKey = useMemo(() => JSON.stringify(request), [request]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    runPanorama(request, controller.signal)
      .then((next) => { if (active) setResponse(next); })
      .catch((reason: Error) => { if (active && reason.name !== "AbortError") setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchKey]);

  /* — Plus de variables : une base détaillée, lue seulement quand l'angle est ouvert — */

  const [variableAsked, setVariable] = useState(() => params.get("pvar") ?? "");
  const groups = useMemo(() => (detail ? variableGroups(detail, filters.grand_post) : []), [detail, filters.grand_post]);
  const choice = resolveChoice(groups, variableAsked);
  const translated = choice ? detailScope(choice.base, filters) : null;
  const variableKey = choice && translated ? JSON.stringify([choice.value, translated.scope]) : "";
  const [variableView, setVariableView] = useState<DetailView | null>(null);
  const [variableLoading, setVariableLoading] = useState(false);
  const [variableError, setVariableError] = useState<string | null>(null);
  useEffect(() => {
    if (view !== "variables" || !choice || !translated) return;
    const controller = new AbortController();
    let active = true;
    setVariableLoading(true);
    setVariableError(null);
    getDetailView({ ...translated.scope, variable: choice.variable.key, split: null }, controller.signal)
      .then((next) => { if (active) setVariableView(next); })
      .catch((reason: Error) => {
        if (active && reason.name !== "AbortError") { setVariableError(reason.message); setVariableView(null); }
      })
      .finally(() => { if (active) setVariableLoading(false); });
    return () => { active = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, variableKey]);
  // Une réponse d'une autre base ou d'une autre variable n'est jamais dessinée.
  const variableCurrent = variableView && choice && variableView.base === choice.base.key
    && variableView.variable === choice.variable.key ? variableView : null;
  const variableMeasured = variableMeasure(variableCurrent, measureKey);
  const variableYear = translated?.scope.end_year ?? filters.end_year;
  const askedMeasure = [...(variableCurrent?.measures ?? []), ...(response?.measures ?? [])]
    .find((item) => item.key === measureKey);

  // Seul ce qui appartient au Panorama : la section affichée et le périmètre
  // commun sont écrits par l'écran DAMIR, qui les partage entre les sections.
  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    next.set("view", viewAsked);
    if (choice && viewAsked === "variables") next.set("pvar", choice.value);
    else next.delete("pvar");
    SLIDE_KEYS.forEach((key) => {
      const form = forms[key];
      if (form) next.set(`form_${key}`, form);
      else next.delete(`form_${key}`);
    });
    if (excludeCovid) next.delete("covid");
    else next.set("covid", "inclus");
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [viewAsked, forms, excludeCovid, choice?.value]);

  const measure: ExploreMeasure | null = useMemo(
    () => response?.measures.find((item) => item.key === measureKey) ?? response?.measures[0] ?? null,
    [response, measureKey],
  );

  // Une mesure devenue indisponible — un volume quand on compare plusieurs
  // prestations — retombe sur le montant remboursé, toujours lisible, plutôt
  // que d'afficher un chiffre qui additionne des unités incompatibles.
  useEffect(() => {
    if (measure?.unavailable_reason) setMeasureKey("reimbursed");
  }, [measure]);

  const measureFamilies = useMemo(() => {
    const groups = new Map<string, ExploreMeasure[]>();
    response?.measures.forEach((item) => groups.set(item.family, [...(groups.get(item.family) ?? []), item]));
    return [...groups.entries()];
  }, [response]);

  const selectedRegion = filters.regions.length === 1 ? String(filters.regions[0]) : null;

  /* La description des lectures vit à part de la palette : l'écran les assemble
     avec le thème courant, l'export les réassemble en clair. */
  /** Les taux de liquidation, réduits aux années affichées.
   *
   *  Passés aux lectures plutôt que lus par elles : une réserve doit pouvoir
   *  s'écrire hors de l'application, et l'export PNG la réassemble sans accès
   *  aux métadonnées. */
  const completenessByYear = useMemo(() => {
    const table: Record<number, number> = {};
    metadata.reliability.completeness?.forEach((item) => {
      if (item.ratio !== null) table[item.year] = Math.round(item.ratio * 100);
    });
    return table;
  }, [metadata]);

  const slidesInput = useMemo(() => (response && measure ? {
    response,
    measure,
    consolidatedThrough: metadata.reliability.consolidated_through,
    completenessByYear,
    excludeCovid,
    highlightedRegion: selectedRegion,
    forms,
  } : null), [response, measure, metadata, completenessByYear, excludeCovid, selectedRegion, forms]);

  const slides = useMemo<Slide[]>(
    () => (slidesInput ? buildSlides({ ...slidesInput, tokens }) : []),
    [slidesInput, tokens],
  );

  const buildVariable = useCallback((palette: typeof tokens) => (
    choice && variableCurrent && variableMeasured ? variableSlide({
      base: choice.base, variable: choice.variable, view: variableCurrent, measure: variableMeasured,
      year: variableYear, form: forms.variables, tokens: palette, mapReady: map.ready, mapError: map.error,
    }) : null
  ), [choice, variableCurrent, variableMeasured, variableYear, forms.variables, map.ready, map.error]);
  const variableReading = useMemo(() => (view === "variables" ? buildVariable(tokens) : null), [view, buildVariable, tokens]);

  const slide = view === "variables" ? variableReading : slides.find((item) => item.key === view) ?? slides[0] ?? null;
  const onVariables = view === "variables";
  const stageLoading = onVariables ? variableLoading : loading;
  // Les avertissements du cube principal ne parlent pas d'une base détaillée.
  const warnings = onVariables ? [] : response?.warnings ?? [];

  /** Trois repères, en une ligne posée à côté du choix de forme.
   *
   *  Ils ont été retirés parce qu'un bandeau de tuiles poussait le graphique
   *  hors de l'écran ; ils reviennent sans reprendre cette hauteur. Ce sont les
   *  trois chiffres qu'on cite de mémoire — où on en est, à quel rythme, ce que
   *  ça pèse sur la période — et jamais un quatrième.
   */
  const mainHighlights = useMemo(() => {
    const lead = response?.subjects[0];
    if (!response || !measure || !lead) return [];
    const years = response.years;
    const values = yearValues(lead.total, measure, response.components, years.length);
    const last = values.at(-1) ?? null;
    const previous = values.at(-2) ?? null;
    const delta = last !== null && previous !== null
      ? measure.kind === "percent" ? last - previous
        : previous !== 0 ? (100 * (last - previous)) / Math.abs(previous) : null
      : null;

    return [
      { key: "last", value: formatValue(last, measure.kind), label: String(years.at(-1)) },
      {
        key: "delta",
        value: delta === null ? "—" : measure.kind === "percent"
          ? `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(delta)} points`
          : formatValue(delta, "percent", true),
        label: `vs ${years.at(-2) ?? "—"}`,
        tone: delta === null ? "neutral" : delta >= 0 ? "up" : "down",
      },
      {
        key: "period",
        value: formatValue(periodValue(lead.total, measure, response.components), measure.kind),
        label: measure.additive ? `cumul ${years[0]}–${years.at(-1)}` : "niveau moyen",
      },
    ];
  }, [response, measure]);
  const highlights: Array<{ key: string; value: string; label: string; tone?: string }> = onVariables
    ? variableHighlights(variableCurrent, variableMeasured, variableYear) : mainHighlights;

  const subjectSummary = useMemo(() => {
    if (!response) return "toutes prestations";
    if (!subjects.length) {
      return scopeSubject(metadata, filters);
    }
    if (response.subjects.length === 1) return response.subjects[0].label;
    return `${response.subjects.length} prestations comparées`;
  }, [response, subjects, filters]);

  const scope = useMemo(
    () => scopeSummary(metadata, filters, subjectSummary),
    [metadata, filters, subjectSummary],
  );

  /* — Navigation au clavier : quatre lectures se parcourent aux flèches — */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const index = keys.indexOf(view);
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setView(keys[(index + 1) % keys.length]);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setView(keys[(index - 1 + keys.length) % keys.length]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, keys]);

  /* — Sortir le graphique —
     Une seule sortie image, et c'est un fichier. Le presse-papiers était une
     seconde action pour le même geste, avec ses propres échecs silencieux
     selon le navigateur ; le PNG, lui, marche partout et se glisse dans
     n'importe quelle présentation. */

  /* — Filtrage croisé depuis la carte — */

  const toggleRegion = useCallback((code: string) => {
    if (OFF_MAP_REGIONS[code]) return;
    const value = Number(code);
    if (!Number.isFinite(value)) return;
    setFilters((current) => ({
      ...current,
      regions: current.regions.length === 1 && current.regions[0] === value ? [] : [value],
    }));
  }, []);

  const bindStage = useCallback((instance: ECharts | null) => {
    stageChart.current = instance;
    if (!instance) return;
    instance.off("click");
    if (view === "territory" && (response?.subjects.length ?? 0) <= 1) {
      instance.on("click", (event: { name?: string }) => {
        if (event.name) toggleRegion(event.name);
      });
    }
  }, [view, response, toggleRegion]);

  useEffect(() => { bindStage(stageChart.current); }, [bindStage]);

  const consolidated = metadata.reliability.consolidated_through;
  const provisional = consolidated !== null && filters.end_year > consolidated;
  const drawsMap = slide?.key === "territory" || (slide?.key === "variables" && slide.form === "map");
  const mapUnavailable = drawsMap && Boolean(map.error);
  // Une série `map` instanciée avant l'enregistrement du fond fait lever
  // ECharts. Le fond arrive par le réseau : la lecture territoriale attend donc
  // son tour au lieu de faire tomber l'écran entier.
  const mapPending = drawsMap && !map.ready && !map.error;
  const exportable = Boolean(slide) && !slide?.empty && !mapUnavailable && !mapPending;
  const caveatCount = (slide?.caveats.length ?? 0) + warnings.length;

  const exportCsv = () => {
    if (!slide) return;
    const columns = slide.table.columns.map((column, index) => ({ key: String(index), label: column }));
    const rows = slide.table.rows.map((row) =>
      Object.fromEntries(row.map((cell, index) => [String(index), cell])));
    downloadText(`damir_${slide.key}_${measureKey}.csv`, csvFromRows(columns, rows));
  };

  const openExtraction = () => {
    if (onVariables && choice && translated) {
      const { scope: detailed } = translated;
      const next = new URLSearchParams({
        source: "detail", base: choice.base.key, dimensions: `year,${choice.variable.key}`,
        measures: variableMeasured?.key ?? "reimbursed",
        start_year: String(detailed.start_year), end_year: String(detailed.end_year),
      });
      (["grand_post", "post", "sub_post"] as const).forEach((key) => { if (detailed[key]) next.set(key, detailed[key] as string); });
      if (detailed.service_codes.length) next.set("service_codes", detailed.service_codes.join(","));
      Object.entries(detailed.filters).forEach(([key, codes]) => next.set(`dv_f_${key}`, codes.join(",")));
      onOpenExtraction(next);
      return;
    }
    const next = new URLSearchParams();
    writeFilters(next, filters);
    next.set("dimensions", "year");
    next.set("measures", measureKey === "coverage"
      ? "reimbursed,expense,coverage,out_of_pocket" : measureKey);
    onOpenExtraction(next);
  };

  return (
    <>
      <ScopeBar metadata={metadata} value={filters} onChange={setFilters} loading={stageLoading}>
        <label className="scope-bar-measure">
          <span>Mesure {measureKey === "coverage" ? (
            <InfoHint label="la part financée par la Sécurité sociale">
              {"Somme des remboursements ÷ somme des dépenses présentées × 100 : 80 % signifie 80 € remboursés pour 100 € présentés. L’écart entre deux années se lit en points, et le solde ne correspond pas à ce que paie la mutuelle seule."}
            </InfoHint>
          ) : null}</span>
          <select value={measureKey} onChange={(event) => setMeasureKey(event.target.value)}>
            {measureFamilies.map(([family, items]) => (
              <optgroup key={family} label={family}>
                {items.map((item) => (
                  <option key={item.key} value={item.key} disabled={Boolean(item.unavailable_reason)}>
                    {item.label}{item.unavailable_reason ? " · indisponible" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </ScopeBar>

      {error ? (
        <div className="analysis-error"><strong>Le calcul n’a pas abouti</strong><span>{error}</span></div>
      ) : null}

      <article className="panel damir-stage">
        <header className="damir-stage-head">
          <div className="damir-stage-title">
            <span className="section-kicker">{subjectSummary}</span>
            <h2>{slide ? slide.title : "Chargement…"}</h2>
          </div>
          <div className="pathology-toggle damir-views" role="tablist" aria-label="Lecture affichée">
            {keys.map((key) => {
              const item = slides.find((candidate) => candidate.key === key);
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  className={view === key ? "active" : ""}
                  onClick={() => setView(key)}
                >{item?.nav ?? navLabel(key)}</button>
              );
            })}
          </div>
        </header>

        {onVariables ? (
          <div className="more-variables-pick">
            <label>
              <span>Variable</span>
              <select value={choice?.value ?? ""} onChange={(event) => setVariable(event.target.value)}>
                {groups.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.choices.map((item) => <option key={item.value} value={item.value}>{item.variable.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            {choice ? <InfoHint label="la base lue">{`${choice.base.label} : ${choice.base.hint.toLocaleLowerCase("fr-FR")}. Seules les bases qui couvrent le grand poste choisi sont proposées.`}</InfoHint> : null}
          </div>
        ) : null}
        {onVariables && translated?.ignored.length ? (
          <p className="damir-note">
            Filtre{translated.ignored.length > 1 ? "s" : ""} non appliqué{translated.ignored.length > 1 ? "s" : ""} dans
            cette base : {translated.ignored.join(", ")}. Le graphique porte sur toute la population.
          </p>
        ) : null}
        {onVariables && variableMeasured && askedMeasure && variableMeasured.key !== measureKey ? (
          <p className="damir-note">
            « {askedMeasure.label} » n’existe pas dans cette base : {variableMeasured.label.toLocaleLowerCase("fr-FR")} affiché.
          </p>
        ) : null}
        {onVariables && variableError ? (
          <div className="analysis-error"><strong>Les variables n’ont pas pu être lues</strong><span>{variableError}</span></div>
        ) : null}

        {filters.service_codes.length > MAX_SUBJECTS ? (
          <p className="damir-note">
            {filters.service_codes.length} prestations sélectionnées, {MAX_SUBJECTS} comparées à l’écran :
            au-delà, la palette ne sépare plus les couleurs de façon fiable. Le périmètre chiffré, lui,
            porte bien les {filters.service_codes.length}.
          </p>
        ) : null}

        {/* Une seule bande : les repères chiffrés à gauche, le choix de forme à
            droite. Elle ne coûte qu'une ligne, et le graphique reste où il est. */}
        <div className="damir-strip">
          <div className="damir-highlights">
            {highlights.map((item) => (
              <span key={item.key} className={`damir-highlight ${item.tone ?? ""}`}>
                <strong>{item.value}</strong>
                <small>{item.label}</small>
              </span>
            ))}
          </div>

          <div className="damir-strip-controls">
          {slide && slide.forms.length > 1 ? (
            <div className="pathology-toggle damir-forms" role="group" aria-label="Forme du graphique">
              {slide.forms.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={slide.form === item.key}
                  className={slide.form === item.key ? "active" : ""}
                  onClick={() => setForms((current) => ({ ...current, [slide.key]: item.key }))}
                >{item.label}</button>
              ))}
            </div>
          ) : null}
            <PaletteChoice />
          </div>
        </div>

        {/* La case n'apparaît qu'avec la prolongation, parce qu'elle ne règle
            qu'elle. Elle est **décochable** et non affichée pour information :
            2020 et 2021 sont des exercices réels, et compter une pandémie dans
            une tendance doit rester un choix qu'on peut faire — pourvu qu'on le
            fasse exprès. */}
        {slide?.form === "trend" ? (
          <label className="damir-trend-option">
            <input
              type="checkbox"
              checked={excludeCovid}
              onChange={(event) => setExcludeCovid(event.target.checked)}
            />
            <span>
              Exclure les exercices Covid (2020-2021) de l’ajustement
              <small>Les inclure revient à supposer qu’une pandémie se reproduit au même rythme.</small>
            </span>
          </label>
        ) : null}

        {/* Pas de `key` sur ce conteneur : la remonter à chaque changement de
            lecture ou de forme détruisait l'instance ECharts, et avec elle toute
            possibilité de transition. C'est la même instance qui passe d'une
            forme à l'autre, et c'est ce qui rend le geste fluide. */}
        <div className="damir-stage-chart">
          {!slide ? (
            <div className="damir-placeholder"><div className="skeleton" /></div>
          ) : mapUnavailable ? (
            <p className="damir-fallback">{map.error} Les valeurs restent lisibles dans le tableau, plus bas.</p>
          ) : mapPending ? (
            <div className="damir-placeholder"><div className="skeleton" /></div>
          ) : slide.empty ? (
            <p className="damir-fallback">{slide.empty}</p>
          ) : (
            <EChart
              option={slide.option}
              height={slide.height}
              stale={stageLoading}
              ariaLabel={slide.ariaLabel}
              onInstance={bindStage}
            />
          )}
        </div>

        {selectedRegion && view === "territory" ? (
          <p className="damir-selection">
            Écran restreint à <strong>{metadata.regions.find((item) => String(item.code) === selectedRegion)?.label ?? selectedRegion}</strong>.
            <button type="button" className="link-button" onClick={() => toggleRegion(selectedRegion)}>Retirer</button>
          </p>
        ) : null}

        <footer className="damir-stage-foot">
          <span className="damir-source">{SOURCE_LINE}</span>
          <div className="damir-actions">
            {slidesInput && slide ? (
              <ExportPngButton
                defaultTitle={slide.title}
                scope={onVariables && choice ? `${scope} · ${choice.base.label}` : scope}
                sourceLine={SOURCE_LINE}
                filenamePrefix="damir"
                buildOption={(t) => {
                  if (onVariables) return buildVariable(t)?.option ?? slide.option;
                  const rebuilt = buildSlides({ ...slidesInput, tokens: t })
                    .find((item) => item.key === slide.key);
                  return rebuilt?.option ?? slide.option;
                }}
                caveatCount={caveatCount}
                disabled={!exportable}
              />
            ) : null}
            <button type="button" onClick={exportCsv} disabled={!slide}>Exporter le CSV</button>
            <button type="button" onClick={openExtraction}>
              {measureKey === "coverage" ? "Voir les montants et la part Sécu" : "Extraire la donnée"}
            </button>
          </div>
        </footer>

        {slide ? (
          <div className="damir-drawers">
            <details className="damir-details">
              <summary>Voir les valeurs ({slide.table.rows.length} lignes)</summary>
              <div className="damir-table-scroll" tabIndex={0} role="group" aria-label="Valeurs du graphique">
                <table>
                  <thead><tr>{slide.table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
                  <tbody>
                    {slide.table.rows.map((row) => (
                      <tr key={row[0]}>
                        {row.map((cell, index) => (
                          index === 0
                            ? <th key={index} scope="row">{cell}</th>
                            : <td key={index}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            {caveatCount ? (
              <details className="damir-details" open={measureKey === "coverage" || undefined}>
                <summary>Ce que ce graphique ne montre pas ({caveatCount})</summary>
                <ul className="damir-caveats">
                  {slide.caveats.map((caveat) => <li key={caveat}>{caveat}</li>)}
                  {warnings.map((warning) => <li key={warning}>{warning}</li>)}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
      </article>
    </>
  );
}

/** Nom d'onglet avant que la réponse ne soit là : les onglets ne doivent pas
 *  apparaître après le graphique, sans quoi la barre saute au chargement. */
function navLabel(key: SlideKey): string {
  return key === "evolution" ? "Évolution"
    : key === "territory" ? "Territoire"
    : key === "age" ? "Âge"
    : key === "sector" ? "Secteur"
    : key === "decomposition" ? "Décomposition"
    : key === "variables" ? "Plus de variables" : "Sexe";
}


