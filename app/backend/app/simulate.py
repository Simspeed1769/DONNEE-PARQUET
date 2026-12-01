"""Simuler une réforme du taux de remboursement.

La question est celle du décret n° 2026-809 sur le dentaire, généralisée :
*si l'Assurance Maladie remboursait tel périmètre de soins à N % au lieu de
M %, combien passerait aux complémentaires, et qui serait concerné ?*

Le calcul tient en une ligne : **base de remboursement au taux actuel × écart
de taux**. La base est celle de la prestation de référence (`bse_ref`, lignes
de type 0 et 1) dans `cube_tarif`, le seul cube qui porte le taux. Le serveur
renvoie des **bases**, jamais le transfert : il est linéaire dans l'écart de
taux, et l'écran le recalcule à chaque mouvement du curseur sans rien
redemander.

Ce que le calcul ne fait pas, et qui est dit à l'écran : il fige les
comportements (même volume de soins), lit des euros de l'année choisie, ne
touche ni aux dépassements ni aux contrats non responsables.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

from pydantic import BaseModel, Field

from .analysis import AGES, SEXES
from .modalites import FUNDS


class SimulationRepository(Protocol):
    detail_paths: dict[str, Any]
    has_population: bool

    def query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]: ...


#: Actes de chirurgien-dentiste rangés hors du grand poste Dentaire
#: (consultations, radios, chirurgie : codes nés fin 2023).
DENTIST_CODES = (1325, 1353, 1354, 1454, 1455, 1456, 1457, 1460, 1467)

_DENTAL_FAMILY = f"""CASE
    WHEN c.prs_nat = 1353 THEN 'Radiographies'
    WHEN c.prs_nat IN (1325, 1354) THEN 'Chirurgie (extractions…)'
    WHEN c.prs_nat IN ({', '.join(map(str, DENTIST_CODES))}) THEN 'Consultations'
    WHEN c.prs_nat = 1453 THEN 'Prophylaxie (détartrage…)'
    WHEN c.prs_nat = 1470 THEN 'Endodontie (dévitalisation)'
    WHEN t.sous_poste = 'Dentaire Inlay Onlay' THEN 'Inlays, onlays'
    WHEN t.poste = 'Dentaire Protheses' THEN 'Prothèses'
    WHEN t.poste = 'Dentaire Orthodontie' THEN 'Orthodontie'
    WHEN t.poste = 'Dentaire Implantologie' THEN 'Implantologie'
    WHEN t.poste = 'Dentaire Parodontologie' THEN 'Parodontologie'
    ELSE 'Soins conservateurs (caries…)' END"""


@dataclass(frozen=True)
class Preset:
    label: str
    detail: str
    where: str
    rate: int
    proposed: int
    family: str
    reference: dict[str, Any] | None
    caveats: tuple[str, ...]
    #: Le panier 100 % santé se repère au libellé (« RAC 0 ») : propre au dentaire.
    has_zero_charge: bool = False


PRESETS: dict[str, Preset] = {
    "dentaire": Preset(
        "Soins dentaires",
        "Décret n° 2026-809 : le ticket modérateur dentaire passe de 35-45 % à 50-60 % au 1er janvier 2027.",
        f"(t.grand_poste = 'Dentaire' OR c.prs_nat IN ({', '.join(map(str, DENTIST_CODES))}))",
        60, 50, _DENTAL_FAMILY,
        {"value": 510e6, "label": "510 M€ selon la Mutualité française",
         "source": "Question écrite n° 18417, 29/09/2026, sans hypothèse publiée."},
        ("Le taux exact reste à fixer par l’Uncam : 50 % est le taux pressenti, non publié au 01/12/2026.",
         "Comprend les consultations, radios et chirurgies de chirurgien-dentiste rangées hors du grand poste Dentaire."),
        True,
    ),
}
CUSTOM = "custom"

CAVEATS = (
    "Comportements inchangés : mêmes soins, mêmes volumes. Une baisse de remboursement peut faire renoncer à des soins.",
    "Euros de l’année choisie, sans projection jusqu’à l’entrée en vigueur de la réforme.",
    "Seul le ticket modérateur se déplace : les dépassements, déjà à la charge des complémentaires ou des patients, ne changent pas.",
    "« Aux complémentaires » suppose un contrat responsable qui couvre le ticket modérateur ; sans complémentaire, c’est le patient qui paie.",
    "La base est celle de la prestation de référence ; les parts C2S et régime local sont des lignes à part.",
)
CONTRACTS_NOTE = ("Sans les bénéficiaires de la C2S, dont la part est prise en charge par la C2S, ni le régime local "
                  "d’Alsace-Moselle, qui complète lui-même le remboursement.")
#: Modulations du ticket modérateur propres au régime local.
LOCAL_REGIME = (2, 3, 4)
#: En deçà, un taux n'est pas proposé comme « taux actuel ».
RATE_SHARE = 0.01


class SimulationRequest(BaseModel):
    perimeter: str = "dentaire"
    grand_post: str | None = None
    post: str | None = None
    sub_post: str | None = None
    #: Absent : le taux du préréglage, ou le plus lourd hors 100 %.
    current_rate: int | None = Field(default=None, ge=0, le=100)
    year: int | None = Field(default=None, ge=2000, le=2100)
    #: Seulement ce qui revient aux contrats : sans C2S ni régime local.
    contracts_only: bool = False
    #: Sans le panier 100 % santé (dentaire seulement).
    exclude_zero_charge: bool = False


def _scope(payload: SimulationRequest) -> tuple[str, list[Any], str, str, Preset | None]:
    """La clause du périmètre, ses paramètres, son libellé et l'expression du type de soin."""
    if payload.perimeter in PRESETS:
        preset = PRESETS[payload.perimeter]
        return preset.where, [], preset.label, preset.family, preset
    if payload.perimeter != CUSTOM:
        raise ValueError("Le périmètre demandé est inconnu.")
    if not payload.grand_post:
        raise ValueError("Choisissez au moins un grand poste.")
    clauses, params = ["t.grand_poste = ?"], [payload.grand_post]
    family = "t.poste"
    label = payload.grand_post
    if payload.post:
        clauses.append("t.poste = ?")
        params.append(payload.post)
        family, label = "t.sous_poste", payload.post
    if payload.sub_post:
        clauses.append("t.sous_poste = ?")
        params.append(payload.sub_post)
        family, label = "COALESCE(t.libelle, CAST(c.prs_nat AS VARCHAR))", payload.sub_post
    return " AND ".join(clauses), params, label, family, None


