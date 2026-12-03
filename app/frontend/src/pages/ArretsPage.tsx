/** Arrêts de travail : les indemnités journalières publiées par ameli.
 *
 *  Une seule requête par risque et par population rapporte toutes les lectures,
 *  toutes les mesures et toutes les années : changer de lecture, de mesure ou
 *  de millésime ne repasse pas par le serveur.
 */

import { useEffect, useMemo, useState } from "react";
import { getArretsMetadata, getArretsOverview, getIjMetadata } from "../api";
import { ChartShell } from "../components/ChartShell";
import { ChoiceSelect } from "../components/ChoiceSelect";
import { PageHero } from "../components/PageHero";
import { useFrenchMap } from "../charts/frenchMap";
import { paletteParams, readPalette } from "../charts/palette";
import { useChartTokens } from "../charts/tokens";
import { CompareSection } from "../arrets/CompareSection";
import { MotifsSection } from "../arrets/MotifsSection";
import type { IjMetadata } from "../arrets/motifs";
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
  onOpenExtraction: (params: URLSearchParams) => void;
  onOpenDamir: (params: URLSearchParams) => void;
};

type Section = "panorama" | "compare" | "motifs";

const SECTIONS: Array<{ key: Section; label: string; hint: string }> = [
  { key: "panorama", label: "Panorama", hint: "Durée, personnes, territoire, secteur" },
  { key: "compare", label: "Comparer", hint: "Plusieurs modalités en regard" },
  { key: "motifs", label: "Motifs et prescripteurs", hint: "Les IJ vues par DAMIR" },
];

/** Section « Motifs et prescripteurs » débranchée le 03/12/2026, à la demande
 *  de l'utilisateur : code conservé, remettre à true pour la rouvrir. */
const MOTIFS_ON = false;

/** L'axe à extraire suit la forme : le classement des départements n'est pas
 *  celui des régions. */
const territoryAxis = (form: string) => (form === "rank_department" ? "departement" : "region");

export function ArretsPage({ routeVersion, onOpenMethodology, onOpenExtraction, onOpenDamir }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const { ready: mapReady, error: mapError } = useFrenchMap();

  const [metadata, setMetadata] = useState<ArretsMetadata | null>(null);
  const [overview, setOverview] = useState<ArretsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [section, setSection] = useState<Section>(() => {
    const raw = params.get("section");
    return SECTIONS.some((item) => item.key === raw) ? raw as Section : "panorama";
  });
  // Le cube DAMIR des arrêts est optionnel ; sans lui, l'onglet n'existe pas.
  const [ijMetadata, setIjMetadata] = useState<IjMetadata | null>(null);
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

  useEffect(() => {
    if (!MOTIFS_ON) return;
    const controller = new AbortController();
    getIjMetadata(controller.signal)
      .then((next) => { if (next.available) setIjMetadata(next); })
      .catch(() => null);
    return () => controller.abort();
  }, []);
  const sections = SECTIONS.filter((item) => item.key !== "motifs" || (MOTIFS_ON && ijMetadata));
  const activeSection = sections.some((item) => item.key === section) ? section : "panorama";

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
      page: "arrets", section: activeSection, risk, population: activePopulation, measure, year: String(year), view: activeReading,
      ...paletteParams(readPalette()),
    }).forEach(([key, value]) => next.set(key, value));
    Object.entries(forms).forEach(([key, value]) => { if (value) next.set(`form_${key}`, value); });
    if (readPalette() !== "blue") next.delete("palette");
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [metadata, activeSection, risk, activePopulation, measure, year, activeReading, forms]);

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

  const measureControl = <ChoiceSelect label="Mesure" value={measure} onChange={setMeasure} options={measures} />;
  /** Les filtres de la page : au-dessus du Panorama ; dans Comparer, sous
   *  « Sur quel périmètre ? », après ce qu'on compare. */
  const scopeCard = (
    <section className="panel mortality-context">
      <div className={`scope-bar-row arrets-filter-row ${populations.length > 1 && activeSection === "panorama" ? "" : "arrets-filter-row-short"}`}>
        <div className="scope-bar-field"><span>Risque</span>
          <ChoiceSelect label="Risque" value={risk} onChange={setRisk}
            options={metadata.risks.map((item) => ({ value: item.key, label: item.label }))} />
        </div>
        {/* Dans Comparer, la population se règle série par série. */}
        {populations.length > 1 && activeSection === "panorama" ? (
          <div className="scope-bar-field"><span>Population</span>
            <ChoiceSelect label="Population" value={activePopulation} onChange={setPopulation}
              options={metadata.populations.filter((item) => populations.includes(item.code))
                .map((item) => ({ value: item.code, label: item.label }))} />
          </div>
        ) : null}
        {/* Dans Comparer, la mesure monte dans « Que comparez-vous ? ». */}
        {activeSection === "panorama" ? (
          <div className="scope-bar-field"><span>Mesure</span>{measureControl}</div>
        ) : null}
        <div className="scope-bar-field"><span>Année</span>
          <ChoiceSelect label="Année" value={year} onChange={setYear}
            options={[...metadata.years].reverse().map((item) => ({ value: item, label: String(item) }))} />
        </div>
      </div>
      <div className="pathology-loading-track"><span className={loading ? "active" : ""} /></div>
    </section>
  );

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

      <nav className="damir-sections" role="tablist" aria-label="Sections Arrêts de travail">
        {sections.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={activeSection === item.key}
            className={activeSection === item.key ? "active" : ""}
            onClick={() => setSection(item.key)}
          >
            <strong>{item.label}</strong>
            <small>{item.hint}</small>
          </button>
        ))}
      </nav>

      {activeSection === "motifs" && ijMetadata ? (
        <MotifsSection metadata={ijMetadata} routeVersion={routeVersion} onOpenDamir={onOpenDamir} />
      ) : null}

      {activeSection !== "motifs" ? <>
      {activeSection === "panorama" ? scopeCard : null}

      {error ? <div className="analysis-error"><strong>Les arrêts de travail n’ont pas pu être lus</strong><span>{error}</span></div> : null}

      {activeSection === "compare" ? (
        <CompareSection metadata={metadata} risk={risk} measure={measure} year={year}
          routeVersion={routeVersion} onOpenExtraction={onOpenExtraction}
          scopeCard={scopeCard} measureControl={measureControl} />
      ) : null}

      {activeSection === "panorama" && current && input ? (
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
          onExtract={() => onOpenExtraction(new URLSearchParams({
            source: "arrets", risk, population: activePopulation,
            axis: ({ duration: "duree", territory: territoryAxis(current.form), sector: "naf" } as Record<string, string>)[activeReading] ?? "age",
          }))}
          className="mortality-stage"
        />
      ) : null}
      <p className="damir-note arrets-crosslink">
        Motifs d’exonération, tous régimes et 2025 : <button type="button" onClick={() => onOpenDamir(new URLSearchParams({ section: "panorama", grand_post: "Indemnités Journalières" }))}>les indemnités journalières dans DAMIR →</button>
      </p>
      </> : null}

      <footer className="pathology-footer csp-footer"><span>{sourceLine}</span></footer>
    </div>
  );
}

export default ArretsPage;
