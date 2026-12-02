/* ────────────────────────────────────────────────────────────────────────────
   THESIS: une réforme du remboursement se simule en trois gestes — quels soins,
   quel taux, pour qui — et se lit en une phrase : « 523 M€ par an passeraient
   aux complémentaires ». Le calcul est écrit sous le chiffre, pour qu'on puisse
   le refaire à la main : base × écart de taux.
   STORY: on part du décret dentaire déjà réglé ; on bouge le curseur, le
   chiffre suit sans attendre ; on regarde qui est concerné ; on l'applique,
   si on veut, à un portefeuille.
   ──────────────────────────────────────────────────────────────────────────── */

import { useEffect, useMemo, useState } from "react";
import { getHierarchy, runSimulation } from "../api";
import { buildOption } from "../charts/buildOption";
import { useChartTokens, type ChartTokens } from "../charts/tokens";
import { ChartShell } from "../components/ChartShell";
import { InfoHint } from "../components/InfoHint";
import { PageHero } from "../components/PageHero";
import {
  AGE_BANDS, BREAKDOWNS, parsePortfolio, perHundred, portfolioCost, transferOf,
  type BreakdownKey, type Scenario, type Simulation, type SimulationRequest,
} from "../simulate/model";
import type { HierarchyOptions, Metadata } from "../types";
import { formatValue, grandPostLabel } from "../utils";
import "../simulate/simulate.css";

type Props = { metadata: Metadata; routeVersion: number };

