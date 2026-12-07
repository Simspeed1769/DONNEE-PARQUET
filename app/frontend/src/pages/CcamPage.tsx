/** Actes CCAM : l'activité technique des hôpitaux et cliniques, en volumes.
 *
 *  **Une sixième base, et la première hors de la ville.** DAMIR décrit les
 *  remboursements de soins de ville et d'établissements privés ; Open CCAM
 *  (ATIH, PMSI MCO) compte les actes réalisés pendant les séjours hospitaliers,
 *  **publics et privés**. Des volumes, jamais des euros.
 *
 *  **Un Panorama seul pour l'instant** (03/12/2026). Comparer et l'export dans
 *  Extraire viendront dans une phase suivante. Le périmètre descend la
 *  nomenclature : chapitre, sous-chapitre, acte. Un clic sur une barre de
 *  Répartition, d'Actes ou de Territoire ouvre ce qu'elle représente.
 */

import { useEffect, useMemo, useState } from "react";
import type { ECharts } from "echarts/core";
import { getCcamMetadata, getCcamOverview } from "../api";
import { ChartShell } from "../components/ChartShell";
import { PageHero } from "../components/PageHero";
import type { KpiItem } from "../components/ChartShell";
import { InfoHint } from "../components/InfoHint";
import { useChartTokens } from "../charts/tokens";
import { useFrenchMap } from "../charts/frenchMap";
import { paletteParams, readPalette } from "../charts/palette";
import { formatKpi } from "../utils";
import {
  BREAKDOWN_STEP, CCAM_HINTS, CCAM_READINGS, actLabel, buildCcamReadings, ccamMeasures, chapterLabel,
  type CcamMeasure, type CcamReadingKey,
} from "../ccam/model";
import { CcamSearch, type CcamPick } from "../ccam/CcamSearch";
import type { CcamMetadata, CcamOverview } from "../types";
import "../ccam/ccam.css";

const FRANCE = "00";
/** Sépare chapitre et sous-chapitre dans la valeur d'une option du menu
 *  « tous les sous-chapitres » : un caractère qu'aucun libellé ne porte. */
const SUBCHAPTER_SEPARATOR = "\u001f";

type Props = {
  routeVersion: number;
  onOpenMethodology: () => void;
};

