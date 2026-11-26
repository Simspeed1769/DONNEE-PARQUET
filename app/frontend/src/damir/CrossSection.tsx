/** Comparer · Deux variables croisées.
 *
 *  Une variable des cubes détaillés, détaillée selon une seconde, sur la
 *  dernière année du périmètre : le taux de remboursement selon l'âge, le motif
 *  d'exonération selon la caisse. Les deux variables viennent de la même base —
 *  deux bases ne se croisent pas, et l'écran ne laisse pas croire le contraire.
 *
 *  Le périmètre et la mesure sont ceux de l'écran DAMIR ; les filtres de
 *  population s'appliquent quand la base porte la colonne, sinon c'est dit.
 */

import { useEffect, useMemo, useState } from "react";
import { getDetailView } from "../api";
import { ChartShell } from "../components/ChartShell";
import { ScopeBar } from "../components/ScopeBar";
import { useChartTokens } from "../charts/tokens";
import { crossReading, type DetailMetadata, type DetailView } from "./detail";
import { detailScope, resolveChoice, variableGroups, variableMeasure } from "./moreVariables";
import type { SectionProps } from "./PanoramaSection";
import "./moreVariables.css";

type Props = SectionProps & { detail: DetailMetadata };

export function CrossSection({ detail, metadata, filters, setFilters, measureKey, setMeasureKey, onOpenExtraction, routeVersion }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();

  const [rowAsked, setRow] = useState(() => params.get("cx_row") ?? "");
  const [columnAsked, setColumn] = useState(() => params.get("cx_col") ?? "");
  const [formAsked, setForm] = useState(() => params.get("cx_form") ?? "");

  const groups = useMemo(() => variableGroups(detail, filters.grand_post, true), [detail, filters.grand_post]);
  const row = resolveChoice(groups, rowAsked);
  const columns = row
    ? groups.flatMap((group) => group.choices).filter((item) => item.base.key === row.base.key && item.variable.key !== row.variable.key)
    : [];
  const column = columns.find((item) => item.variable.key === columnAsked)
    ?? columns.find((item) => item.variable.key === "age") ?? columns[0] ?? null;
  const translated = row ? detailScope(row.base, filters) : null;
  const year = translated?.scope.end_year ?? filters.end_year;
  const requestKey = row && column && translated ? JSON.stringify([row.value, column.value, translated.scope]) : "";

  const [view, setView] = useState<DetailView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!row || !column || !translated) return;
    const controller = new AbortController();
    let alive = true;
    setLoading(true);
    setError(null);
    getDetailView({ ...translated.scope, variable: row.variable.key, split: column.variable.key }, controller.signal)
      .then((next) => { if (alive) setView(next); })
      .catch((reason: Error) => { if (alive && reason.name !== "AbortError") { setError(reason.message); setView(null); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  // Une réponse d'un autre croisement n'est jamais dessinée.
  const current = view && row && column && view.base === row.base.key && view.variable === row.variable.key
    && view.split === column.variable.key ? view : null;
  const measure = variableMeasure(current, measureKey);
  const offered = (current?.measures ?? []).filter((item) => !item.unavailable_reason);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    Object.entries({ cx_row: row?.value ?? "", cx_col: column?.variable.key ?? "", cx_form: formAsked })
      .forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  });

  const reading = row && current && measure
    ? crossReading({ base: row.base, view: current, measure, form: formAsked, tokens }) : null;
  const subject = filters.sub_post ?? filters.post ?? filters.grand_post ?? "Toutes prestations";
  const scopeText = [row?.base.label, subject, String(year)].filter(Boolean).join(" · ");

  const extract = () => {
    if (!row || !column || !translated) return;
    const { scope } = translated;
    const next = new URLSearchParams({
      source: "detail", base: row.base.key, dimensions: `year,${row.variable.key},${column.variable.key}`,
      measures: measure?.key ?? "reimbursed", start_year: String(year), end_year: String(year),
    });
    (["grand_post", "post", "sub_post"] as const).forEach((key) => { if (scope[key]) next.set(key, scope[key] as string); });
    if (scope.service_codes.length) next.set("service_codes", scope.service_codes.join(","));
    Object.entries(scope.filters).forEach(([key, codes]) => next.set(`dv_f_${key}`, codes.join(",")));
    onOpenExtraction(next);
  };

  return (
    <>
      <ScopeBar metadata={metadata} value={filters} onChange={setFilters} loading={loading}>
        <label className="scope-bar-measure">
          <span>Mesure</span>
          <select value={measure?.key ?? ""} onChange={(event) => setMeasureKey(event.target.value)}>
            {offered.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
      </ScopeBar>

      <div className="more-variables-pick">
        <label>
          <span>Variable</span>
          <select value={row?.value ?? ""} onChange={(event) => setRow(event.target.value)}>
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.choices.map((item) => <option key={item.value} value={item.value}>{item.variable.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          <span>Détaillée selon</span>
          <select value={column?.variable.key ?? ""} onChange={(event) => setColumn(event.target.value)}>
            {columns.map((item) => <option key={item.value} value={item.variable.key}>{item.variable.label}</option>)}
          </select>
        </label>
      </div>

      {translated?.ignored.length ? (
        <p className="damir-note">
          Filtre{translated.ignored.length > 1 ? "s" : ""} non appliqué{translated.ignored.length > 1 ? "s" : ""} dans
          cette base : {translated.ignored.join(", ")}. Le graphique porte sur toute la population.
        </p>
      ) : null}
      {error ? <div className="analysis-error"><strong>Le croisement n’a pas pu être lu</strong><span>{error}</span></div> : null}

      {reading ? (
        <ChartShell
          title={reading.title}
          scopeLine={scopeText}
          forms={reading.forms}
          form={reading.form}
          onForm={setForm}
          height={reading.height}
          option={reading.option}
          exportOption={(palette) => crossReading({ base: row!.base, view: current!, measure: measure!, form: formAsked, tokens: palette }).option ?? reading.option!}
          empty={reading.empty}
          loading={loading}
          ariaLabel={reading.ariaLabel}
          tableColumns={reading.table.columns}
          tableRows={reading.table.rows}
          caveats={reading.caveats}
          sourceLine={`Source · ${detail.source} · année de soins`}
          filenamePrefix="damir_croisement"
          scope={scopeText}
          onExtract={extract}
          className="mortality-stage"
        />
      ) : null}
    </>
  );
}
