/** « Que comparez-vous ? » — le haut de tous les écrans Comparer.
 *
 *  Le même ordre partout : ① ce qu'on compare, et en quoi on le mesure ; les
 *  séries juste dessous ; ② le périmètre ; puis le graphique. On arrive, on lit
 *  d'abord le sujet, pas une rangée de filtres. Né sur DAMIR, étendu le
 *  01/12/2026 à Pathologies, CSP, Mortalité et Arrêts de travail.
 */

import type { ReactNode } from "react";
import "./compareQuestion.css";

/** Un titre d'étape numéroté : « 1 · Que comparez-vous ? », « 2 · Sur quel périmètre ? ». */
export function StepHead({ number, title, inside = false }: { number: number; title: string; inside?: boolean }) {
  return (
    <div className={inside ? "compare-question-head" : "compare-scope-head"}>
      <span className="compare-question-number" aria-hidden="true">{number}</span>
      <h2>{title}</h2>
    </div>
  );
}

/** Le bloc ①. `children` : une ou plusieurs rangées `CompareChoice` ;
 *  `measure` : le contrôle de la mesure, posé à droite. */
export function CompareQuestionPanel({ children, measure }: { children: ReactNode; measure?: ReactNode }) {
  return (
    <section className="panel compare-question" aria-label="Que comparez-vous ?">
      <StepHead number={1} title="Que comparez-vous ?" inside />
      <div className="compare-question-families">{children}</div>
      {measure ? (
        <div className="compare-question-measure">
          <span>Mesuré en</span>
          {measure}
        </div>
      ) : null}
    </section>
  );
}

/** Une rangée du bloc ① : un libellé, puis des boutons ou une phrase. */
export function CompareChoice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="compare-question-family" role="group" aria-label={label}>
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

/** Des boutons à choix unique, au format du bloc ①. */
export function ChoiceButtons<T extends string>({ options, value, onChange }: {
  options: Array<{ value: T; label: string }>; value: T; onChange: (next: T) => void;
}) {
  return (
    <>
      {options.map((item) => (
        <button key={item.value} type="button" aria-pressed={value === item.value}
          className={value === item.value ? "active" : ""} onClick={() => onChange(item.value)}>
          {item.label}
        </button>
      ))}
    </>
  );
}
