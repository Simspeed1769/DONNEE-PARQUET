/** Le périmètre propre d'une série comparée.
 *
 *  L'écran Comparer part d'un périmètre unique découpé selon une dimension :
 *  toutes les séries y partagent exactement les mêmes filtres, et seule la
 *  modalité change. C'est la comparaison la plus sûre — une seule chose varie —
 *  mais elle ne sait répondre ni à « les hommes de plus de 60 ans dépensent-ils
 *  plus que l'ensemble des femmes ? », ni à « la pharmacie en Île-de-France
 *  contre l'hospitalisation en Bretagne ».
 *
 *  Ce module ouvre les deux. Une série peut porter **son jeu de filtres
 *  complet** — prestation, territoire, âge, sexe, assurance, enveloppe, motif —
 *  indépendant de celui des autres. Deux règles la tiennent honnête :
 *
 *  1. **La période n'est jamais propre à une série.** Toutes partagent l'axe du
 *     temps ; deux périodes différentes sur un même axe ne se comparent pas,
 *     elles se superposent par accident.
 *  2. **Ce qui diffère est écrit.** Chaque série affiche, sous son nom, les
 *     filtres qui la distinguent du périmètre commun. Sans cela la souplesse
 *     devient un piège : deux courbes semblables laisseraient croire à une
 *     comparaison toutes choses égales par ailleurs.
 */

import type { AdvancedFilters, CodeOption, Metadata } from "../types";
import { motivesShortcutLabel } from "../utils";

/** Le périmètre d'une série : un jeu de filtres complet, ou rien — auquel cas
 *  la série suit le périmètre commun. */
export type SeriesScope = AdvancedFilters;

/** Une série composée librement, qui ne descend d'aucune modalité. Interne au
 *  module : seul `isFree` a besoin de la valeur exacte du préfixe. */
const FREE_PREFIX = "free:";

export function isFree(key: string): boolean {
  return key.startsWith(FREE_PREFIX);
}

let freeCounter = 0;

/** Une clé de série libre, fraîche à chaque appel. */
export function newFreeKey(): string {
  freeCounter += 1;
  return `${FREE_PREFIX}${Date.now().toString(36)}${freeCounter}`;
}

/** La dimension découpée ne peut pas être redéfinie par une série : restreindre
 *  le sexe d'une série alors qu'on compare les sexes ne veut rien dire. */
const BREAKDOWN_FIELD: Record<string, keyof AdvancedFilters> = {
  region: "regions",
  age: "ages",
  sex: "sexes",
  service: "service_codes",
  grand_post: "grand_post",
  post: "post",
  sub_post: "sub_post",
  insurance: "insurances",
  envelope: "envelopes",
  ald: "ald",
  sector: "sectors",
  facility: "facilities",
  motive: "motives",
  c2s: "c2s",
};

/** Les champs qu'une série tirée d'une modalité peut redéfinir. Une série
 *  libre, elle, les redéfinit tous : elle n'est rattachée à aucune modalité. */
export function lockedField(breakdown: string, free: boolean): keyof AdvancedFilters | null {
  return free ? null : BREAKDOWN_FIELD[breakdown] ?? null;
}

const ARRAY_FIELDS = [
  "service_codes", "sexes", "ages", "regions", "insurances", "envelopes",
  "sectors", "facilities", "motives", "c2s",
] as const;

/** Le périmètre de départ d'une série tirée d'une modalité.
 *
 *  Une série « Pharmacie » **est** le périmètre commun restreint à la
 *  pharmacie : cette restriction est implicite tant que la série n'a pas de
 *  périmètre propre, mais elle doit être écrite noir sur blanc dès qu'on lui en
 *  donne un. Partir du seul périmètre commun la perdrait en silence — régler le
 *  sexe sur « femmes » transformerait la pharmacie en *tous les postes*, avec un
 *  montant qui triple sans que rien ne l'annonce.
 *
 *  Une série libre, elle, ne descend d'aucune modalité : son périmètre de départ
 *  est le périmètre commun, sans plus.
 */
export function scopeForSeries(breakdown: string, key: string, free: boolean,
                               base: AdvancedFilters): SeriesScope {
  const scope: SeriesScope = { ...base };
  const field = lockedField(breakdown, free);
  if (!field) return scope;

  if (field === "grand_post" || field === "post" || field === "sub_post") {
    scope[field] = key;
    return scope;
  }
  if (field === "ald") {
    scope.ald = Number(key);
    return scope;
  }
  const code = Number(key);
  const listed = ARRAY_FIELDS.find((candidate) => candidate === field);
  if (listed && Number.isFinite(code)) scope[listed] = [code];
  return scope;
}

type ScopeChip = { field: string; text: string };

function named(codes: number[], options: CodeOption[],
               plural: (count: number) => string, limit = 2): string {
  if (codes.length <= limit) {
    return codes
      .map((code) => options.find((option) => option.code === code)?.label ?? String(code))
      .join(", ");
  }
  return plural(codes.length);
}

