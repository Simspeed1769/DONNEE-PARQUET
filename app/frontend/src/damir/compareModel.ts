/** Le modèle de DAMIR Comparer : ses axes, ses vues, son adresse.
 *
 *  Séparé du composant au point 2.4. Ce qui vit ici ne rend rien : ce sont les
 *  **règles** de l'écran — selon quoi on peut comparer, quelles formes existent
 *  et à quelle question chacune répond, et comment tout cela se lit dans
 *  l'adresse. Le composant, lui, ne fait plus que les appliquer.
 *
 *  C'est la règle d'organisation du dépôt, tenue sur les cinq bases : le modèle
 *  d'un côté, les builders de graphiques de l'autre, aucune règle dans le JSX.
 */

import type { AdvancedFilters } from "../types";
import type { ChartForm } from "../charts/buildOption";
import type { Reading } from "../explore/model";
import type { SeriesScope } from "../explore/seriesScope";

export type BreakdownKey = "grand_post" | "post" | "sub_post" | "service" | "region" | "age" | "sex"
  | "sector" | "facility" | "motive" | "c2s" | "year";

/** `field` est ce qu'on envoie à `/api/explore` ; `null` pour Année, qui
 *  n'est pas une dimension du serveur — elle demande simplement de ne pas en
 *  choisir une, et l'axe du temps reste l'axe du temps. */
export const BREAKDOWNS: Array<{ key: BreakdownKey; label: string; field: string | null }> = [
  { key: "grand_post", label: "Grands postes", field: "grand_post" },
  { key: "post", label: "Postes", field: "post" },
  { key: "sub_post", label: "Sous-postes", field: "sub_post" },
  { key: "service", label: "Prestations", field: "service" },
  { key: "region", label: "Région", field: "region" },
  { key: "age", label: "Âge", field: "age" },
  { key: "sex", label: "Sexe", field: "sex" },
  { key: "sector", label: "Secteur", field: "sector" },
  { key: "facility", label: "Type d’établissement", field: "facility" },
  { key: "motive", label: "Motif d’exonération", field: "motive" },
  { key: "c2s", label: "Complémentaire santé solidaire", field: "c2s" },
  { key: "year", label: "Année", field: null },
];

/** Les quatre niveaux de la hiérarchie des prestations, du plus large au plus
 *  fin. Les autres axes — région, âge, sexe, secteur — n'en font pas partie :
 *  restreindre la portée ne les épuise jamais. */
const HIERARCHY: BreakdownKey[] = ["grand_post", "post", "sub_post", "service"];

export function isHierarchy(key: BreakdownKey): boolean {
  return HIERARCHY.includes(key);
}

/** Le niveau qui a encore quelque chose à comparer, juste sous ce que la
 *  portée a déjà fixé.
 *
 *  Comparer « les grands postes » quand la portée n'en retient qu'un donne une
 *  série unique : une question qu'on ne pose pas. L'écran descend donc d'un
 *  cran à chaque fois que la portée se resserre — grand poste choisi, on
 *  compare ses postes ; poste choisi, ses sous-postes ; sous-poste choisi, ses
 *  prestations. C'est le modèle qui décide, comme ailleurs : l'utilisateur n'a
 *  pas à deviner qu'il lui reste un menu à changer pour que son écran dise
 *  quelque chose.
 */
export function naturalBreakdown(filters: AdvancedFilters): BreakdownKey {
  if (filters.sub_post) return "service";
  if (filters.post) return "sub_post";
  if (filters.grand_post) return "post";
  return "grand_post";
}

/** Le découpage courant est-il épuisé par la portée ? Vrai quand il désigne un
 *  niveau de hiérarchie que la portée a déjà fixé — le graphique n'y tiendrait
 *  qu'une série. Un axe hors hiérarchie n'est jamais épuisé, et un niveau plus
 *  fin que la portée reste un choix légitime : comparer les prestations d'un
 *  grand poste sans passer par les postes se défend. */
export function breakdownIsSpent(breakdown: BreakdownKey, filters: AdvancedFilters): boolean {
  if (!isHierarchy(breakdown)) return false;
  return HIERARCHY.indexOf(breakdown) < HIERARCHY.indexOf(naturalBreakdown(filters));
}

export type ViewKey = "line" | "bar" | "rank" | "index" | "change" | "pie"
  | "shareArea" | "diverging" | "heatmap";