def _population(repo: SimulationRepository, year: int) -> dict[str, dict[int, float]]:
    """Habitants par âge, sexe et région, sur les codes du cube."""
    if not repo.has_population:
        return {"age": {}, "sexe": {}, "region": {}}
    known = [int(row["annee"]) for row in repo.query("SELECT DISTINCT annee FROM population")]
    if not known:
        return {"age": {}, "sexe": {}, "region": {}}
    # L'année la plus proche : la population bouge peu d'une année à l'autre.
    year = min(known, key=lambda candidate: abs(candidate - year))
    result: dict[str, dict[int, float]] = {"age": {}, "sexe": {}, "region": {}}
    for row in repo.query("SELECT age_decennal AS code, SUM(population) AS n FROM population WHERE annee = ? GROUP BY 1", [year]):
        result["age"][int(row["code"])] = float(row["n"])
    for row in repo.query("SELECT sexe AS code, SUM(population) AS n FROM population WHERE annee = ? GROUP BY 1", [year]):
        result["sexe"][1 if row["code"] == "Hommes" else 2] = float(row["n"])
    for row in repo.query("SELECT region AS code, SUM(population) AS n FROM population WHERE annee = ? GROUP BY 1", [year]):
        code = str(row["code"])
        # Le cube range les DOM sous 5 et la Corse avec la Provence.
        target = 5 if code in ("01", "02", "03", "04", "06") else 93 if code == "94" else int(code)
        result["region"][target] = result["region"].get(target, 0.0) + float(row["n"])
    return result