/** Tranche d'âge hors échelle : elle n'a pas de place dans un intervalle. */
const AGE_UNKNOWN = 99;

/** Les tranches d'âge se disent en intervalle quand elles en forment un.
 *
 *  « 3 tranches d'âge » n'apprend rien à qui lit une légende ; « 60 ans et
 *  plus » dit exactement ce que la série contient. */
function ageRange(codes: number[], options: CodeOption[]): string {
  const scale = options.filter((option) => option.code !== AGE_UNKNOWN)
    .map((option) => option.code)
    .sort((left, right) => left - right);
  const chosen = [...codes].sort((left, right) => left - right)
    .filter((code) => code !== AGE_UNKNOWN);
  if (!chosen.length) return "âge inconnu";

  const first = scale.indexOf(chosen[0]);
  const last = scale.indexOf(chosen[chosen.length - 1]);
  const contiguous = first >= 0 && last >= 0
    && last - first + 1 === chosen.length
    && chosen.every((code, index) => scale[first + index] === code);

  if (!contiguous) {
    return chosen.length <= 2
      ? chosen.map((code) => options.find((option) => option.code === code)?.label ?? String(code)).join(", ")
      : `${chosen.length} tranches d’âge`;
  }
  if (chosen.length === 1) {
    return options.find((option) => option.code === chosen[0])?.label ?? String(chosen[0]);
  }
  if (last === scale.length - 1) return `${chosen[0]} ans et plus`;
  if (first === 0) return `moins de ${chosen[chosen.length - 1] + 10} ans`;
  return `${chosen[0]}–${chosen[chosen.length - 1] + 9} ans`;
}

/** Ce qui distingue une série du périmètre commun, champ par champ.
 *
 *  C'est ce que l'écran affiche en gris sous chaque série : la liste exacte de
 *  ce qu'elle contient de particulier. Une série sans puce partage le périmètre
 *  commun, et c'est visible d'un coup d'œil.
 */
export function scopeChips(scope: SeriesScope | undefined, base: AdvancedFilters,
                           metadata: Metadata): ScopeChip[] {
  if (!scope) return [];
  const chips: ScopeChip[] = [];

  (["grand_post", "post", "sub_post"] as const).forEach((field) => {
    if (scope[field] && scope[field] !== base[field]) {
      chips.push({ field, text: String(scope[field]) });
    }
  });

  const differs = (field: (typeof ARRAY_FIELDS)[number]) =>
    JSON.stringify([...scope[field]].sort()) !== JSON.stringify([...base[field]].sort());

  if (differs("service_codes") && scope.service_codes.length) {
    chips.push({
      field: "service_codes",
      text: scope.service_codes.length === 1
        ? `prestation ${scope.service_codes[0]}`
        : `${scope.service_codes.length} prestations`,
    });
  }
  if (differs("ages") && scope.ages.length) {
    chips.push({ field: "ages", text: ageRange(scope.ages, metadata.ages) });
  }
  if (differs("sexes") && scope.sexes.length) {
    chips.push({
      field: "sexes",
      text: named(scope.sexes, metadata.sexes, (count) => `${count} modalités de sexe`),
    });
  }
  if (differs("regions") && scope.regions.length) {
    chips.push({
      field: "regions",
      text: named(scope.regions, metadata.regions, (count) => `${count} territoires`),
    });
  }
  if (differs("insurances") && scope.insurances.length) {
    chips.push({
      field: "insurances",
      text: named(scope.insurances, metadata.insurances, (count) => `${count} natures d’assurance`),
    });
  }
  if (differs("envelopes") && scope.envelopes.length) {
    chips.push({
      field: "envelopes",
      text: named(scope.envelopes, metadata.envelopes, (count) => `${count} enveloppes`),
    });
  }
  if (differs("sectors") && scope.sectors.length) {
    chips.push({
      field: "sectors",
      text: named(scope.sectors, metadata.sectors, (count) => `${count} secteurs`),
    });
  }
  if (differs("facilities") && scope.facilities.length) {
    chips.push({
      field: "facilities",
      text: named(scope.facilities, metadata.facilities, (count) => `${count} types d’établissement`),
    });
  }
  if (differs("motives") && scope.motives.length) {
    chips.push({
      field: "motives",
      text: motivesShortcutLabel(metadata, scope.motives) ?? named(scope.motives, metadata.motives, (count) => `${count} motifs d’exonération`),
    });
  }
  if (differs("c2s") && scope.c2s.length) {
    chips.push({ field: "c2s", text: named(scope.c2s, metadata.c2s, (count) => `${count} modalités de C2S`) });
  }
  if (scope.ald !== base.ald && scope.ald !== null) {
    chips.push({ field: "ald", text: scope.ald ? "ALD" : "hors ALD" });
  }

  return chips;
}
