/** Chercher dans la CCAM : un mot, un code, et le filtre se pose.
 *
 *  Les menus déroulants obligent à savoir où un acte est rangé — « la
 *  coloscopie, c'est l'appareil digestif, puis quel sous-chapitre ? ». La
 *  recherche part de ce que l'on sait : un mot du libellé (« coloscopie »,
 *  « genou prothese ») ou le début d'un code (« HHQE »). Accents et
 *  majuscules ne comptent pas. Le serveur rend chapitres, sous-chapitres et
 *  actes ; en choisir un pose les filtres correspondants.
 */

import { useEffect, useRef, useState } from "react";
import { searchCcam } from "../api";
import type { CcamSearchResult } from "../types";
import { formatValue } from "../utils";
import { chapterLabel } from "./model";

export type CcamPick =
  | { kind: "chapter"; chapter: string }
  | { kind: "subchapter"; chapter: string; subchapter: string }
  | { kind: "act"; chapter: string; subchapter: string; code: string };

type Props = { onPick: (pick: CcamPick) => void };

/** Deux lettres au moins : en deçà, tout correspond. */
const MIN_LENGTH = 2;

export function CcamSearch({ onPick }: Props) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<CcamSearchResult | null>(null);
  const [open, setOpen] = useState(false);
  const holder = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const text = query.trim();
    if (text.length < MIN_LENGTH) { setResult(null); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchCcam(text, controller.signal)
        .then(setResult)
        .catch((reason: Error) => { if (reason.name !== "AbortError") setResult(null); });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!holder.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const pick = (next: CcamPick) => {
    onPick(next);
    setOpen(false);
    setQuery("");
  };

  const choices: Array<{ group: string; key: string; label: string; detail?: string; pick: CcamPick }> = result ? [
    ...result.acts.map((item) => ({
      group: "Actes", key: `a-${item.code}`, label: `${item.code} · ${item.label}`,
      detail: item.actes === null ? item.chapter : `${formatValue(item.actes, "quantity")} actes · ${item.chapter}`,
      pick: { kind: "act", chapter: item.chapter, subchapter: item.subchapter, code: item.code } as CcamPick,
    })),
    ...result.subchapters.map((item) => ({
      group: "Sous-chapitres", key: `s-${item.chapter}-${item.label}`, label: item.label, detail: item.chapter,
      pick: { kind: "subchapter", chapter: item.chapter, subchapter: item.label } as CcamPick,
    })),
    ...result.chapters.map((item) => ({
      group: "Chapitres", key: `c-${item.label}`, label: chapterLabel(item.label),
      pick: { kind: "chapter", chapter: item.label } as CcamPick,
    })),
  ] : [];
  const groups = ["Chapitres", "Sous-chapitres", "Actes"]
    .map((group) => ({ group, items: choices.filter((item) => item.group === group) }))
    .filter((entry) => entry.items.length);
  const showPanel = open && query.trim().length >= MIN_LENGTH && result !== null;

  return (
    <div className="cause-select ccam-search" ref={holder}>
      <input
        type="search"
        value={query}
        placeholder="Rechercher un acte, un code ou un chapitre : coloscopie, HHQE, genou…"
        aria-label="Rechercher dans la CCAM"
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "Enter" && choices.length) pick(choices[0].pick);
        }}
      />
      {showPanel ? (
        <div className="cause-select-panel" role="listbox" aria-label="Résultats de la recherche">
          <small>{choices.length ? `${choices.length} résultat${choices.length > 1 ? "s" : ""}` : ""}</small>
          <div className="cause-select-list">
            {groups.map((entry) => (
              <div key={entry.group} className="cause-group">
                <p>{entry.group}</p>
                {entry.items.map((item) => (
                  <button key={item.key} type="button" role="option" aria-selected={false}
                    className="cause-option" onClick={() => pick(item.pick)}>
                    {item.label}
                    {item.detail ? <small className="ccam-search-detail">{item.detail}</small> : null}
                  </button>
                ))}
              </div>
            ))}
            {!choices.length ? <p className="cause-empty">Rien ne correspond dans la CCAM.</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