def simulate(repo: SimulationRepository, payload: SimulationRequest) -> dict[str, Any]:
    if "tarif" not in repo.detail_paths:
        raise ValueError("Le cube des taux (cube_tarif) n’est pas sur ce poste : la simulation en a besoin.")
    where, params, label, family, preset = _scope(payload)
    years = [int(row["y"]) for row in repo.query("SELECT DISTINCT soi_ann AS y FROM detail_tarif ORDER BY 1")]
    year = payload.year if payload.year in years else years[-1]
    source = "FROM detail_tarif c LEFT JOIN transco t USING (prs_nat)"
    common = f"c.rem_typ IN (0, 1) AND c.soi_ann = ? AND {where}"
    common_params: list[Any] = [year, *params]

    rates = [
        {"rate": int(round(row["rate"])), "base": float(row["base"] or 0.0)}
        for row in repo.query(
            f"SELECT c.rem_tau AS rate, SUM(c.bse_ref) AS base {source} WHERE {common} AND c.rem_tau IS NOT NULL "
            f"GROUP BY 1 ORDER BY 2 DESC", common_params)
        if row["base"] and float(row["rate"]).is_integer()
    ]
    whole = sum(item["base"] for item in rates)
    rates = [item for item in rates if whole and item["base"] / whole >= RATE_SHARE]
    if not rates:
        raise ValueError("Aucune base de remboursement sur ce périmètre et cette année.")
    offered = [item["rate"] for item in rates]
    asked = payload.current_rate if payload.current_rate is not None else preset.rate if preset else None
    if asked not in offered:
        asked = next((item["rate"] for item in rates if item["rate"] < 100), rates[0]["rate"])

    exclusions = []
    if payload.contracts_only:
        exclusions.append(f"c.c2s IS DISTINCT FROM 1 AND (c.mtm IS NULL OR c.mtm NOT IN ({', '.join(map(str, LOCAL_REGIME))}))")
    if payload.exclude_zero_charge and preset and preset.has_zero_charge:
        exclusions.append("COALESCE(t.libelle, '') NOT LIKE '%RAC 0%'")
    kept = " AND ".join(["c.rem_tau = ?", *exclusions])
    scope_sql = f"{common} AND {kept}"
    scope_params = [*common_params, asked]

    totals = repo.query(
        f"""SELECT SUM(c.bse_ref) AS base, SUM(c.rem_ref) AS rem,
                   SUM(c.bse_ref) FILTER (WHERE c.c2s = 1) AS c2s,
                   SUM(c.bse_ref) FILTER (WHERE c.mtm IN ({', '.join(map(str, LOCAL_REGIME))})) AS local_regime,
                   SUM(c.bse_ref) FILTER (WHERE COALESCE(t.libelle, '') LIKE '%RAC 0%') AS zero_charge
            {source} WHERE {common} AND c.rem_tau = ?""", scope_params)[0]
    base = float(totals["base"] or 0.0)
    kept = repo.query(f"SELECT SUM(c.bse_ref) AS base, SUM(c.depas) AS overrun {source} WHERE {scope_sql}", scope_params)[0]
    kept_base = float(kept["base"] or 0.0)
    # Le dépassement des mêmes lignes : prix facturé = base + dépassement. La
    # réforme ne le touche pas, mais sans lui « 100 € de soins » cache ce que
    # le patient et sa complémentaire paient déjà au-delà du tarif.
    kept_overrun = float(kept["overrun"] or 0.0)

    population = _population(repo, year)

    def breakdown(expression: str, labels: dict[int, str] | None, people: dict[int, float] | None,
                  order_by_code: bool) -> list[dict[str, Any]]:
        rows = repo.query(
            f"SELECT {expression} AS code, SUM(c.bse_ref) AS base {source} WHERE {scope_sql} GROUP BY 1", scope_params)
        items = []
        for row in rows:
            value = float(row["base"] or 0.0)
            if not value:
                continue
            code = row["code"]
            unknown = labels is not None and (code is None or int(code) not in labels)
            name = "Non renseigné" if unknown or code is None else labels[int(code)] if labels is not None else str(code)
            items.append({"code": str(code), "label": name, "base": value, "unknown": bool(unknown),
                          "population": None if people is None or unknown else people.get(int(code))})
        key = (lambda item: (item["unknown"], int(item["code"]) if item["code"].lstrip("-").isdigit() else 0)) \
            if order_by_code else (lambda item: (item["unknown"], -item["base"]))
        return sorted(items, key=key)

    regions = {code: name for code, name in FUNDS.items() if code != 99}
    breakdowns = {
        "age": breakdown("c.age", {k: v for k, v in AGES.items() if k != 99}, population["age"], True),
        "sexe": breakdown("c.sexe", {1: SEXES[1], 2: SEXES[2]}, population["sexe"], True),
        "region": breakdown("c.region", regions, population["region"], False),
        "family": breakdown(family, None, None, False),
    }

    return {
        "perimeter": payload.perimeter if preset else CUSTOM,
        "label": label,
        "presets": [{"key": key, "label": item.label, "detail": item.detail, "rate": item.rate,
                     "proposed": item.proposed, "has_zero_charge": item.has_zero_charge}
                    for key, item in PRESETS.items()],
        "years": years, "year": year,
        "rates": rates, "current_rate": asked,
        "proposed_rate": preset.proposed if preset else max(0, asked - 10),
        "base": base, "kept_base": kept_base, "kept_overrun": kept_overrun,
        "reimbursed": float(totals["rem"] or 0.0),
        "excluded": {"c2s": float(totals["c2s"] or 0.0), "local_regime": float(totals["local_regime"] or 0.0),
                     "zero_charge": float(totals["zero_charge"] or 0.0) if preset and preset.has_zero_charge else None},
        "reference": preset.reference if preset else None,
        "breakdowns": breakdowns,
        "caveats": [*(preset.caveats if preset else ()), *CAVEATS,
                    *([CONTRACTS_NOTE] if payload.contracts_only else [])],
        "population_note": "Par habitant, et non par assuré : ces écarts décrivent des classes d’âge et des territoires, "
                           "jamais des individus.",
    }
