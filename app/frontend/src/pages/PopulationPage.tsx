/** Population : la cinquième base, et le dénominateur des quatre autres.
 *
 *  **Deux sections, comme les autres bases.** Le Panorama lit un périmètre sous
 *  quatre angles. Comparer (03/12/2026) met plusieurs territoires, âges ou
 *  sexes en regard dans le temps — la question du vieillissement, que la
 *  courbe unique de l'Évolution ne pose pas. Période, territoire, âge, sexe et
 *  mesure vivent dans la coquille et suivent d'une section à l'autre.
 *
 *  La forme signature est la pyramide des âges, avec la silhouette de la
 *  première année de la période superposée en trait fin.
 */

import { useEffect, useMemo, useState } from "react";
import type { ECharts } from "echarts/core";
import { getPopulationMetadata, getPopulationOverview } from "../api";
import { ChartShell } from "../components/ChartShell";
import { PageHero } from "../components/PageHero";
import type { KpiItem } from "../components/ChartShell";
import { useChartTokens } from "../charts/tokens";
import { useFrenchMap } from "../charts/frenchMap";
import { paletteParams, readPalette } from "../charts/palette";
import { formatKpi } from "../utils";
import {
  POPULATION_READINGS, buildPopulationReadings,
  type PopulationMeasure, type PopulationReadingKey,
} from "../population/model";
import { CompareSection } from "../population/CompareSection";
import type { PopulationMetadata, PopulationOverview } from "../types";

type Section = "panorama" | "compare";

const SECTIONS: Array<{ key: Section; label: string; hint: string }> = [
  { key: "panorama", label: "Panorama", hint: "Un périmètre, quatre angles" },
  { key: "compare", label: "Comparer", hint: "Territoires, âges ou sexes en regard" },
];

type Props = {
  routeVersion: number;
  onOpenExtraction: (params: URLSearchParams) => void;
  onOpenMethodology: () => void;
};