const CUSTOM = "custom";
const EMPTY_OPTIONS: HierarchyOptions = { posts: [], sub_posts: [], services: [] };
/** Un montant qu'on cite : 523 M€, 5,23 Md€, 74 M€ — pas 523,18 M €. */
function money(value: number | null): string {
  if (value === null) return "—";
  const size = Math.abs(value);
  const number = (amount: number, digits: number) =>
    new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(amount);
  if (size >= 1e9) return `${number(value / 1e9, 2)} Md€`;
  if (size >= 1e6) return `${number(value / 1e6, size >= 1e8 ? 0 : 1)} M€`;
  return formatValue(value, "money");
}
const euros = (value: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value)} €`;
const cents = (value: number) => `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} €`;

function numberParam(params: URLSearchParams, name: string): number | null {
  const raw = params.get(name);
  return raw !== null && raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : null;
}

export function SimulatePage({ metadata, routeVersion }: Props) {
  const params = useMemo(() => new URLSearchParams(window.location.search), [routeVersion]);
  const tokens = useChartTokens();

  const [perimeter, setPerimeter] = useState(() => params.get("sim") ?? "dentaire");
  const [grandPost, setGrandPost] = useState<string | null>(() => params.get("sim_gp"));
  const [post, setPost] = useState<string | null>(() => params.get("sim_p"));
  const [subPost, setSubPost] = useState<string | null>(() => params.get("sim_sp"));
  const [currentRate, setCurrentRate] = useState<number | null>(() => numberParam(params, "sim_from"));
  const [proposed, setProposed] = useState<number | null>(() => numberParam(params, "sim_to"));
  const [year, setYear] = useState<number | null>(
    () => numberParam(params, "sim_year") ?? metadata.reliability.consolidated_through);
  const [contractsOnly, setContractsOnly] = useState(() => params.get("sim_contrats") === "1");
  const [zeroCharge, setZeroCharge] = useState(() => params.get("sim_rac0") === "1");
  const [breakdown, setBreakdown] = useState<BreakdownKey>(() => (params.get("sim_by") as BreakdownKey) || "age");
  const [mode, setMode] = useState(() => params.get("sim_mode") ?? "amount");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [pasting, setPasting] = useState(false);
  /** Le scénario gardé, pour le comparer à celui de l'écran. */
  const [kept, setKept] = useState<Scenario | null>(null);

  const custom = perimeter === CUSTOM;
  const request: SimulationRequest = {
    perimeter, grand_post: custom ? grandPost : null, post: custom ? post : null, sub_post: custom ? subPost : null,
    current_rate: currentRate, year, contracts_only: contractsOnly, exclude_zero_charge: zeroCharge,
  };
  const requestKey = JSON.stringify(request);

  const [result, setResult] = useState<Simulation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (custom && !grandPost) { setResult(null); setError(null); return; }
    const controller = new AbortController();
    let alive = true;
    setLoading(true);
    setError(null);
    runSimulation(request, controller.signal)
      .then((next) => { if (alive) setResult(next); })
      .catch((reason: Error) => { if (alive && reason.name !== "AbortError") { setError(reason.message); setResult(null); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const [options, setOptions] = useState<HierarchyOptions>(EMPTY_OPTIONS);
  useEffect(() => {
    if (!custom || !grandPost) { setOptions(EMPTY_OPTIONS); return; }
    const controller = new AbortController();
    getHierarchy(grandPost, post, subPost, controller.signal)
      .then(setOptions)
      .catch((reason: Error) => { if (reason.name !== "AbortError") setOptions(EMPTY_OPTIONS); });
    return () => controller.abort();
  }, [custom, grandPost, post, subPost]);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    next.set("page", "simulate");
    Object.entries({
      sim: perimeter, sim_gp: custom ? grandPost : null, sim_p: custom ? post : null, sim_sp: custom ? subPost : null,
      sim_from: currentRate, sim_to: proposed, sim_year: year, sim_contrats: contractsOnly ? "1" : null,
      sim_rac0: zeroCharge ? "1" : null, sim_by: breakdown, sim_mode: mode,
    }).forEach(([key, value]) => (value === null || value === "" ? next.delete(key) : next.set(key, String(value))));
    window.history.replaceState(null, "", `${window.location.pathname}?${next.toString()}`);
  });

  const preset = result?.presets.find((item) => item.key === perimeter) ?? null;
  const current = result?.current_rate ?? currentRate ?? 60;
  const target = proposed ?? result?.proposed_rate ?? current - 10;
  const delta = current - target;
  const transfer = result ? transferOf(result.kept_base, current, target) : null;
  const consolidated = metadata.reliability.consolidated_through;
  const incomplete = result && consolidated !== null && result.year > consolidated;

  // Un autre périmètre ou un autre taux actuel : le nouveau taux repart de la
  // proposition par défaut, plutôt que de garder un écart qui n'a plus de sens.
  const choosePerimeter = (next: string) => { setPerimeter(next); setCurrentRate(null); setProposed(null); setZeroCharge(false); };
  const chooseRate = (next: number) => { setCurrentRate(next); setProposed(null); };

  const people = breakdown !== "family" && (result?.breakdowns[breakdown] ?? []).some((row) => row.population);
  const shownMode = people ? mode : "amount";
  const scopeText = result
    ? `${result.label} · ${current} % → ${target} % · ${result.year}${contractsOnly ? " · contrats seulement" : ""}`
      + (zeroCharge ? " · sans le 100 % santé" : "")
    : "";
  const scenario: Scenario | null = result && transfer !== null
    ? { scope: scopeText, transfer, base: result.kept_base, overrun: result.kept_overrun, current, target }
    : null;

  const buildChart = (palette: ChartTokens) => {
    if (!result || !delta) return null;
    const rows = result.breakdowns[breakdown].filter((row) => !row.unknown);
    const values = rows.map((row) => {
      const amount = transferOf(row.base, current, target);
      return shownMode === "capita" ? (row.population ? amount / row.population : null) : amount;
    });
    return buildOption({
      form: breakdown === "age" || breakdown === "sexe" ? "bar" : "rank",
      categories: rows.map((row) => row.label),
      series: [{ key: "transfer", label: shownMode === "capita" ? "Par habitant et par an" : "Transfert", isOther: false, colorIndex: 0, values }],
      kind: "money", unitLabel: "€", tokens: palette, directLabels: false, rankBy: "category",
      xTitle: BREAKDOWNS.find((item) => item.key === breakdown)?.label,
    });
  };
  const option = buildChart(tokens);
  const tableRows = (result?.breakdowns[breakdown] ?? []).map((row) => {
    const amount = transferOf(row.base, current, target);
    return [row.label, money(row.base), money(amount), row.population ? cents(amount / row.population) : "—"];
  });
  const caveats = result ? [
    ...result.caveats,
    ...(breakdown !== "family" ? [result.population_note] : []),
    ...(result.breakdowns[breakdown].some((row) => row.unknown)
      ? ["Les lignes sans âge, sexe ou région connus sont dans le tableau, pas dans le graphique."] : []),
  ] : [];

  const ageRows = result?.breakdowns.age.filter((row) => !row.unknown && AGE_BANDS.includes(row.code)) ?? [];
  const portfolio = portfolioCost(ageRows, counts, delta);

  return (
    <div className="content-wrap simulate-page">
      <PageHero
        variant="simulate-hero"
        eyebrowLabel="Open DAMIR"
        eyebrowDetail="Taux de remboursement"
        title="Simuler une réforme"
        mission="Changez le taux de remboursement d’un ensemble de soins : l’écran calcule ce qui passerait aux complémentaires santé, et qui serait concerné."
      />

      <section className="panel simulate-steps">
        <div className="simulate-step">
          <span className="simulate-step-number">1</span>
          <div className="simulate-step-body">
            <h2>Quels soins ?</h2>
            <div className="pathology-toggle" role="group" aria-label="Soins concernés">
              {(result?.presets ?? [{ key: "dentaire", label: "Soins dentaires" }]).map((item) => (
                <button key={item.key} type="button" className={perimeter === item.key ? "active" : ""}
                  aria-pressed={perimeter === item.key} onClick={() => choosePerimeter(item.key)}>{item.label}</button>
              ))}
              <button type="button" className={custom ? "active" : ""} aria-pressed={custom}
                onClick={() => choosePerimeter(CUSTOM)}>Un autre poste</button>
            </div>
            {preset ? <p className="simulate-detail">{preset.detail}</p> : null}
            {custom ? (
              <div className="simulate-fields">
                <label><span>Grand poste</span>
                  <select value={grandPost ?? ""} onChange={(event) => { setGrandPost(event.target.value || null); setPost(null); setSubPost(null); setCurrentRate(null); setProposed(null); }}>
                    <option value="">Choisir…</option>
                    {metadata.grand_posts.map((item) => <option key={item} value={item}>{grandPostLabel(metadata, item)}</option>)}
                  </select></label>
                <label><span>Poste</span>
                  <select value={post ?? ""} disabled={!grandPost} onChange={(event) => { setPost(event.target.value || null); setSubPost(null); setCurrentRate(null); setProposed(null); }}>
                    <option value="">Tout le grand poste</option>
                    {options.posts.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select></label>
                <label><span>Sous-poste</span>
                  <select value={subPost ?? ""} disabled={!post} onChange={(event) => { setSubPost(event.target.value || null); setCurrentRate(null); setProposed(null); }}>
                    <option value="">Tout le poste</option>
                    {options.sub_posts.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select></label>
              </div>
            ) : null}
          </div>
        </div>

        <div className="simulate-step">
          <span className="simulate-step-number">2</span>
          <div className="simulate-step-body">
            <h2>Quel taux ?</h2>
            <div className="simulate-rates">
              <div>
                <span className="simulate-label">Aujourd’hui, la Sécu rembourse</span>
                <div className="pathology-toggle" role="group" aria-label="Taux actuel">
                  {[...(result?.rates ?? [])].sort((left, right) => left.rate - right.rate).map((item) => (
                    <button key={item.rate} type="button" className={current === item.rate ? "active" : ""}
                      aria-pressed={current === item.rate} onClick={() => chooseRate(item.rate)}
                      title={`${money(item.base)} de base remboursée à ce taux`}>{item.rate} %</button>
                  ))}
                </div>
              </div>
              <div className="simulate-target">
                <span className="simulate-label">Demain, elle rembourserait</span>
                <div className="simulate-slider">
                  <input type="range" min={0} max={100} step={1} value={target} aria-label="Nouveau taux"
                    onChange={(event) => setProposed(Number(event.target.value))} />
                  <strong>{target} %</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="simulate-step">
          <span className="simulate-step-number">3</span>
          <div className="simulate-step-body">
            <h2>Pour qui ?</h2>
            <div className="simulate-options">
              <label className="simulate-check">
                <input type="checkbox" checked={contractsOnly} onChange={(event) => setContractsOnly(event.target.checked)} />
                <span>Seulement ce que paieraient les contrats</span>
                <InfoHint label="ce que paieraient les contrats">
                  {"Retire les bénéficiaires de la C2S, dont la part est prise en charge par la C2S, et le régime local d’Alsace-Moselle, qui complète lui-même le remboursement."}
                </InfoHint>
              </label>
              {preset?.has_zero_charge ? (
                <label className="simulate-check">
                  <input type="checkbox" checked={zeroCharge} onChange={(event) => setZeroCharge(event.target.checked)} />
                  <span>Sans le panier 100 % santé</span>
                  <InfoHint label="le panier 100 % santé">
                    {"À cocher si le décret laisse le panier 100 % santé (prothèses sans reste à charge) hors de la réforme : le texte doit le trancher."}
                  </InfoHint>
                </label>
              ) : null}
              <label className="simulate-year"><span>Soins de</span>
                <select value={result?.year ?? year ?? ""} onChange={(event) => setYear(Number(event.target.value))}>
                  {[...(result?.years ?? [])].reverse().map((item) => <option key={item} value={item}>{item}</option>)}
                </select></label>
            </div>
          </div>
        </div>
        <div className={`pathology-loading-track ${loading ? "active" : ""}`}><span /></div>
      </section>

      {error ? <div className="analysis-error"><strong>La simulation n’a pas abouti</strong><span>{error}</span></div> : null}
      {custom && !grandPost ? <p className="damir-note">Choisissez un grand poste pour lancer la simulation.</p> : null}
      {incomplete ? (
        <p className="damir-note">Les soins de {result!.year} ne sont pas encore tous remboursés : la base sera revue à la hausse.</p>
      ) : null}

      {result && transfer !== null ? (
        <section className="panel simulate-result" aria-live="polite">
          <div className="simulate-headline">
            {delta === 0 ? (
              <p className="simulate-sentence">Même taux qu’aujourd’hui : rien ne change. Déplacez le curseur.</p>
            ) : (
              <>
                <strong className="simulate-amount">{money(Math.abs(transfer))} <small>par an</small></strong>
                <p className="simulate-sentence">
                  {delta > 0
                    ? "passeraient de l’Assurance Maladie aux complémentaires santé."
                    : "reviendraient des complémentaires santé à l’Assurance Maladie."}
                </p>
                <p className="simulate-formula">
                  {money(result.kept_base)} de soins remboursés à {current} % en {result.year}
                  {" × "}{Math.abs(delta)} point{Math.abs(delta) > 1 ? "s" : ""} = {money(Math.abs(transfer))}
                </p>
                {result.reference && preset && current === preset.rate ? (
                  <p className="simulate-reference">
                    Repère, pour {preset.rate - preset.proposed} points : {result.reference.label} ; ce calcul donne
                    {" "}{money(transferOf(result.base, preset.rate, preset.proposed))} sur tout le périmètre.
                    <InfoHint label="la source du repère">{result.reference.source}</InfoHint>
                  </p>
                ) : null}
                <button type="button" className="simulate-keep" onClick={() => setKept(scenario)}>
                  {kept ? "Garder celui-ci à la place" : "Garder ce scénario pour comparer"}
                </button>
                {!contractsOnly && result.excluded.c2s + result.excluded.local_regime > 0 ? (
                  <p className="simulate-reference">
                    Dont {money(Math.abs(transferOf(result.excluded.c2s, current, target)))} pour les bénéficiaires de la C2S
                    et {money(Math.abs(transferOf(result.excluded.local_regime, current, target)))} pour le régime local,
                    qui ne passent pas par les contrats.
                  </p>
                ) : null}
              </>
            )}
          </div>

          <ChainExample base={result.kept_base} overrun={result.kept_overrun} current={current} target={target} year={result.year} />
        </section>
      ) : null}

      {kept && scenario ? <ScenarioComparison kept={kept} shown={scenario} onClear={() => setKept(null)} /> : null}

      {result && delta !== 0 ? (
        <ChartShell
          title={`Qui serait concerné · ${shownMode === "capita" ? "par habitant et par an" : "transfert par an"}`}
          scopeLine={scopeText}
          readings={BREAKDOWNS.map((item) => ({ key: item.key, label: item.label }))}
          reading={breakdown}
          onReading={(key) => setBreakdown(key as BreakdownKey)}
          forms={people ? [{ key: "amount", label: "Montant" }, { key: "capita", label: "Par habitant" }] : undefined}
          form={shownMode}
          onForm={setMode}
          height={breakdown === "region" || breakdown === "family" ? 460 : 380}
          option={option}
          exportOption={(palette) => buildChart(palette) ?? option!}
          loading={loading}
          ariaLabel={`Transfert par ${BREAKDOWNS.find((item) => item.key === breakdown)?.label.toLocaleLowerCase("fr-FR")}`}
          tableColumns={[BREAKDOWNS.find((item) => item.key === breakdown)?.label ?? "", `Base à ${current} %`, "Transfert par an", "Par habitant"]}
          tableRows={tableRows}
          caveats={caveats}
          sourceLine="Source · Open DAMIR (cube des taux), Insee (population) · traitement Forsides"
          filenamePrefix="simulation_reforme"
          scope={scopeText}
          className="mortality-stage"
        />
      ) : null}

      {result && delta !== 0 && ageRows.some((row) => row.population) ? (
        <details className="panel simulate-portfolio">
          <summary>Appliquer à un portefeuille</summary>
          <p className="simulate-detail">
            Indiquez le nombre d’assurés par tranche d’âge, ou collez-les depuis un tableur. Chacun reçoit la moyenne
            nationale par habitant de sa tranche.
          </p>
          <button type="button" className="simulate-paste-toggle" aria-expanded={pasting} onClick={() => setPasting((open) => !open)}>
            {pasting ? "Fermer" : "Coller depuis un tableur"}
          </button>
          {pasting ? (
            <label className="simulate-paste">
              <span>
                Une ligne par âge ou par tranche : l’âge (ou le début de tranche), puis l’effectif.
                Les âges fins s’additionnent dans leur tranche.
              </span>
              <textarea rows={5} placeholder={"60-69\t5 000\n70-79\t3 000"}
                onChange={(event) => { const next = parsePortfolio(event.target.value); if (Object.keys(next).length) setCounts(next); }} />
            </label>
          ) : null}
          <div className="simulate-portfolio-grid">
            {ageRows.map((row) => (
              <label key={row.code}><span>{row.label}</span>
                <input type="number" min={0} step={100} inputMode="numeric" value={counts[row.code] ?? ""}
                  onChange={(event) => setCounts((value) => ({ ...value, [row.code]: Math.max(0, Number(event.target.value) || 0) }))} />
              </label>
            ))}
          </div>
          {portfolio.people ? (
            <p className="simulate-portfolio-result">
              <strong>{Math.abs(portfolio.total) >= 1e6 ? money(Math.abs(portfolio.total)) : euros(Math.abs(portfolio.total))} par an</strong> pour {new Intl.NumberFormat("fr-FR").format(portfolio.people)} assurés,
              soit <strong>{cents(Math.abs(portfolio.total) / portfolio.people / 12)} par assuré et par mois</strong>
              {" "}({cents(Math.abs(portfolio.total) / portfolio.people)} par an)
              {delta > 0 ? " de plus à la charge du portefeuille." : " de moins à la charge du portefeuille."}
            </p>
          ) : null}
          <p className="simulate-caveat">
            Une moyenne nationale par habitant, appliquée à vos effectifs : un portefeuille réel peut consommer plus ou moins de soins
            {contractsOnly ? "." : ". Cochez « Seulement ce que paieraient les contrats » pour retirer la C2S et le régime local."}
          </p>
        </details>
      ) : null}
    </div>
  );
}

/** Pour 100 € facturés : la Sécu, le ticket modérateur, le dépassement —
 *  aujourd'hui et demain. Le décret ne déplace que la frontière entre les deux
 *  premiers ; le dépassement, lui, reste où il est. */
function ChainExample({ base, overrun, current, target, year }: {
  base: number; overrun: number; current: number; target: number; year: number;
}) {
  const rows = [
    { key: "before", label: "Aujourd’hui", ...perHundred(base, overrun, current) },
    { key: "after", label: "Demain", ...perHundred(base, overrun, target) },
  ];
  // L'écart se calcule avant l'arrondi : 31,6 € − 26,4 € font 5 €, pas 32 − 26.
  const price = base + Math.max(0, overrun);
  const moved = Math.round((current - target) * (price > 0 ? base / price : 1));
  const label = (name: string, value: number) => (value >= 16 ? `${name} ${euros(value)}` : value >= 7 ? euros(value) : "");
  return (
    <div className="simulate-example" aria-label="Exemple pour 100 € facturés">
      <span className="simulate-label">
        Pour 100 € facturés
        <InfoHint label="le prix facturé">
          {`Prix facturé = base de remboursement (le tarif de la Sécu) + dépassement. Moyenne du périmètre en ${year} : `
            + `${money(base)} de base et ${money(Math.max(0, overrun))} de dépassements. Le ticket modérateur est la part `
            + "de la base que la Sécu ne paie pas : un contrat responsable le couvre en entier. Le dépassement est couvert "
            + "selon les garanties du contrat, le reste est payé par le patient."}
        </InfoHint>
      </span>
      {rows.map((item) => (
        <div key={item.key} className="simulate-bar-row">
          <span className="simulate-bar-name">{item.label}</span>
          <div className="simulate-bar">
            <span className="simulate-bar-amo" style={{ width: `${item.secu}%` }}>{label("Sécu", item.secu)}</span>
            <span className="simulate-bar-comp" style={{ width: `${item.copay}%` }}>{label("Ticket mod.", item.copay)}</span>
            {item.overrun > 0 ? <span className="simulate-bar-over" style={{ width: `${item.overrun}%` }}>{label("Dépassement", item.overrun)}</span> : null}
          </div>
        </div>
      ))}
      <div className="simulate-legend" aria-hidden="true">
        <span><i className="simulate-bar-amo" />Sécu</span>
        <span><i className="simulate-bar-comp" />Ticket modérateur</span>
        {rows[0].overrun > 0 ? <span><i className="simulate-bar-over" />Dépassement</span> : null}
      </div>
      {moved !== 0 ? (
        <p className="simulate-chain-note">
          {euros(Math.abs(moved))} {moved > 0 ? "passent de la Sécu au ticket modérateur" : "reviennent du ticket modérateur à la Sécu"}
          {rows[0].overrun > 0 ? ` ; le dépassement (${euros(rows[0].overrun)}) ne bouge pas.` : "."}
        </p>
      ) : null}
    </div>
  );
}

/** Deux scénarios côte à côte : celui qu'on a gardé, celui de l'écran. */
function ScenarioComparison({ kept, shown, onClear }: { kept: Scenario; shown: Scenario; onClear: () => void }) {
  const gap = shown.transfer - kept.transfer;
  const share = kept.transfer ? gap / Math.abs(kept.transfer) : null;
  const sign = (value: number) => (value > 0 ? "+" : value < 0 ? "−" : "");
  return (
    <section className="panel simulate-compare" aria-label="Deux scénarios comparés">
      <div className="simulate-compare-head">
        <h2>Deux scénarios</h2>
        <button type="button" onClick={onClear}>Effacer le scénario gardé</button>
      </div>
      <div className="simulate-compare-grid">
        {[{ key: "A", title: "Gardé", item: kept }, { key: "B", title: "À l’écran", item: shown }].map(({ key, title, item }) => (
          <div key={key} className="simulate-compare-card">
            <span className="simulate-label">{key} · {title}</span>
            <strong>{money(Math.abs(item.transfer))}</strong>
            <p>{item.scope}</p>
          </div>
        ))}
        <div className="simulate-compare-card simulate-compare-gap">
          <span className="simulate-label">Écart B − A</span>
          <strong>{gap === 0 ? "Aucun" : `${sign(gap)}${money(Math.abs(gap))}`}</strong>
          <p>{share === null || gap === 0 ? "Les deux scénarios coûtent autant." : `${sign(gap)}${Math.abs(Math.round(share * 100))} % par rapport à A`}</p>
        </div>
      </div>
    </section>
  );
}

export default SimulatePage;
