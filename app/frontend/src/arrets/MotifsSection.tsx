/** Motifs et prescripteurs, depuis Open DAMIR.
 *
 *  La section n'est montée que si le serveur a le cube. Elle porte ses propres
 *  filtres, et non ceux du Panorama : le champ, les populations et les années
 *  diffèrent, et un filtre commun laisserait croire à une même base.
 */

import { useEffect, useMemo, useState } from "react";
import { getIjOverview } from "../api";
import { ChartShell } from "../components/ChartShell";
import { ChoiceSelect } from "../components/ChoiceSelect";
import { useFrenchMap } from "../charts/frenchMap";
import { useChartTokens } from "../charts/tokens";
import {
  IJ_MEASURES, buildIjReading, ijHighlights, offeredIjReadings,
  type IjMeasure, type IjMetadata, type IjOverview, type IjReadingKey,
} from "./motifs";

type Props = {
  metadata: IjMetadata;
  routeVersion: number;
  onOpenDamir: (params: URLSearchParams) => void;
};

/** « Tous » n'est pas un code de la base : il ne part pas au serveur. */
const ALL = -1;

export function MotifsSection({ metadata, routeVersion, onOpenDamir }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();
  const { ready: mapReady, error: mapError } = useFrenchMap();

  const pick = (key: string, options: Array<{ key: string }>, fallback: string) => {
    const raw = params.get(key);
    return options.some((item) => item.key === raw) ? raw as string : fallback;
  };
  const [risk, setRisk] = useState(() => pick("ij_risk", metadata.risks, "maladie"));
  const [stage, setStage] = useState(() => pick("ij_stage", metadata.stages, "all"));
  const [basis, setBasis] = useState(() => pick("ij_basis", metadata.bases, "care"));
  const [motiveGroup, setMotiveGroup] = useState(() => pick("ij_group", metadata.motive_groups, "all"));
  const [sex, setSex] = useState(Number(params.get("ij_sex") ?? ALL));
  const [age, setAge] = useState(Number(params.get("ij_age") ?? ALL));
  const [measure, setMeasure] = useState<IjMeasure>(() => pick("ij_measure", IJ_MEASURES, "rem") as IjMeasure);
  const [year, setYear] = useState(Number(params.get("ij_year")) || 0);
  const [reading, setReading] = useState<IjReadingKey>((params.get("ij_view") ?? "motive") as IjReadingKey);
  const [forms, setForms] = useState<Partial<Record<IjReadingKey, string>>>({});
  const [overview, setOverview] = useState<IjOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // L'ancienneté n'est dite par la nomenclature que pour la maladie.
  const activeStage = risk === "maladie" ? stage : "all";
  const years = metadata.years[basis] ?? [];
  // En année de soins, la dernière n'est pas entièrement réglée : on n'ouvre pas
  // sur une baisse qui n'en est pas une.
  const activeYear = years.includes(year) ? year : (basis === "care" ? years.at(-2) : undefined) ?? years.at(-1) ?? 0;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    getIjOverview({
      risk, stage: activeStage, basis, motive_group: motiveGroup,
      sex: sex === ALL ? null : sex, age: age === ALL ? null : age,
    }, controller.signal)
      .then((next) => { if (active) setOverview(next); })
      .catch((reason: Error) => { if (active && reason.name !== "AbortError") setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [risk, activeStage, basis, motiveGroup, sex, age]);

  const offered = offeredIjReadings(overview, measure);
  const activeReading = (offered.some((item) => item.key === reading) ? reading : offered[0]?.key ?? "motive") as IjReadingKey;

  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    Object.entries({
      ij_risk: risk, ij_stage: activeStage, ij_basis: basis, ij_group: motiveGroup, ij_sex: String(sex),
      ij_age: String(age), ij_measure: measure, ij_year: String(activeYear), ij_view: activeReading,
    }).forEach(([key, value]) => next.set(key, value));
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  }, [risk, activeStage, basis, motiveGroup, sex, age, measure, activeYear, activeReading]);

  const input = { metadata, overview, measure, year: activeYear, mapReady, mapError, forms };
  const current = buildIjReading({ ...input, tokens }, activeReading);
  const labelOf = (options: Array<{ key: string; label: string }>, key: string) => options.find((item) => item.key === key)?.label ?? "";
  const scope = [
    labelOf(metadata.risks, risk),
    activeStage === "all" ? "" : labelOf(metadata.stages, activeStage),
    motiveGroup === "all" ? "" : labelOf(metadata.motive_groups, motiveGroup),
    sex === ALL ? "" : metadata.sexes.find((item) => item.key === sex)?.label ?? "",
    age === ALL ? "" : metadata.ages.find((item) => item.key === age)?.label ?? "",
    labelOf(metadata.bases, basis),
  ].filter(Boolean).join(" · ");
  const sourceLine = `Source · ${metadata.source} · ${metadata.scope}`;

  return (
    <>
      <section className="panel mortality-context">
        <div className="scope-bar-row arrets-filter-row arrets-motifs-row">
          <div className="scope-bar-field"><span>Risque</span>
            <ChoiceSelect label="Risque" value={risk} onChange={setRisk} options={metadata.risks.map((item) => ({ value: item.key, label: item.label }))} />
          </div>
          {risk === "maladie" ? (
            <div className="scope-bar-field"><span>Ancienneté de l’arrêt</span>
              <ChoiceSelect label="Ancienneté" value={stage} onChange={setStage} options={metadata.stages.map((item) => ({ value: item.key, label: item.label }))} />
            </div>
          ) : null}
          <div className="scope-bar-field"><span>Motif</span>
            <ChoiceSelect label="Motif" value={motiveGroup} onChange={setMotiveGroup} options={metadata.motive_groups.map((item) => ({ value: item.key, label: item.label }))} />
          </div>
          <div className="scope-bar-field"><span>Sexe</span>
            <ChoiceSelect label="Sexe" value={sex} onChange={setSex} options={[{ value: ALL, label: "Tous" }, ...metadata.sexes.map((item) => ({ value: item.key, label: item.label }))]} />
          </div>
          <div className="scope-bar-field"><span>Âge</span>
            <ChoiceSelect label="Âge" value={age} onChange={setAge} options={[{ value: ALL, label: "Tous" }, ...metadata.ages.map((item) => ({ value: item.key, label: item.label }))]} />
          </div>
          <div className="scope-bar-field"><span>Mesure</span>
            <ChoiceSelect label="Mesure" value={measure} onChange={setMeasure} options={IJ_MEASURES.map((item) => ({ value: item.key, label: item.label }))} />
          </div>
          <div className="scope-bar-field"><span>Datation</span>
            <ChoiceSelect label="Datation" value={basis} onChange={setBasis} options={metadata.bases.map((item) => ({ value: item.key, label: item.label }))} />
          </div>
          <div className="scope-bar-field"><span>Année</span>
            <ChoiceSelect label="Année" value={activeYear} onChange={setYear} options={[...years].reverse().map((item) => ({ value: item, label: String(item) }))} />
          </div>
        </div>
        <div className="pathology-loading-track"><span className={loading ? "active" : ""} /></div>
      </section>

      <p className="damir-note arrets-crosslink">
        Open DAMIR, tous régimes : ces montants ne se comparent pas à ceux du Panorama.{" "}
        <button type="button" onClick={() => onOpenDamir(new URLSearchParams({ section: "panorama", grand_post: "Indemnités Journalières" }))}>Voir les IJ dans DAMIR →</button>
      </p>

      {error ? <div className="analysis-error"><strong>Les motifs n’ont pas pu être lus</strong><span>{error}</span></div> : null}

      {current ? (
        <ChartShell
          kicker={labelOf(metadata.risks, risk)}
          scopeLine={`${scope} · ${activeYear}`}
          // La part des ALD n'apprend rien quand le filtre l'a déjà fixée à 0 ou à 100 %.
          highlights={ijHighlights(metadata, overview, measure, activeYear)
            .filter((item) => item.key !== "ald" || motiveGroup === "all")}
          title={current.title}
          readings={offered}
          reading={activeReading}
          onReading={(key) => setReading(key as IjReadingKey)}
          forms={current.forms}
          form={current.form}
          onForm={(key) => setForms((value) => ({ ...value, [activeReading]: key }))}
          height={current.height}
          option={current.option}
          exportOption={(palette) => buildIjReading({ ...input, tokens: palette }, activeReading)?.option ?? current.option!}
          empty={current.empty}
          loading={loading}
          ariaLabel={current.ariaLabel}
          legend={current.legend}
          tableColumns={current.table.columns}
          tableRows={current.table.rows}
          caveats={current.caveats}
          sourceLine={sourceLine}
          filenamePrefix="arrets_motifs"
          scope={`${scope} · ${activeYear}`}
          className="mortality-stage"
        />
      ) : null}
    </>
  );
}