export function PopulationPage({ routeVersion, onOpenExtraction, onOpenMethodology }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const franceMap = useFrenchMap();
  const [mapInstance, setMapInstance] = useState<ECharts | null>(null);

  const [metadata, setMetadata] = useState<PopulationMetadata | null>(null);
  const [overview, setOverview] = useState<PopulationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [section, setSection] = useState<Section>(() =>
    (params.get("section") === "compare" ? "compare" : "panorama"));
  const [year, setYear] = useState(Number(params.get("year")) || 0);
  const [startYear, setStartYear] = useState(Number(params.get("start_year")) || 0);
  const [region, setRegion] = useState(params.get("region") ?? "99");
  const [age, setAge] = useState(params.get("age") ?? "tsage");
  const [sex, setSex] = useState(params.get("sex") ?? "tous sexes");
  const [measure, setMeasure] = useState<PopulationMeasure>(
    params.get("measure") === "share" ? "share" : "population",
  );
  const [reading, setReading] = useState<PopulationReadingKey>(() => {
    const raw = params.get("view");
    return POPULATION_READINGS.some((item) => item.key === raw) ? raw as PopulationReadingKey : "evolution";
  });
  const [forms, setForms] = useState<Partial<Record<PopulationReadingKey, string>>>(() => {
    const next: Partial<Record<PopulationReadingKey, string>> = {};
    POPULATION_READINGS.forEach((item) => {
      const raw = params.get(`form_${item.key}`);
      if (raw) next[item.key as PopulationReadingKey] = raw;
    });
    return next;
  });

  useEffect(() => {
    const controller = new AbortController();
    getPopulationMetadata(controller.signal)
      .then((next) => {
        setMetadata(next);
        setYear((current) => (next.years.includes(current) ? current : next.default_year));
        setStartYear((current) => (next.years.includes(current) ? current : next.years[0]));
        if (!next.regions.some((item) => item.code === region)) setRegion("99");
        if (!next.ages.some((item) => item.code === age)
          && !next.age_groups?.some((item) => item.code === age)) setAge("tsage");
        if (!next.sexes.some((item) => item.code === sex)) setSex("tous sexes");
      })
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") { setError(reason.message); setLoading(false); }
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La fiche du panorama ne se calcule que là où elle se lit.
  useEffect(() => {
    if (!year || !startYear || section !== "panorama") return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      setError(null);
      getPopulationOverview(
        { year, start_year: startYear, end_year: year, region, age, sex }, controller.signal,
      )
        .then((next) => { if (active) setOverview(next); })
        .catch((reason: Error) => { if (active && reason.name !== "AbortError") setError(reason.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [year, startYear, region, age, sex, section]);

  useEffect(() => {
    if (!year) return;
    const next = new URLSearchParams(window.location.search);
    Object.entries({
      page: "population", section, year: String(year), start_year: String(startYear),
      region, age, sex, measure, view: reading, ...paletteParams(readPalette()),
    }).forEach(([key, value]) => next.set(key, value));
    if (readPalette() !== "blue") next.delete("palette");
    Object.entries(forms).forEach(([key, value]) => { if (value) next.set(`form_${key}`, value); });
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [section, year, startYear, region, age, sex, measure, reading, forms]);

  const readingInput = useMemo(() => ({
    overview, measure, mapReady: franceMap.ready, mapError: franceMap.error, forms,
  }), [overview, measure, franceMap.ready, franceMap.error, forms]);
  const readings = useMemo(
    () => buildPopulationReadings({ ...readingInput, tokens }), [readingInput, tokens]);
  const current = readings.find((item) => item.key === reading) ?? readings[0];

  // Le clic sur la carte ouvre la région, comme sur les autres bases.
  useEffect(() => {
    if (!mapInstance) return;
    const handler = (event: any) => {
      const code = String(event.name ?? "");
      if (code) setRegion(code === region ? "99" : code);
    };
    mapInstance.on("click", handler);
    return () => { mapInstance.off("click", handler); };
  }, [mapInstance, region]);

  if (!metadata) {
    return (
      <div className="content-wrap csp-page">
        {error
          ? <div className="analysis-error"><strong>La base Population n’a pas pu être chargée</strong><span>{error}</span></div>
          : <div className="page-loader"><div className="skeleton" /></div>}
      </div>
    );
  }

  const kpiItems: KpiItem[] = (overview?.kpis ?? []).map((kpi) => ({
    key: kpi.key,
    label: kpi.label,
    value: formatKpi(kpi.value, kpi.kind, kpi.key === "change"),
    detail: kpi.detail,
  }));
  const scope = overview
    ? `${overview.context.region_label} · ${overview.context.age_label} · ${overview.context.sex_label} · 1er janvier ${year}`
    : "";
  /** La même chose sans le territoire, qui est déjà l'amorce du panneau.
   *  `scope` reste entier : il part dans l'image exportée, où rien ne rappelle
   *  le territoire. */
  const scopeLine = overview
    ? `${overview.context.age_label} · ${overview.context.sex_label} · 1er janvier ${year}`
    : "";
  const sourceLine = `Source · ${metadata.source} · ${metadata.scope}`;
  const openExtraction = () => onOpenExtraction(new URLSearchParams({
    page: "extraction", source: "population",
    start_year: String(startYear), end_year: String(year), region, age, sex,
  }));

  const labelOf = <T extends { code: string; label: string }>(list: T[] | undefined, code: string) =>
    list?.find((item) => item.code === code)?.label;
  const compareScope = [
    labelOf(metadata.regions, region) ?? region,
    labelOf(metadata.age_groups, age) ?? labelOf(metadata.ages, age) ?? age,
    labelOf(metadata.sexes, sex) ?? sex,
    `${startYear}–${year}`,
  ].join(" · ");

  const measureControl = (
    <div className="pathology-toggle" aria-label="Mesure">
      <button type="button" className={measure === "population" ? "active" : ""}
        onClick={() => setMeasure("population")}>Effectif</button>
      <button type="button" className={measure === "share" ? "active" : ""}
        onClick={() => setMeasure("share")}>Part</button>
    </div>
  );

  /** Les filtres de la page : au-dessus du Panorama ; dans Comparer, sous
   *  « Sur quel périmètre ? », après ce qu'on compare. */
  const scopeCard = (
    <section className="panel csp-context">
      <div className="csp-population-filters">
        <label><span>Depuis</span>
          <select value={startYear} onChange={(event) => setStartYear(Number(event.target.value))}>
            {metadata.years.filter((item) => item <= year).map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label><span>{section === "compare" ? "Jusqu’en" : "Millésime"}</span>
          <select value={year} onChange={(event) => {
            const next = Number(event.target.value);
            setYear(next);
            if (startYear > next) setStartYear(metadata.years[0]);
          }}>
            {metadata.years.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label><span>Territoire</span>
          <select value={region} onChange={(event) => setRegion(event.target.value)}>
            {metadata.regions.map((item) => (
              <option value={item.code} key={item.code}>
                {item.label}{item.depuis > metadata.years[0] ? ` · depuis ${item.depuis}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label><span>Âge</span>
          <select value={age} onChange={(event) => setAge(event.target.value)}>
            <option value="tsage">Tous âges</option>
            {metadata.age_groups?.length ? (
              <optgroup label="Grandes tranches">
                {metadata.age_groups.map((item) => <option value={item.code} key={item.code}>{item.label}</option>)}
              </optgroup>
            ) : null}
            <optgroup label="Tranches de cinq ans">
              {metadata.ages.filter((item) => item.code !== "tsage")
                .map((item) => <option value={item.code} key={item.code}>{item.label}</option>)}
            </optgroup>
          </select>
        </label>
        <label><span>Sexe</span>
          <select value={sex} onChange={(event) => setSex(event.target.value)}>
            {metadata.sexes.map((item) => <option value={item.code} key={item.code}>{item.label}</option>)}
          </select>
        </label>
        <span className="csp-scope-chip">
          {section === "compare" ? `${startYear}–${year}` : year} · population au 1er janvier
        </span>
      </div>
      {section === "panorama"
        ? <div className={`pathology-loading-track ${loading ? "active" : ""}`}><span /></div>
        : null}
    </section>
  );

  return (
    <div className="content-wrap csp-page">
      <PageHero
        variant="csp-hero"
        eyebrowLabel="Estimations Insee"
        eyebrowDetail="Populations"
        title="Population"
        mission="La population résidente par région, sexe et âge, de 1975 à aujourd’hui — et le dénominateur des mesures par habitant des autres bases."
        action={<button type="button" className="method-link" onClick={onOpenMethodology}>Données &amp; méthode →</button>}
      />

      {/* Deux profondeurs d’une même exploration, comme sur CSP. */}
      <nav className="damir-sections" role="tablist" aria-label="Sections Population">
        {SECTIONS.map((item) => (
          <button key={item.key} type="button" role="tab" aria-selected={section === item.key}
            className={section === item.key ? "active" : ""} onClick={() => setSection(item.key)}>
            <strong>{item.label}</strong>
            <small>{item.hint}</small>
          </button>
        ))}
      </nav>

      {section === "panorama" ? scopeCard : null}

      {section === "panorama" && error ? <div className="analysis-error"><strong>La fiche Population n’a pas pu être calculée</strong><span>{error}</span></div> : null}

      {section === "compare" ? (
        <CompareSection
          metadata={metadata} startYear={startYear} year={year} region={region} age={age} sex={sex}
          measure={measure} measureControl={measureControl} scopeCard={scopeCard} scopeLabel={compareScope}
          sourceLine={sourceLine} routeVersion={routeVersion} onOpenExtraction={openExtraction}
        />
      ) : null}

      {section === "panorama" && current ? (
        <ChartShell
          kicker={overview?.context.region_label ?? ""}
          scopeLine={scopeLine}
          highlights={kpiItems}
          title={current.title}
          readings={POPULATION_READINGS}
          reading={reading}
          onReading={(key) => setReading(key as PopulationReadingKey)}
          forms={current.forms}
          form={current.form}
          onForm={(key) => setForms((value) => ({ ...value, [reading]: key }))}
          headerActions={measureControl}
          height={current.height}
          option={current.option}
          exportOption={(palette) => buildPopulationReadings({ ...readingInput, tokens: palette })
            .find((item) => item.key === reading)?.option ?? current.option!}
          empty={current.empty}
          loading={loading}
          ariaLabel={current.ariaLabel}
          onInstance={setMapInstance}
          legend={current.legend}
          tableColumns={current.table.columns}
          tableRows={current.table.rows}
          caveats={current.caveats}
          sourceLine={sourceLine}
          filenamePrefix="population"
          scope={scope}
          onExtract={openExtraction}
          className="csp-stage"
        />
      ) : null}

      <footer className="pathology-footer csp-footer">
        <span>{sourceLine}</span>
        <div><span>Rétropolée sur les 13 régions actuelles depuis 1975</span></div>
      </footer>
    </div>
  );
}

export default PopulationPage;
