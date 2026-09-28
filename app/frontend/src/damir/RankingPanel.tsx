/** Le classement du périmètre : ce qui pèse le plus, et où c'est facturé.
 *
 *  Le Comparateur trace huit séries au plus. La question qui vient souvent
 *  avant — « dans ce périmètre, qu'est-ce qui pèse ? » — demande de voir toutes
 *  les lignes, classées. Ce volet la pose au niveau choisi (postes, sous-postes
 *  ou prestations), sur la mesure et le périmètre du Comparateur, et montre
 *  pour chaque ligne sa répartition par type d'établissement : c'est ce qui
 *  dit, d'un coup d'œil, qu'un code vit à l'hôpital public ou en clinique.
 *
 *  Le serveur ne classe rien : il renvoie les composantes brutes de chaque
 *  ligne, et la formule de la mesure s'applique ici, comme partout.
 */

import { useEffect, useMemo, useState } from "react";
import { runRanking, type RankingLevel, type RankingResponse } from "../api";
import { ChoiceSelect } from "../components/ChoiceSelect";
import { InfoHint } from "../components/InfoHint";
import { evaluate, type ExploreMeasure } from "../explore/model";
import type { AdvancedFilters } from "../types";
import { formatValue } from "../utils";
import "./rankingPanel.css";

const LEVELS: Array<{ value: RankingLevel; label: string }> = [
  { value: "service", label: "Prestations" },
  { value: "sub_post", label: "Sous-postes" },
  { value: "post", label: "Postes" },
];

const PAGE = 25;

type Line = {
  key: string;
  label: string;
  parent: string | null;
  value: number | null;
  /** Ce qui fixe le rang : la mesure si elle s'additionne, sinon la dépense
   *  présentée — classer par un taux ferait remonter des codes minuscules aux
   *  taux extrêmes, ce qui ne dit pas ce qui pèse. */
  weight: number;
  spend: number;
  /** Parts par type d'établissement, en fraction de la ligne. */
  split: Array<{ code: string; share: number }>;
};

