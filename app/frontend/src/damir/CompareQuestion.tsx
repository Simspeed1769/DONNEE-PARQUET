/** « Que comparez-vous ? » — la première chose qu'on lit en arrivant sur Comparer.
 *
 *  Le sujet de la comparaison vivait au milieu de la barre de filtres, entre la
 *  période et le territoire : on arrivait devant douze champs sans savoir
 *  lequel décidait de ce qu'on regarde. Il passe en tête, en boutons rangés
 *  par famille, avec la mesure à côté ; les filtres viennent ensuite, sous
 *  leur propre titre, comme le périmètre de cette comparaison.
 */

import type { ExploreMeasure } from "../explore/model";
import { BREAKDOWNS, type BreakdownKey } from "./compareModel";
import "./compareQuestion.css";

const FAMILIES: Array<{ label: string; keys: BreakdownKey[] }> = [
  { label: "Des soins", keys: ["grand_post", "post", "sub_post", "service"] },
  { label: "Des personnes", keys: ["age", "sex", "region"] },
  { label: "Le cadre du soin", keys: ["sector", "facility", "motive", "c2s"] },
  { label: "Librement", keys: ["year"] },
];

/** Le libellé du bouton : la question, pas le nom de colonne. */
const LABELS: Partial<Record<BreakdownKey, string>> = {
  age: "Tranches d’âge",
  sex: "Femmes et hommes",
  region: "Régions",
  sector: "Public et privé",
  facility: "Types d’établissement",
  motive: "Motifs d’exonération",
  c2s: "Avec ou sans C2S",
  year: "Séries à composer",
};

type Props = {
  value: BreakdownKey;
  offered: BreakdownKey[];
  onChange: (next: BreakdownKey) => void;
  measureKey: string;
  measureFamilies: Array<[string, ExploreMeasure[]]>;
  onMeasureChange: (next: string) => void;
};

export function CompareQuestion({ value, offered, onChange, measureKey, measureFamilies, onMeasureChange }: Props) {
  return (
    <section className="panel compare-question" aria-label="Que comparez-vous ?">
      <div className="compare-question-head">
        <span className="compare-question-number" aria-hidden="true">1</span>
        <h2>Que comparez-vous ?</h2>
      </div>
      <div className="compare-question-families">
        {FAMILIES.map((family) => {
          const keys = family.keys.filter((key) => offered.includes(key));
          if (!keys.length) return null;
          return (
            <div key={family.label} className="compare-question-family" role="group" aria-label={family.label}>
              <span>{family.label}</span>
              <div>
                {keys.map((key) => (
                  <button key={key} type="button" aria-pressed={value === key}
                    className={value === key ? "active" : ""} onClick={() => onChange(key)}>
                    {LABELS[key] ?? BREAKDOWNS.find((item) => item.key === key)?.label ?? key}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <label className="compare-question-measure">
        <span>Mesuré en</span>
        <select value={measureKey} onChange={(event) => onMeasureChange(event.target.value)}>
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
    </section>
  );
}

/** Le titre du graphique dit ce qu'on compare, en français. */
const SUBJECTS: Record<BreakdownKey, string> = {
  grand_post: "selon le grand poste",
  post: "selon le poste",
  sub_post: "selon le sous-poste",
  service: "selon la prestation",
  region: "selon la région",
  age: "selon l’âge",
  sex: "femmes et hommes",
  sector: "public et privé",
  facility: "selon le type d’établissement",
  motive: "selon le motif d’exonération",
  c2s: "avec ou sans C2S",
  year: "séries composées",
};

export function comparisonTitle(measure: string, key: BreakdownKey, period: string): string {
  const joiner = key === "sex" || key === "sector" || key === "c2s" || key === "year" ? ", " : " ";
  return `${measure}${joiner}${SUBJECTS[key]}, ${period}`;
}
