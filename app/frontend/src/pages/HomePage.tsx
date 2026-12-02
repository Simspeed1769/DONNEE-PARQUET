/* ────────────────────────────────────────────────────────────────────────────
   L'accueil : par où commencer quand on ne connaît pas la nomenclature.

   Un manager qui ouvrait DAMIR Studio tombait sur onze filtres avant le moindre
   graphique, et sur un total qui mêle frais de soins et prévoyance. Cette page
   part de l'autre bout : des questions qu'il se pose, chacune ouvrant l'écran
   déjà réglé pour y répondre. L'état de chaque écran vit dans son adresse ;
   une question n'est donc qu'un lien, et rien n'est recalculé ici.

   Les trois réserves du bas ne se cachent pas derrière une icône : ce sont
   celles qu'il faut avoir lues avant de citer un chiffre DAMIR.
   ──────────────────────────────────────────────────────────────────────────── */

import type { Metadata, PageKey } from "../types";
import "./home.css";

type Props = {
  metadata: Metadata;
  onOpen: (page: PageKey, params?: URLSearchParams) => void;
};

type Question = {
  question: string;
  answer: string;
  page: PageKey;
  params: Record<string, string>;
};

/** Chaque lien porte la période par défaut : la question doit se lire sur
 *  des années closes, quelle que soit l'année du jour. */
function questions(metadata: Metadata): Question[] {
  const period = {
    start_year: String(metadata.default_start_year),
    end_year: String(metadata.default_end_year),
  };
  return [
    {
      question: "Combien rembourse l’Assurance Maladie en frais de soins, et quelle est la tendance ?",
      answer: "Le montant remboursé année par année, hors indemnités journalières et invalidité.",
      page: "damir",
      params: { section: "panorama", view: "evolution", branch: "soins", measure: "reimbursed", ...period },
    },
    {
      question: "Quels postes pèsent le plus dans ce qui reste à payer après la Sécurité sociale ?",
      answer: "Le reste à charge après l’Assurance Maladie, classé par grand poste : la part que se partagent complémentaires et ménages.",
      page: "damir",
      params: { section: "compare", compare_by: "grand_post", view_compare: "rank", branch: "soins", measure: "out_of_pocket", ...period },
    },
    {
      question: "Dans quelles régions les dépassements d’honoraires pèsent le plus sur les consultations ?",
      answer: "La part des dépassements dans la dépense des consultations, région par région.",
      page: "damir",
      params: { section: "panorama", view: "territory", grand_post: "Consultations Visites", measure: "excess_share", ...period },
    },
    {
      question: "Quelles tranches d’âge concentrent les remboursements de soins ?",
      answer: "Le montant remboursé par tranche d’âge. Un montant total, pas un coût par personne.",
      page: "damir",
      params: { section: "panorama", view: "age", branch: "soins", measure: "reimbursed", ...period },
    },
    {
      question: "Combien coûtent les arrêts de travail, et pour qui ?",
      answer: "Les indemnités journalières publiées par l’Assurance Maladie : durée des arrêts, âge, région, secteur.",
      page: "arrets",
      params: {},
    },
    {
      question: "Que coûterait aux complémentaires une baisse du remboursement dentaire ?",
      answer: "Le transfert de charge d’une baisse de taux, réglé sur le décret n° 2026-809, et ce qu’il pèserait sur un portefeuille.",
      page: "simulate",
      params: {},
    },
  ];
}

const TIPS = [
  { action: "Copier le lien", text: "rouvre l’écran exactement tel qu’il est : un collègue voit le même graphique." },
  { action: "Enregistrer en PNG", text: "donne une image prête pour une diapositive, titre et source compris." },
  { action: "Les flèches ← →", text: "passent d’une lecture à l’autre dans le Panorama : évolution, territoire, âge…" },
];

export function HomePage({ metadata, onOpen }: Props) {
  const consolidated = metadata.reliability.consolidated_through;
  return (
    <div className="content-wrap home-page">
      <section className="hero">
        <div>
          <div className="eyebrow"><span>Accueil</span> DAMIR Studio</div>
          <h1>Par où commencer</h1>
          <p>Choisissez une question : l’écran s’ouvre déjà réglé pour y répondre. Tout reste modifiable ensuite.</p>
        </div>
      </section>

      <ol className="home-questions">
        {questions(metadata).map((item) => (
          <li key={item.question}>
            <button type="button" className="home-question" onClick={() => onOpen(item.page, new URLSearchParams(item.params))}>
              <strong>{item.question}</strong>
              <span>{item.answer}</span>
              <em aria-hidden="true">Ouvrir →</em>
            </button>
          </li>
        ))}
      </ol>

      <div className="home-columns">
        <section className="panel home-panel" aria-labelledby="home-caveats">
          <h2 id="home-caveats">À savoir avant de citer un chiffre</h2>
          <ul>
            <li>Ce sont les remboursements de l’Assurance Maladie, tous régimes : ni ceux des complémentaires, ni ce que paient les ménages.</li>
            <li>{consolidated
              ? `Les années après ${consolidated} sont incomplètes : tout n’est pas encore remboursé. L’écran le signale.`
              : "Les dernières années sont incomplètes : tout n’est pas encore remboursé. L’écran le signale."}</li>
            <li>DAMIR compte des montants et des actes, pas des personnes : il ne donne ni nombre de patients, ni coût par assuré.</li>
          </ul>
        </section>
        <section className="panel home-panel" aria-labelledby="home-tips">
          <h2 id="home-tips">Trois gestes utiles</h2>
          <ul>
            {TIPS.map((tip) => <li key={tip.action}><strong>{tip.action}</strong> {tip.text}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default HomePage;