/** La durée moyenne se lit en nuitées, avec une décimale. */
function formatHighlight(kpi: CcamOverview["kpis"][number]): string {
  if (kpi.key === "dms") {
    return kpi.value === null ? "—"
      : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(kpi.value)} nuitées`;
  }
  return formatKpi(kpi.value, kpi.kind, kpi.key === "change");
}

export function CcamPage({ routeVersion, onOpenMethodology }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const { ready: mapReady, error: mapError } = useFrenchMap();
  const [chart, setChart] = useState<ECharts | null>(null);
  const [breakdownShown, setBreakdownShown] = useState(BREAKDOWN_STEP);

  const [metadata, setMetadata] = useState<CcamMetadata | null>(null);
  const [overview, setOverview] = useState<CcamOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [year, setYear] = useState(Number(params.get("year")) || 0);
  const [region, setRegion] = useState(params.get("region") ?? FRANCE);
  const [chapter, setChapter] = useState(params.get("chapter") ?? "");
  const [subchapter, setSubchapter] = useState(params.get("subchapter") ?? "");
  const [code, setCode] = useState(params.get("code") ?? "");
  const [measure, setMeasure] = useState<CcamMeasure>((params.get("measure") as CcamMeasure) || "actes");
  const [reading, setReading] = useState<CcamReadingKey>(() => {
    const raw = params.get("view");
    return CCAM_READINGS.some((item) => item.key === raw) ? raw as CcamReadingKey : "evolution";
  });
  const [forms, setForms] = useState<Partial<Record<CcamReadingKey, string>>>(() => {
    const next: Partial<Record<CcamReadingKey, string>> = {};
    CCAM_READINGS.forEach((item) => {
      const raw = params.get(`form_${item.key}`);
      if (raw) next[item.key as CcamReadingKey] = raw;
    });
    return next;
  });

  useEffect(() => {
    const controller = new AbortController();
    getCcamMetadata(controller.signal)
      .then((next) => {
        setMetadata(next);
        setYear((current) => (next.years.includes(current) ? current : next.default_year));
        if (!next.regions.some((item) => item.code === region)) setRegion(FRANCE);
        const known = next.chapters.find((item) => item.label === chapter);
        if (chapter && !known) { setChapter(""); setSubchapter(""); }
        if (subchapter && !known?.subchapters.some((item) => item.label === subchapter)) setSubchapter("");
      })
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") { setError(reason.message); setLoading(false); }
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!year) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      setError(null);
      getCcamOverview({ year, region, chapter, subchapter, code }, controller.signal)
        .then((next) => { if (active) setOverview(next); })
        .catch((reason: Error) => { if (active && reason.name !== "AbortError") setError(reason.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [year, region, chapter, subchapter, code]);

  useEffect(() => {
    if (!year) return;
    const next = new URLSearchParams(window.location.search);
    Object.entries({
      page: "ccam", year: String(year), region, chapter, subchapter, code, measure, view: reading,
      ...paletteParams(readPalette()),
    }).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (readPalette() !== "blue") next.delete("palette");
    ["section", "start_year", "age", "sex"].forEach((key) => next.delete(key));
    Object.entries(forms).forEach(([key, value]) => { if (value) next.set(`form_${key}`, value); });
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [year, region, chapter, subchapter, code, measure, reading, forms]);

  const firstYear = metadata?.years[0] ?? 0;
  const readingInput = useMemo(
    () => ({ overview, measure, firstYear, forms, mapReady, mapError, region, breakdownShown }),
    [overview, measure, firstYear, forms, mapReady, mapError, region, breakdownShown]);
  // Un autre périmètre repart des premiers.
  useEffect(() => { setBreakdownShown(BREAKDOWN_STEP); }, [chapter, subchapter, region, year]);
  const readings = useMemo(() => buildCcamReadings({ ...readingInput, tokens }), [readingInput, tokens]);
  const current = readings.find((item) => item.key === reading) ?? readings[0];
  const offeredMeasures = ccamMeasures(reading, overview);
  const shownMeasure = offeredMeasures.find((item) => item.key === measure) ?? offeredMeasures[0];

  /** Descendre la nomenclature, ou remonter : changer un niveau vide ceux
   *  d'en dessous. */
  const chooseChapter = (next: string) => { setChapter(next); setSubchapter(""); setCode(""); };
  const chooseSubchapter = (next: string) => { setSubchapter(next); setCode(""); };
  /** Un résultat de recherche pose tous les niveaux d'un coup. */
  const choosePick = (pick: CcamPick) => {
    setChapter(pick.chapter);
    setSubchapter(pick.kind === "chapter" ? "" : pick.subchapter);
    setCode(pick.kind === "act" ? pick.code : "");
    if (pick.kind === "act") setReading("evolution");
  };

  // Un clic sur une barre ouvre ce qu'elle représente.
  useEffect(() => {
    if (!chart || !overview) return;
    const handler = (event: any) => {
      const name = String(event.name ?? "");
      if (!name) return;
      if (reading === "acts") {
        const act = overview.acts.find((item) => actLabel(item) === name);
        // L'acte ouvert se lit dans le temps : le classement d'où l'on vient
        // ne le montrerait que comme une barre parmi vingt-cinq.
        if (act) { setCode(act.code); setReading("evolution"); }
      } else if (reading === "breakdown") {
        if (overview.context.kind === "all") chooseChapter(name);
        else if (overview.context.kind === "chapter") chooseSubchapter(name);
      } else if (reading === "territory") {
        // Le classement nomme le territoire ; la carte donne le code de la
        // région, et la Corse ouvre le territoire « PACA et Corse ».
        const code = name === "94" ? "93" : name;
        const territory = overview.territories.find((item) => item.label === name || item.code === code);
        if (territory) setRegion(territory.code === region ? FRANCE : territory.code);
      }
    };
    chart.on("click", handler);
    return () => { chart.off("click", handler); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart, overview, reading, region]);

  if (!metadata) {
    return (
      <div className="content-wrap csp-page">
        {error
          ? <div className="analysis-error"><strong>La base Actes CCAM n’a pas pu être chargée</strong><span>{error}</span></div>
          : <div className="page-loader"><div className="skeleton" /></div>}
      </div>
    );
  }

  const chapterEntry = metadata.chapters.find((item) => item.label === chapter);
  const kpiItems: KpiItem[] = (overview?.kpis ?? []).map((kpi) => ({
    key: kpi.key, label: kpi.key === "ambu" ? "Part ambulatoire" : kpi.label,
    value: formatHighlight(kpi), detail: kpi.detail, hint: CCAM_HINTS[kpi.key],
  }));
  const subject = overview?.context.subject ?? "";
  const scope = overview ? `${subject} · ${overview.context.region_label} · ${year}` : "";
  // La mention que l'ATIH demande à toute publication de valeurs tirées
  // d'Open CCAM : elle part aussi dans l'image exportée.
  const sourceLine = `Source · OpenCCAM, année ${year}, https://www.scansante.fr/ · libellés CCAM V85 (Cnam)`;
  // Le menu des actes suit le périmètre : les actes du sous-chapitre, du
  // chapitre ou de toute la CCAM, du plus fréquent au moins fréquent.
  const actOptions = overview?.acts ?? [];
  const selectedAct = code && !actOptions.some((item) => item.code === code)
    ? [{ code, label: subject.replace(/^\S+ · /, "") }] : [];

  const measureHint = CCAM_HINTS[shownMeasure.key];
  const measureControl = offeredMeasures.length > 1 ? (
    <div className="ccam-measure">
      <div className="pathology-toggle" aria-label="Mesure">
        {offeredMeasures.map((item) => (
          <button key={item.key} type="button" className={shownMeasure.key === item.key ? "active" : ""}
            onClick={() => setMeasure(item.key)}>{item.short}</button>
        ))}
      </div>
      {measureHint ? <InfoHint label={shownMeasure.label}>{measureHint}</InfoHint> : null}
    </div>
  ) : null;

  // « Afficher plus » : seulement sous un classement ou des barres coupés.
  const breakdownTotal = overview?.breakdown.length ?? 0;
  const moreControl = reading === "breakdown" && current?.form !== "pie" && breakdownTotal > BREAKDOWN_STEP ? (
    <div className="ccam-more">
      {breakdownShown < breakdownTotal ? (
        <>
          <button type="button" onClick={() => setBreakdownShown((value) => value + BREAKDOWN_STEP)}>
            Afficher plus ({Math.min(BREAKDOWN_STEP, breakdownTotal - breakdownShown)})
          </button>
          <button type="button" onClick={() => setBreakdownShown(breakdownTotal)}>Tout afficher ({breakdownTotal})</button>
        </>
      ) : (
        <button type="button" onClick={() => setBreakdownShown(BREAKDOWN_STEP)}>Afficher moins</button>
      )}
    </div>
  ) : null;

  return (
    <div className="content-wrap csp-page">
      <PageHero
        variant="csp-hero"
        eyebrowLabel="ATIH · PMSI MCO"
        eyebrowDetail="Open CCAM"
        title="Actes CCAM"
        mission="Les actes techniques réalisés à l’hôpital et en clinique — chirurgie, imagerie, endoscopie… — par année, territoire et chapitre de la nomenclature."
        action={<button type="button" className="method-link" onClick={onOpenMethodology}>Données &amp; méthode →</button>}
      />

      <section className="panel csp-context">
        <CcamSearch onPick={choosePick} />
        <div className="csp-population-filters">
          <label><span>Année</span>
            <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {metadata.years.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label><span>Territoire</span>
            <select value={region} onChange={(event) => setRegion(event.target.value)}>
              {metadata.regions.map((item) => <option value={item.code} key={item.code}>{item.label}</option>)}
            </select>
          </label>
          <label><span>Chapitre</span>
            <select value={chapter} onChange={(event) => chooseChapter(event.target.value)}>
              <option value="">Tous les chapitres</option>
              {metadata.chapters.map((item) => <option value={item.label} key={item.label}>{chapterLabel(item.label)}</option>)}
            </select>
          </label>
          {/* Toujours visible : la nomenclature a un niveau entre le chapitre
              et l'acte, l'écran le montre. Sans chapitre, le menu liste tous
              les sous-chapitres rangés par chapitre ; en choisir un pose les
              deux niveaux. */}
          <label><span>Sous-chapitre</span>
            {chapterEntry ? (
              <select value={subchapter} onChange={(event) => chooseSubchapter(event.target.value)}>
                <option value="">Tout le chapitre</option>
                {chapterEntry.subchapters.map((item) => <option value={item.label} key={item.label}>{item.label}</option>)}
              </select>
            ) : (
              <select value="" onChange={(event) => {
                const [nextChapter, nextSubchapter] = event.target.value.split(SUBCHAPTER_SEPARATOR);
                if (nextChapter && nextSubchapter) { chooseChapter(nextChapter); chooseSubchapter(nextSubchapter); }
              }}>
                <option value="">Tous les sous-chapitres</option>
                {metadata.chapters.map((entry) => (
                  <optgroup label={entry.label} key={entry.label}>
                    {entry.subchapters.map((item) => (
                      <option value={`${entry.label}${SUBCHAPTER_SEPARATOR}${item.label}`} key={item.label}>{item.label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </label>
          <label className="ccam-act-filter"><span>Acte</span>
            <select value={code} onChange={(event) => setCode(event.target.value)}>
              <option value="">{subchapter ? "Tout le sous-chapitre" : chapter ? "Tout le chapitre" : "Tous les actes"}</option>
              {[...selectedAct, ...actOptions].map((item) => (
                <option value={item.code} key={item.code}>{actLabel(item)}</option>
              ))}
            </select>
          </label>
          <span className="csp-scope-chip">{year} · séjours MCO publics et privés</span>
        </div>
        <div className={`pathology-loading-track ${loading ? "active" : ""}`}><span /></div>
      </section>

      {error ? <div className="analysis-error"><strong>La fiche Actes CCAM n’a pas pu être calculée</strong><span>{error}</span></div> : null}

      {current ? (
        <ChartShell
          kicker={overview?.context.region_label ?? ""}
          scopeLine={subject}
          highlights={kpiItems}
          title={current.title}
          readings={CCAM_READINGS}
          reading={reading}
          onReading={(key) => setReading(key as CcamReadingKey)}
          forms={current.forms}
          form={current.form}
          onForm={(key) => setForms((value) => ({ ...value, [reading]: key }))}
          headerActions={measureControl}
          afterChart={moreControl}
          height={current.height}
          option={current.option}
          exportOption={(palette) => buildCcamReadings({ ...readingInput, tokens: palette })
            .find((item) => item.key === reading)?.option ?? current.option!}
          empty={current.empty}
          loading={loading}
          ariaLabel={current.ariaLabel}
          onInstance={setChart}
          legend={current.legend}
          tableColumns={current.table.columns}
          tableRows={current.table.rows}
          caveats={current.caveats}
          sourceLine={sourceLine}
          filenamePrefix="actes-ccam"
          scope={scope}
          className="csp-stage"
        />
      ) : null}

      <footer className="pathology-footer csp-footer">
        <span>{sourceLine}</span>
        <div><span>{metadata.scope}</span></div>
      </footer>
    </div>
  );
}

export default CcamPage;
