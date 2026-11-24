"""Les arrêts de travail indemnisés : sixième base, séries publiées par ameli.

Cette base dit ce que DAMIR ne peut pas dire — combien d'arrêts, combien de
personnes, combien de temps — et ne dit rien de ce que DAMIR sait : ni motif
d'exonération, ni prescripteur, ni croisement. Les deux ne s'additionnent pas :
celle-ci couvre le régime général hors indépendants, DAMIR tous les régimes.

**Les axes ne se croisent pas.** La durée, l'âge, la région, le département et
le secteur sont publiés dans des séries séparées. La réponse les donne côte à
côte ; aucune requête n'en filtre un par un autre, parce que la source ne le
permet pas.

**Ce qui s'additionne dépend de la mesure et de l'axe.** Arrêts, journées et
montants se partagent exactement sur chaque axe. Les bénéficiaires, non : une
personne qui a deux arrêts de durées différentes compte dans deux tranches.
Seul l'âge, fixé au 31 décembre, range chacun dans une case unique.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Any, Protocol

from pydantic import BaseModel


class ArretsRepository(Protocol):
    has_arrets: bool

    def query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]: ...


RISKS = {
    "maladie": "Maladie",
    "atmp": "Accidents du travail et maladies professionnelles",
    "maternite": "Maternité et adoption",
    "tpt": "Temps partiel thérapeutique (maladie)",
}
POPULATIONS = {"ensemble": "Femmes et hommes", "femmes": "Femmes", "hommes": "Hommes"}
AXES = {
    "duree": "Durée de l’arrêt",
    "age": "Âge",
    "region": "Région",
    "departement": "Département",
    "naf": "Secteur d’activité",
}

EVERY_AXIS = tuple(AXES)
MEASURES: dict[str, dict[str, Any]] = {
    "arrets": {"label": "Arrêts indemnisés", "kind": "quantity", "unit": "arrêts",
               "additive_axes": EVERY_AXIS},
    "beneficiaires": {"label": "Personnes indemnisées", "kind": "quantity", "unit": "personnes",
                      "additive_axes": ("age",)},
    "jours": {"label": "Journées indemnisées", "kind": "quantity", "unit": "journées",
              "additive_axes": EVERY_AXIS},
    "montant": {"label": "Montant versé", "kind": "money", "unit": "€",
                "additive_axes": EVERY_AXIS},
    "montant_jour": {"label": "Montant moyen par journée", "kind": "money", "unit": "€ par journée",
                     "additive_axes": ()},
    "duree_moyenne": {"label": "Durée moyenne des arrêts terminés", "kind": "days", "unit": "jours",
                      "additive_axes": ()},
}

# Les tranches au-delà d'un an : le repère que suit la réforme de 2026.
OVER_ONE_YEAR = ("366-731", "732 et +")

SOURCE = "Assurance maladie, données ouvertes · Indemnités journalières"
SCOPE = "France entière, régime général hors travailleurs indépendants"

COMMON_LIMITS = [
    "Régime général hors travailleurs indépendants : ni exploitants et salariés agricoles, ni fonctionnaires. Ces montants ne se comparent pas directement à ceux de DAMIR, qui couvre tous les régimes.",
    "Durée, âge, région, département et secteur sont publiés séparément : aucun croisement entre eux n’est disponible.",
    "Seules les journées payées comptent : ni les arrêts sans indemnité, ni les jours de carence.",
    "La source ne distingue pas les affections de longue durée, exonérantes ou non.",
]
RISK_LIMITS = {
    "maladie": [
        "La maladie contient déjà le temps partiel thérapeutique et les cures thermales : les deux ne s’additionnent pas. Les arrêts dérogatoires Covid de 2020 à 2023 sont exclus.",
        "Les arrêts sont reconstitués jusqu’au mois de janvier de l’année N−3 : les durées les plus longues sont bornées par cette fenêtre.",
        "2024 : moins de 0,1 % des montants manque pour les caisses de Loire-Atlantique et de Vendée.",
    ],
    "atmp": [
        "Accidents du travail, accidents de trajet et maladies professionnelles, y compris les reprises à temps partiel et l’indemnité temporaire d’inaptitude.",
        "Les arrêts sont reconstitués jusqu’au mois de janvier de l’année N−3, alors qu’ils n’ont pas de limite de durée : les plus longs sont sous-estimés.",
        "2024 : moins de 1 % des montants manque pour les caisses de Loire-Atlantique et de Vendée.",
        "Deux étiquettes d’année, 2016 et 2017, étaient interverties à la source (montants par département, personnes par âge) ; elles ont été remises dans l’ordre et contrôlées.",
    ],
    "maternite": [
        "Maternité et adoption, hors congé de paternité. Pour une grossesse pathologique, les quatorze premiers jours sont ici, les suivants en maladie.",
        "Le nombre d’arrêts de 8 à 14 jours change de niveau entre 2013 et 2014 ; la source n’en donne pas la raison.",
    ],
    "tpt": [
        "Ces arrêts sont déjà comptés dans la maladie : les deux risques ne s’additionnent pas.",
        "Les arrêts sont reconstitués jusqu’au mois de janvier de l’année N−3.",
    ],
}
NAF_LIMIT = "Le secteur est celui de l’employeur, déduit de son Siret. Il manque sur une part des arrêts, très élevée en 2014, première année où le numéro d’employeur est devenu obligatoire."
SEX_LIMIT = "Jusqu’en 2016, le sexe manque sur au plus 0,3 % des arrêts : femmes et hommes ne redonnent pas tout à fait l’ensemble."


class ArretsOverviewRequest(BaseModel):
    risk: str = "maladie"
    population: str = "ensemble"


def _require_source(repo: ArretsRepository) -> None:
    if not repo.has_arrets:
        raise ValueError("La base Arrêts de travail n’est pas disponible.")


def _float(value: Any) -> float | None:
    return float(value) if value is not None else None


@lru_cache(maxsize=2)
def arrets_metadata(repo: ArretsRepository) -> dict[str, Any]:
    _require_source(repo)
    years = [int(row["annee"]) for row in repo.query("SELECT DISTINCT annee FROM arrets ORDER BY 1")]
    published = repo.query("SELECT DISTINCT risque, population, axe FROM arrets")
    risks = []
    for key, label in RISKS.items():
        rows = [row for row in published if row["risque"] == key]
        if not rows:
            continue
        risks.append({
            "key": key, "label": label,
            "populations": [p for p in POPULATIONS if any(row["population"] == p for row in rows)],
            "limitations": RISK_LIMITS[key],
        })
    return {
        "available": True,
        "years": years,
        "default_year": max(years),
        "risks": risks,
        "populations": [{"code": code, "label": label} for code, label in POPULATIONS.items()],
        "axes": [{"key": key, "label": label} for key, label in AXES.items()],
        "measures": [{"key": key, **{k: v for k, v in spec.items() if k != "additive_axes"},
                      "additive_axes": list(spec["additive_axes"])}
                     for key, spec in MEASURES.items()],
        "over_one_year": list(OVER_ONE_YEAR),
        "source": SOURCE,
        "scope": SCOPE,
        "limitations": COMMON_LIMITS,
        "naf_limitation": NAF_LIMIT,
        "sex_limitation": SEX_LIMIT,
    }


def _series(rows: list[dict[str, Any]], years: list[int]) -> dict[str, list[float | None]]:
    """Une liste par mesure, alignée sur `years`. Une année non publiée est nulle."""
    by_year = {int(row["annee"]): row for row in rows}
    return {measure: [_float(by_year[year][measure]) if year in by_year else None for year in years]
            for measure in MEASURES}


def arrets_overview(repo: ArretsRepository, payload: ArretsOverviewRequest) -> dict[str, Any]:
    _require_source(repo)
    metadata = arrets_metadata(repo)
    risk = next((item for item in metadata["risks"] if item["key"] == payload.risk), None)
    if risk is None:
        raise ValueError("Le risque sélectionné est inconnu.")
    if payload.population not in risk["populations"]:
        raise ValueError("Cette population n’est pas publiée pour ce risque.")
    years = metadata["years"]
    columns = ", ".join(MEASURES)
    rows = repo.query(
        f"""SELECT population, axe, code, libelle, ordre, annee, est_total, {columns}
            FROM arrets WHERE risque = ? ORDER BY axe, ordre, annee""",
        [payload.risk],
    )
    axes: dict[str, Any] = {}
    for axis in AXES:
        mine = [row for row in rows if row["axe"] == axis and row["population"] == payload.population]
        if not mine:
            continue
        items: dict[str, list[dict[str, Any]]] = {}
        for row in mine:
            if not row["est_total"]:
                items.setdefault(str(row["code"]), []).append(row)
        axes[axis] = {
            "items": [{"code": code, "label": str(group[0]["libelle"]), "values": _series(group, years)}
                      for code, group in items.items()],
            "total": _series([row for row in mine if row["est_total"]], years),
            "years": sorted({int(row["annee"]) for row in mine}),
        }
    # Le total par sexe vient de la série par âge, qui remonte le plus loin.
    sexes = [
        {"code": code, "label": POPULATIONS[code],
         "values": _series([row for row in rows if row["axe"] == "age" and row["est_total"]
                            and row["population"] == code], years)}
        for code in ("femmes", "hommes") if code in risk["populations"]
    ]
    return {
        "context": {"risk": risk["key"], "risk_label": risk["label"],
                    "population": payload.population,
                    "population_label": POPULATIONS[payload.population]},
        "years": years,
        "axes": axes,
        "sexes": sexes,
    }
