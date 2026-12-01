/** « Que comparez-vous ? » sur DAMIR : le sujet de la comparaison en boutons
 *  rangés par famille, la mesure à côté. La coquille est partagée avec les
 *  autres écrans (`components/CompareQuestion.tsx`).
 */

import { ChoiceButtons, CompareChoice, CompareQuestionPanel } from "../components/CompareQuestion";
import type { ExploreMeasure } from "../explore/model";
import { BREAKDOWNS, type BreakdownKey } from "./compareModel";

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
    <CompareQuestionPanel measure={
      <select value={measureKey} onChange={(event) => onMeasureChange(event.target.value)} aria-label="Mesure">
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
    }>
      {FAMILIES.map((family) => {
        const keys = family.keys.filter((key) => offered.includes(key));
        if (!keys.length) return null;
        return (
          <CompareChoice key={family.label} label={family.label}>
            <ChoiceButtons
              options={keys.map((key) => ({ value: key, label: LABELS[key] ?? BREAKDOWNS.find((item) => item.key === key)?.label ?? key }))}
              value={value}
              onChange={onChange}
            />
          </CompareChoice>
        );
      })}
    </CompareQuestionPanel>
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
