/** Arrêts de travail : les indemnités journalières publiées par ameli.
 *
 *  Une seule requête par risque et par population rapporte toutes les lectures,
 *  toutes les mesures et toutes les années : changer de lecture, de mesure ou
 *  de millésime ne repasse pas par le serveur.
 */

import { useEffect, useMemo, useState } from "react";
import { getArretsMetadata, getArretsOverview } from "../api";
import { ChartShell } from "../components/ChartShell";
import { ChoiceSelect } from "../components/ChoiceSelect";
import { PageHero } from "../components/PageHero";
import { useFrenchMap } from "../charts/frenchMap";
import { paletteParams, readPalette } from "../charts/palette";
import { useChartTokens } from "../charts/tokens";
import {
  ALL_READINGS,
  arretsHighlights,
  buildArretsReadings,
  offeredReadings,
  type ArretsChoice,
  type ArretsMetadata,
  type ArretsOverview,
  type ArretsReadingKey,
} from "../arrets/model";

type Props = {
  routeVersion: number;
  onOpenMethodology: () => void;
};

export function ArretsPage({ routeVersion, onOpenMethodology }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const { ready: mapReady, error: mapError } = useFrenchMap();

  const [metadata, setMetadata] = useState<ArretsMetadata | null>(null);
  const [overview, setOverview] = useState<ArretsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [risk, setRisk] = useState(params.get("risk") ?? "maladie");
  const [population, setPopulation] = useState(params.get("population") ?? "ensemble");
  const [measure, setMeasure] = useState<ArretsChoice>((params.get("measure") ?? "montant") as ArretsChoice);
  const [year, setYear] = useState(Number(params.get("year")) || 0);
  const [reading, setReading] = useState<ArretsReadingKey>(() => {
    const raw = params.get("view");
    return ALL_READINGS.some((item) => item.key === raw) ? raw as ArretsReadingKey : "evolution";
  });
  const [forms, setForms] = useState<Partial<Record<ArretsReadingKey, string>>>(() => {
    const next: Partial<Record<ArretsReadingKey, string>> = {};
    ALL_READINGS.forEach(({ key }) => {
      const raw = params.get(`form_${key}`);
      if (raw) next[key] = raw;
    });
    return next;
  });

  useEffect(() => {
    const controller = new AbortController();
    getArretsMetadata(controller.signal)
      .then((next) => {
        setMetadata(next);
        const known = next.risks.find((item) => item.key === risk) ?? next.risks[0];
        if (known.key !== risk) setRisk(known.key);
        if (!known.populations.includes(population)) setPopulation("ensemble");
        if (!next.years.includes(year)) setYear(next.default_year);
        if (measure !== "part" && !next.measures.some((item) => item.key === measure)) setMeasure("montant");
      })
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") { setError(reason.message); setLoading(false); }
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const riskInfo = metadata?.risks.find((item) => item.key === risk);
  const populations = riskInfo?.populations ?? [];
  // Le sexe n'est publié que pour la maladie : en changeant de risque, une
  // population devenue impossible retombe sur l'ensemble.
  const activePopulation = populations.includes(population) ? population : "ensemble";

  useEffect(() => {
    if (!metadata) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    getArretsOverview({ risk, population: activePopulation }, controller.signal)
      .then((next) => { if (active) setOverview(next); })
      .catch((reason: Error) => { if (active && reason.name !== "AbortError") setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [metadata, risk, activePopulation]);

  const offered = useMemo(() => offeredReadings(overview, measure), [overview, measure]);
  // Une lecture que la source ne permet plus retombe sur la première offerte,
  // sans être oubliée : elle revient dès qu'elle redevient possible.
  const activeReading = offered.some((item) => item.key === reading) ? reading : offered[0]?.key ?? "evolution";

  useEffect(() => {
    if (!metadata || !year) return;
    const next = new URLSearchParams(window.location.search);
    Object.entries({
      page: "arrets", risk, population: activePopulation, measure, year: String(year), view: activeReading,
      ...paletteParams(readPalette()),
    }).forEach(([key, value]) => next.set(key, value));
    Object.entries(forms).forEach(([key, value]) => { if (value) next.set(`form_${key}`, value); });
    if (readPalette() !== "blue") next.delete("palette");
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [metadata, risk, activePopulation, measure, year, activeReading, forms]);

  const input = useMemo(
    () => (metadata ? { metadata, overview, measure, year, mapReady, mapError, forms } : null),
    [metadata, overview, measure, year, mapReady, mapError, forms],
  );
  const readings = useMemo(() => (input ? buildArretsReadings({ ...input, tokens }) : []), [input, tokens]);
  const current = readings.find((item) => item.key === activeReading);

  if (!metadata) {
    return (
      <div className="content-wrap mortality-page">
        {error
          ? <div className="analysis-error"><strong>La base Arrêts de travail n’a pas pu être chargée</strong><span>{error}</span></div>
          : <div className="page-loader"><div className="skeleton" /></div>}
      </div>
    );
  }

  const populationLabel = metadata.populations.find((item) => item.code === activePopulation)?.label ?? "";
  const scope = `${riskInfo?.label ?? ""} · ${populationLabel} · ${year}`;
  const sourceLine = `Source · ${metadata.source} · ${metadata.scope}`;
  const measures = [
    ...metadata.measures.map((item) => ({ value: item.key as ArretsChoice, label: item.label })),
    { value: "part" as ArretsChoice, label: "Part du montant versé" },
  ];

  return (
    <div className="content-wrap mortality-page">
      <PageHero
        variant="mortality-hero"
        eyebrowLabel="Assurance maladie"
        eyebrowDetail="Indemnités journalières"
        title="Arrêts de travail"
        mission="Combien d’arrêts, combien de personnes, combien de temps : les indemnités journalières par durée, âge, territoire et secteur."
        action={<button type="button" className="method-link" onClick={onOpenMethodology}>Données &amp; méthode →</button>}
      />

      <section className="panel mortality-context">
        <div className={`scope-bar-row arrets-filter-row ${populations.length > 1 ? "" : "arrets-filter-row-short"}`}>
          <div className="scope-bar-field"><span>Risque</span>
            <ChoiceSelect label="Risque" value={risk} onChange={setRisk}
              options={metadata.risks.map((item) => ({ value: item.key, label: item.label }))} />
          </div>
          {populations.length > 1 ? (
            <div className="scope-bar-field"><span>Population</span>
              <ChoiceSelect label="Population" value={activePopulation} onChange={setPopulation}
                options={metadata.populations.filter((item) => populations.includes(item.code))
                  .map((item) => ({ value: item.code, label: item.label }))} />
            </div>
          ) : null}
          <div className="scope-bar-field"><span>Mesure</span>
            <ChoiceSelect label="Mesure" value={measure} onChange={setMeasure} options={measures} />
          </div>
          <div className="scope-bar-field"><span>Année</span>
            <ChoiceSelect label="Année" value={year} onChange={setYear}
              options={[...metadata.years].reverse().map((item) => ({ value: item, label: String(item) }))} />
          </div>
        </div>
        <div className="pathology-loading-track"><span className={loading ? "active" : ""} /></div>
      </section>

      {error ? <div className="analysis-error"><strong>Les arrêts de travail n’ont pas pu être lus</strong><span>{error}</span></div> : null}

      {current && input ? (
        <ChartShell
          kicker={riskInfo?.label}
          scopeLine={`${populationLabel} · ${year} · régime général hors indépendants`}
          highlights={arretsHighlights(metadata, overview, measure, year)}
          title={current.title}
          readings={offered}
          reading={activeReading}
          onReading={(key) => setReading(key as ArretsReadingKey)}
          forms={current.forms}
          form={current.form}
          onForm={(key) => setForms((value) => ({ ...value, [activeReading]: key }))}
          height={current.height}
          option={current.option}
          exportOption={(palette) => buildArretsReadings({ ...input, tokens: palette })
            .find((item) => item.key === activeReading)?.option ?? current.option!}
          empty={current.empty}
          loading={loading}
          ariaLabel={current.ariaLabel}
          legend={current.legend}
          tableColumns={current.table.columns}
          tableRows={current.table.rows}
          caveats={current.caveats}
          sourceLine={sourceLine}
          filenamePrefix="arrets_de_travail"
          scope={scope}
          className="mortality-stage"
        />
      ) : null}

      <footer className="pathology-footer csp-footer"><span>{sourceLine}</span></footer>
    </div>
  );
}

export default ArretsPage;