export function RankingPanel({ filters, measure }: { filters: AdvancedFilters; measure: ExploreMeasure | null }) {
  const [level, setLevel] = useState<RankingLevel>("service");
  const [response, setResponse] = useState<RankingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [shown, setShown] = useState(PAGE);

  const filterKey = JSON.stringify(filters);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setShown(PAGE);
    runRanking({ ...filters, level }, controller.signal)
      .then((next) => { setResponse(next); setLoading(false); })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Le classement n’a pas pu être calculé.");
        setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, level]);

  // Une mesure non additive — un taux, une moyenne — ne se répartit pas entre
  // établissements : on répartit alors la dépense présentée, et on le dit.
  const splitOnMeasure = Boolean(measure?.additive);

  const lines: Line[] = useMemo(() => {
    if (!response || !measure) return [];
    return response.rows
      .map((row) => {
        const parts = Object.entries(row.facilities).map(([code, components]) => ({
          code,
          amount: splitOnMeasure ? evaluate(components, measure.formula_spec) ?? 0 : components.dep ?? 0,
        })).filter((part) => part.amount > 0);
        const whole = parts.reduce((sum, part) => sum + part.amount, 0);
        const value = evaluate(row.total, measure.formula_spec);
        return {
          key: row.key,
          label: row.label,
          parent: row.parent,
          value,
          weight: measure.additive ? Math.abs(value ?? 0) : row.total.dep ?? 0,
          spend: row.total.dep ?? 0,
          split: whole > 0 ? parts.map((part) => ({ code: part.code, share: part.amount / whole })) : [],
        };
      })
      .filter((line) => line.value !== null && line.weight > 0)
      .sort((left, right) => right.weight - left.weight);
  }, [response, measure, splitOnMeasure]);

  // La part et le cumul n'ont de sens que pour une mesure qui s'additionne.
  const total = measure?.additive ? lines.reduce((sum, line) => sum + (line.value ?? 0), 0) : null;
  const facilityLabel = new Map((response?.facilities ?? []).map((item) => [item.code, item.label]));
  const period = response
    ? (response.first_year === response.last_year ? String(response.first_year) : `${response.first_year}–${response.last_year}`)
    : "";

  if (!measure) return null;

  let cumulative = 0;
  return (
    <div className="ranking">
      <div className="ranking-head">
        <ChoiceSelect label="Classer les" options={LEVELS} value={level} onChange={(next) => setLevel(next as RankingLevel)} />
        <p className="ranking-note">
          {measure.label}, cumul {period}, année de soins
          {measure.additive ? "" : " · classé par dépense présentée"}
          {response ? ` · ${lines.length} ${lines.length > 1 ? "lignes" : "ligne"}` : ""}
        </p>
      </div>

      {response?.facilities.length ? (
        <div className="ranking-legend" aria-label="Types d’établissement">
          <span className="ranking-legend-title">
            {splitOnMeasure ? "Répartition par type d’établissement" : "Répartition de la dépense présentée par type d’établissement"}
          </span>
          {response.facilities.map((item) => (
            <span key={item.code} className="ranking-legend-item">
              <i className="ranking-swatch" data-facility={item.code} aria-hidden="true" />{item.label}
            </span>
          ))}
          <InfoHint label="Lire la répartition">
            Le type d’établissement est celui qui a facturé la prestation (variable ETE_TYP_SNDS). « Hors
            établissement ou non renseigné » réunit les soins de ville et les montants sans établissement,
            dont une large part des codes SMR créés en 2024.
          </InfoHint>
        </div>
      ) : null}

      {error ? <p className="ranking-state">{error}</p> : null}
      {loading && !response ? <p className="ranking-state">Calcul du classement…</p> : null}
      {response && !lines.length && !loading ? <p className="ranking-state">Rien à classer sur ce périmètre.</p> : null}

      {lines.length ? (
        <div className="damir-table-scroll ranking-scroll" tabIndex={0} role="group" aria-label="Classement du périmètre">
          <table className="ranking-table">
            <thead>
              <tr>
                <th scope="col">Rang</th>
                <th scope="col">{response?.level_label}</th>
                {measure.additive ? null : <th scope="col">Dépense présentée</th>}
                <th scope="col">{measure.label}</th>
                {total !== null ? <th scope="col">Part</th> : null}
                {total !== null ? <th scope="col">Cumul</th> : null}
                <th scope="col">Types d’établissement</th>
              </tr>
            </thead>
            <tbody>
              {lines.slice(0, shown).map((line, index) => {
                cumulative += line.value ?? 0;
                const tooltip = line.split
                  .map((part) => `${facilityLabel.get(part.code) ?? part.code} : ${formatValue(100 * part.share, "percent")}`)
                  .join("\n");
                return (
                  <tr key={line.key}>
                    <td className="ranking-rank">{index + 1}</td>
                    <th scope="row">
                      <span className="ranking-label">{line.label}</span>
                      {line.parent ? <span className="ranking-parent">{line.parent}</span> : null}
                    </th>
                    {measure.additive ? null : <td>{formatValue(line.spend, "money")}</td>}
                    <td>{formatValue(line.value, measure.kind)}</td>
                    {total !== null ? <td>{formatValue(total ? (100 * (line.value ?? 0)) / total : null, "percent")}</td> : null}
                    {total !== null ? <td>{formatValue(total ? (100 * cumulative) / total : null, "percent")}</td> : null}
                    <td>
                      <span className="ranking-bar" title={tooltip} aria-label={tooltip.replace(/\n/g, ", ")}>
                        {line.split.map((part) => (
                          <i key={part.code} className="ranking-seg" data-facility={part.code}
                             style={{ width: `${100 * part.share}%` }} />
                        ))}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {lines.length > shown ? (
        <button type="button" className="ranking-more" onClick={() => setShown((current) => current + PAGE)}>
          Afficher {Math.min(PAGE, lines.length - shown)} lignes de plus
        </button>
      ) : null}
    </div>
  );
}