export type View = {
  key: ViewKey;
  label: string;
  form: ChartForm;
  reading: Reading;
  needsAdditive?: boolean;
  /** Forme qui compose un tout à partir des séries : elle ment dès qu'elles ne
   *  portent pas sur la même population. */
  cumulative?: boolean;
  /** Nombre d'années sous lequel la forme n'a rien à montrer : une déformation
   *  dans le temps demande au moins deux points, un écart aussi. */
  needsYears?: number;
  /** Nombre de séries sous lequel la forme est moins lisible que celles qu'elle
   *  remplacerait : une carte de chaleur à deux lignes est un tableau. */
  needsSeries?: number;
  question: string;
};

/** Les six vues de l'ancienne comparaison des prestations, reprises telles
 *  quelles : l'empilement de l'ancienne comparaison libre n'y figurait pas,
 *  il ne revient pas ici non plus. */
export const VIEWS: View[] = [
  { key: "line", label: "Courbes", form: "line", reading: "value", question: "Combien, et comment cela évolue-t-il ?" },
  { key: "bar", label: "Barres", form: "bar", reading: "value", question: "Combien, année par année ?" },
  { key: "rank", label: "Classement", form: "rank", reading: "value", question: "Laquelle pèse le plus ?" },
  { key: "index", label: "Base 100", form: "line", reading: "index", question: "Laquelle progresse le plus vite, quelle que soit sa taille ?" },
  { key: "change", label: "Variation", form: "bar", reading: "change", question: "De combien chacune varie-t-elle d'une année sur l'autre ?" },
  { key: "pie", label: "Camembert", form: "pie", reading: "value", needsAdditive: true, cumulative: true, question: "Comment le total se partage-t-il ?" },
  // « Aires 100 % » promettrait un empilement qui remplit la hauteur ; les
  // séries retenues ne pèsent qu'une partie du total, et le reste n'est pas
  // dessiné quand « Autres » est masqué. Le nom dit donc la forme, et l'axe dit
  // la part.
  { key: "shareArea", label: "Aires empilées", form: "shareArea", reading: "share", needsAdditive: true, cumulative: true, needsYears: 2, question: "Comment le partage du total se déforme-t-il d’une année à l’autre ?" },
  { key: "diverging", label: "Écarts", form: "diverging", reading: "value", needsYears: 2, question: "Qui progresse, qui recule sur la période ?" },
  { key: "heatmap", label: "Carte de chaleur", form: "heatmap", reading: "value", needsYears: 2, needsSeries: 4, question: "Où et quand est-ce le plus fort ?" },
];

export const MAX_SERIES = 8;
export const SERIES_COUNTS = [2, 5, 8] as const;
export const CHART_HEIGHT = 452;

/** Le nom du paramètre ne vit qu'ici : `fallback` sert quand l'adresse n'en
 *  porte pas, et l'appelant n'a pas à le connaître pour savoir s'il est là. */
export function breakdownFromParams(
  params: URLSearchParams, fallback: BreakdownKey = "grand_post",
): BreakdownKey {
  const raw = params.get("compare_by");
  return BREAKDOWNS.some((item) => item.key === raw) ? raw as BreakdownKey : fallback;
}

export function namesFromParams(params: URLSearchParams): Record<string, string> {
  const raw = params.get("series_names");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

export function scopesFromParams(params: URLSearchParams): Record<string, SeriesScope> {
  const raw = params.get("series_scopes");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, SeriesScope>;
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

/** Ce qu'on compare, nommé comme sur les autres écrans :
 *  « Montant remboursé · 5 grands postes comparés ». */
const COMPARED: Record<BreakdownKey, [string, string, "m" | "f"]> = {
  grand_post: ["grand poste", "grands postes", "m"],
  post: ["poste", "postes", "m"],
  sub_post: ["sous-poste", "sous-postes", "m"],
  service: ["prestation", "prestations", "f"],
  region: ["région", "régions", "f"],
  age: ["tranche d’âge", "tranches d’âge", "f"],
  sex: ["série", "séries", "f"],
  sector: ["secteur", "secteurs", "m"],
  facility: ["type d’établissement", "types d’établissement", "m"],
  motive: ["motif d’exonération", "motifs d’exonération", "m"],
  c2s: ["série", "séries", "f"],
  year: ["série", "séries", "f"],
};

export function comparedLabel(key: BreakdownKey, count: number): string {
  const [one, many, gender] = COMPARED[key];
  const verb = `comparé${gender === "f" ? "e" : ""}${count > 1 ? "s" : ""}`;
  return `${count} ${count > 1 ? many : one} ${verb}`;
}
