"""Les variables détaillées de DAMIR : une base, une variable, une mesure.

Le cube principal porte douze dimensions. Les cubes fabriqués le 25/11/2026 en
ajoutent une trentaine, rangées par question parce qu'un seul cube qui les
porterait toutes serait presque aussi gros que DAMIR :

- **tarif** : à quel taux, par quel type de remboursement ;
- **praticiens** : qui exécute, qui prescrit, dans quel parcours ;
- **etablissements** : quelle catégorie, quelle discipline, quelle tarification ;
- **arrets** : les indemnités journalières.

Les variables d'une base se croisent entre elles ; deux bases ne se croisent pas.

**Le contrat est celui d'`explore.py`** : le serveur renvoie des composantes
brutes et des formules, jamais un indicateur calculé. Les mesures, leurs
définitions et leurs refus viennent des mêmes tables.

**Une base absente n'est pas une erreur** : elle n'est pas offerte.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal, Protocol

from pydantic import BaseModel, Field

from . import modalites as m
from .analysis import (
    AGES,
    ENVELOPES,
    FACILITIES,
    INSURANCES,
    METRICS,
    BASE_METRICS,
    POSTES_SANS_BASE,
    lacks_base,
    SECTORS,
    SEXES,
    UNIT_DEPENDENT_KEYS,
    FilterPayload,
    cube_where,
    unit_caveat,
    unit_scope,
)
from .explore import _COMPONENT_SQL, COMPONENTS, FORMULAS, OTHER_KEY, _service_labels


class DetailRepository(Protocol):
    detail_paths: dict[str, Any]

    def query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]: ...


#: Le code que prend une valeur nulle : une modalité à part entière, jamais
#: confondue avec zéro.
NULL_CODE = -1
#: Modalités renvoyées avant repli dans « Autres ».
MAX_ITEMS = 60
#: Et, quand deux variables se croisent, par axe.
MAX_ROWS, MAX_COLUMNS = 20, 12
EXPORT_LIMIT = 250_000


@dataclass(frozen=True)
class Variable:
    label: str
    column: str
    names: dict[int, str]
    group: str
    unknown: tuple[int, ...] = ()
    #: Vrai si l'ordre des codes a un sens (âge, taux, mois) : on ne classe pas.
    ordered: bool = False
    note: str | None = None
    #: Colonne du descriptif Open DAMIR, pour remonter à la source.
    source: str = ""

    @property
    def expression(self) -> str:
        if self.column == "rem_tau":
            rates = ", ".join(str(rate) for rate in m.RATES)
            return (f"CASE WHEN c.rem_tau IS NULL THEN {NULL_CODE} WHEN c.rem_tau IN ({rates}) "
                    f"THEN CAST(c.rem_tau AS INTEGER) ELSE {m.OTHER_RATE} END")
        return f"COALESCE(c.{self.column}, {NULL_CODE})"


BENEFICIARY, CARE, PERFORMER, PRESCRIBER, PLACE = (
    "Bénéficiaire", "Prise en charge", "Exécutant", "Prescripteur", "Établissement")
MONTHS = {index + 1: name for index, name in enumerate((
    "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
    "septembre", "octobre", "novembre", "décembre"))}

_RECENT = ("Vide sur presque toute l’année 2023 et les deux tiers de 2024 (montant) : "
           "ne pas lire d’évolution à travers ces deux années.")
_STATUS = "Renseigné pour le seul régime général et les sections infogérées."
_C2S = "Définition modifiée en avril 2021, quand la C2S remplace la CMU-C et l’ACS."

VARIABLES: dict[str, Variable] = {
    "age": Variable("Âge", "age", AGES, BENEFICIARY, (99,), True, source="AGE_BEN_SNDS"),
    "sexe": Variable("Sexe", "sexe", SEXES, BENEFICIARY, (0, 9), source="BEN_SEX_COD"),
    "region": Variable("Région du bénéficiaire", "region", m.FUNDS, BENEFICIARY, (99,), source="BEN_RES_REG"),
    "qlt": Variable("Qualité du bénéficiaire", "qlt", m.BENEFICIARIES, BENEFICIARY, (9,), source="BEN_QLT_COD"),
    "c2s": Variable("Complémentaire santé solidaire", "c2s", m.C2S, BENEFICIARY, (9,), note=_C2S, source="BEN_CMU_TOP"),
    "exo": Variable("Motif d’exonération", "exo", m.MOTIVES, CARE, (99,), source="EXO_MTF"),
    "mtm": Variable("Modulation du ticket modérateur", "mtm", m.MODULATIONS, CARE, (9,), source="MTM_NAT"),
    "rem_tau": Variable("Taux de remboursement", "rem_tau", m.RATE_LABELS, CARE, (), True, source="PRS_REM_TAU",
                        note="Les taux non ronds, issus de combinaisons, sont réunis dans « Autre taux »."),
    "rem_typ": Variable("Type de remboursement", "rem_typ", m.REIMBURSEMENTS, CARE, (99,), source="PRS_REM_TYP",
                        note="Les parts légales sont la prestation de référence et le complément d’acte ; "
                             "la dépense et les quantités ne sont portées que par elles."),
    "asu_nat": Variable("Nature d’assurance", "asu_nat", INSURANCES, CARE, (99,), source="ASU_NAT"),
    "env": Variable("Enveloppe", "env", ENVELOPES, CARE, (9,), source="CPT_ENV_TYP"),
    "cpl": Variable("Complément d’acte", "cpl", m.COMPLEMENTS, CARE, (9,), source="CPL_COD"),
    "top_ps5": Variable("Périmètre hors C2S", "top_ps5", m.PS5, CARE, (9,), note=_RECENT, source="TOP_PS5_TRG"),
    "dest": Variable("Destinataire du règlement", "dest", m.RECIPIENTS, CARE, (0, 99), source="DRG_AFF_NAT"),
    "org_reg": Variable("Caisse qui paie", "org_reg", m.FUNDS, CARE, (99,), source="ORG_CLE_REG"),
    "soi_moi": Variable("Mois de soins", "soi_moi", MONTHS, CARE, (), True, source="SOI_MOI"),
    "parcours": Variable("Parcours de soins", "parcours", m.PATHWAY, CARE, (99,), source="PRS_PDS_QCP"),
    "sec": Variable("Secteur", "sec", SECTORS, PERFORMER, (9,), source="PRS_PPU_SEC",
                    note="« Privé » contient toute la médecine de ville."),
    "pse_cat": Variable("Catégorie de l’exécutant", "pse_cat", m.EXECUTANTS, PERFORMER, (99,), source="PSE_ACT_CAT"),
    "pse_spe": Variable("Spécialité de l’exécutant", "pse_spe", m.SPECIALTIES, PERFORMER, (0, 99), source="PSE_SPE_SNDS",
                        note="Renseignée pour les médecins ; les autres professions se lisent dans la nature d’activité."),
    "pse_act": Variable("Nature d’activité de l’exécutant", "pse_act", m.ACTIVITIES, PERFORMER, (0, 99), source="PSE_ACT_SNDS",
                        note="Renseignée pour les professions non médicales, pharmacies et dentistes compris."),
    "pse_stj": Variable("Statut juridique de l’exécutant", "pse_stj", m.LEGAL_STATUS, PERFORMER, (9,), note=_STATUS, source="PSE_STJ_SNDS"),
    "exe_reg": Variable("Région de l’exécutant", "exe_reg", m.FUNDS, PERFORMER, (99,), source="EXE_INS_REG"),
    "psp_cat": Variable("Catégorie du prescripteur", "psp_cat", m.PRESCRIBERS, PRESCRIBER, (99,), source="PSP_ACT_CAT"),
    "psp_spe": Variable("Spécialité du prescripteur", "psp_spe", m.SPECIALTIES, PRESCRIBER, (0, 99), source="PSP_SPE_SNDS"),
    "psp_act": Variable("Nature d’activité du prescripteur", "psp_act", m.ACTIVITIES, PRESCRIBER, (0, 99), source="PSP_ACT_SNDS"),
    "psp_stj": Variable("Statut juridique du prescripteur", "psp_stj", m.LEGAL_STATUS, PRESCRIBER, (9,),
                        note=f"{_STATUS} {_RECENT}", source="PSP_STJ_SNDS"),
    "pre_reg": Variable("Région du prescripteur", "pre_reg", m.FUNDS, PRESCRIBER, (99,), source="PRE_INS_REG"),
    "etp_cat": Variable("Catégorie de l’établissement prescripteur", "etp_cat", m.FACILITY_CATEGORIES, PRESCRIBER, (9999,), source="ETP_CAT_SNDS"),
    "etp_reg": Variable("Région de l’établissement prescripteur", "etp_reg", m.FUNDS, PRESCRIBER, (99,), source="ETP_REG_COD"),
    "ete_typ": Variable("Type d’établissement", "ete_typ", FACILITIES, PLACE, (99,), source="ETE_TYP_SNDS"),
    "ete_cat": Variable("Catégorie d’établissement", "ete_cat", m.FACILITY_CATEGORIES, PLACE, (9999,), source="ETE_CAT_SNDS"),
    "ete_reg": Variable("Région de l’établissement", "ete_reg", m.FUNDS, PLACE, (99,), source="ETE_REG_COD"),
    "ddp": Variable("Discipline de prestation", "ddp", m.DISCIPLINES, PLACE, (), source="DDP_SPE_COD"),
    "mdt": Variable("Mode de traitement", "mdt", m.TREATMENTS, PLACE, (), source="MDT_TYP_COD"),
    "mft": Variable("Mode de fixation des tarifs", "mft", m.PRICING, PLACE, (99,), source="MFT_COD"),
    "taa": Variable("Tarification à l’activité", "taa", m.T2A, PLACE, (8, 9), source="ETE_IND_TAA"),
    "fjh": Variable("Prise en charge du forfait journalier", "fjh", m.DAILY_FEE, PLACE, (9,), source="PRS_FJH_TYP"),
}

_HIERARCHY = {
    "year": ("Année de soins", "c.soi_ann"),
    "grand_post": ("Grand poste", "COALESCE(t.grand_poste, 'Autres')"),
    "post": ("Poste", "COALESCE(t.poste, 'Non classé')"),
    "sub_post": ("Sous-poste", "COALESCE(t.sous_poste, 'Non classé')"),
}
SERVICE = "service"


@dataclass(frozen=True)
class Base:
    label: str
    hint: str
    variables: tuple[str, ...]
    default: str
    limits: tuple[str, ...]


_OUT_OF_SICK_PAY = "Hors indemnités journalières et pensions d’invalidité, qui ont leur propre base."
BASES: dict[str, Base] = {
    "tarif": Base(
        "Taux et remboursement", "À quel taux, par quelle part",
        ("rem_tau", "rem_typ", "exo", "c2s", "mtm", "pse_spe", "cpl", "top_ps5", "asu_nat", "env", "age", "sexe", "region"),
        "rem_tau", (_OUT_OF_SICK_PAY,)),
    "praticiens": Base(
        "Praticiens et prescripteurs", "Qui soigne, qui prescrit",
        ("pse_cat", "pse_spe", "pse_act", "pse_stj", "exe_reg", "psp_cat", "psp_spe", "psp_act", "psp_stj",
         "pre_reg", "etp_cat", "etp_reg", "parcours", "sec"),
        "pse_cat", (_OUT_OF_SICK_PAY, "Cette base ne porte ni âge, ni sexe, ni région du bénéficiaire.")),
    "etablissements": Base(
        "Établissements", "Catégorie, discipline, tarification",
        ("ete_cat", "ddp", "mdt", "mft", "taa", "ete_typ", "ete_reg", "fjh", "sec", "exo", "asu_nat", "age", "sexe"),
        "ete_cat", ("Seules les lignes dont le type d’établissement est connu. Open DAMIR ne couvre pas l’intégralité "
                    "de l’hospitalisation publique : un total d’hôpital public est partiel.",)),
    "arrets": Base(
        "Indemnités journalières", "Motif, prescripteur, caisse, mois",
        ("exo", "psp_spe", "psp_cat", "dest", "org_reg", "asu_nat", "age", "sexe", "c2s", "qlt", "soi_moi"),
        "exo", ("Contient aussi les pensions d’invalidité : choisir le grand poste « Indemnités Journalières » pour les écarter.",
                "L’ALD non exonérante (motif 47) n’est presque jamais renseignée (0,10 M€ en 2024) : ce motif ne mesure pas les ALD non exonérantes.")),
}

COMMON_LIMITS = (
    "Les dernières années de soins ne sont pas entièrement remboursées : leur baisse est d’abord un retard de règlement.",
    "Les unités sont des cellules agrégées, jamais des individus.",
)

# Le dénombrement n'existe que dans les cubes détaillés.
ACTS = {
    "key": "acts", "label": "Dénombrement", "kind": "quantity", "family": "Activité",
    "definition": "Nombre de prestations dénombrées (FLT_ACT_NBR) : un acte vaut un, quel que soit son coefficient ou sa quantité.",
    "formula": "Somme des dénombrements", "caveat": None, "additive": True,
    "unit_key": "service_unit", "unit_label": "actes",
    "formula_spec": {"numerator": {"nbr": 1}, "denominator": None, "factor": 1},
}
_COMPONENTS = (*COMPONENTS, "nbr")
_SELECTS = (*_COMPONENT_SQL, "SUM(c.nbr)::DOUBLE AS nbr")


class DetailScope(BaseModel):
    base: str = "tarif"
    start_year: int = Field(default=2015, ge=2000, le=2100)
    end_year: int = Field(default=2024, ge=2000, le=2100)
    grand_post: str | None = None
    post: str | None = None
    sub_post: str | None = None
    service_codes: list[int] = Field(default_factory=list)
    branch: Literal["soins", "prevoyance"] | None = None
    #: variable -> codes retenus.
    filters: dict[str, list[int]] = Field(default_factory=dict)


class DetailRequest(DetailScope):
    variable: str = "rem_tau"
    #: Croiser : la seconde variable. La période se réduit alors à `end_year`.
    split: str | None = None


class DetailExtractionRequest(DetailScope):
    dimensions: list[str] = Field(default_factory=lambda: ["year", "rem_tau"])
    measures: list[str] = Field(default_factory=lambda: ["reimbursed"])
    limit: int = Field(default=500, ge=1, le=1000)


def _base(repo: DetailRepository, key: str) -> Base:
    if key not in BASES:
        raise ValueError("La base demandée est inconnue.")
    if key not in repo.detail_paths:
        raise ValueError("Le cube de cette base n’est pas sur ce poste.")
    return BASES[key]


def _variable(base: Base, key: str) -> Variable:
    if key not in base.variables:
        raise ValueError("Cette variable n’existe pas dans la base choisie.")
    return VARIABLES[key]


def _expression(base: Base, key: str) -> str:
    return "c.prs_nat" if key == SERVICE else _variable(base, key).expression


def _filters(payload: DetailScope) -> FilterPayload:
    return FilterPayload(start_year=payload.start_year, end_year=payload.end_year, grand_post=payload.grand_post,
                         post=payload.post, sub_post=payload.sub_post, service_codes=payload.service_codes,
                         branch=payload.branch)


def _where(base: Base, payload: DetailScope, *, exclude_base_less: bool = False) -> tuple[str, list[Any]]:
    where, params = cube_where(_filters(payload), exclude_base_less=exclude_base_less)
    clauses = [where]
    for key, codes in payload.filters.items():
        variable = _variable(base, key)
        if codes:
            clauses.append(f"{variable.expression} IN ({', '.join('?' for _ in codes)})")
            params.extend(codes)
    return " AND ".join(clauses), params


def _name(variable: Variable, code: int) -> str:
    if code == NULL_CODE:
        return "Non renseigné"
    return variable.names.get(code, f"Code {code}")


def _unknown(variable: Variable, code: int) -> bool:
    return code == NULL_CODE or code in variable.unknown


def detail_metadata(repo: DetailRepository) -> dict[str, Any]:
    """Les bases présentes, leurs variables, et les modalités qu'elles portent.

    Les modalités viennent des données et non du descriptif : offrir un code que
    personne n'emploie mènerait à un graphique vide. Une variable à modalité
    unique n'est pas offerte, elle ne découpe rien.
    """
    bases = []
    for key, base in BASES.items():
        if key not in repo.detail_paths:
            continue
        # 2014 n'est dans les flux que par sa traîne : elle n'est pas un millésime.
        annual = repo.query(f"SELECT soi_ann AS year, SUM(rem) AS rem FROM detail_{key} WHERE soi_ann >= 2015 GROUP BY 1 ORDER BY 1")
        # Comme partout : sous 1 % du maximum, une année n'est qu'une traîne.
        peak = max((row["rem"] or 0.0 for row in annual), default=0.0)
        years = [int(row["year"]) for row in annual if (row["rem"] or 0.0) >= 0.01 * peak]
        posts = repo.query(
            f"""SELECT t.grand_poste AS label, SUM(c.rem) AS rem FROM detail_{key} c
                JOIN transco t USING (prs_nat) WHERE t.grand_poste IS NOT NULL GROUP BY 1 ORDER BY 2 DESC""")
        variables = []
        for name in base.variables:
            variable = VARIABLES[name]
            codes = [int(row["code"]) for row in repo.query(
                f"SELECT {variable.expression} AS code, SUM(c.rem) AS rem FROM detail_{key} c "
                f"WHERE c.soi_ann >= {years[0] if years else 0} GROUP BY 1 ORDER BY 2 DESC NULLS LAST")]
            if len(codes) < 2:
                continue
            if variable.ordered:
                codes.sort()
            variables.append({
                "key": name, "label": variable.label, "group": variable.group, "ordered": variable.ordered,
                "note": variable.note, "source": variable.source,
                "options": [{"code": code, "label": _name(variable, code)} for code in codes],
            })
        bases.append({
            "key": key, "label": base.label, "hint": base.hint, "default": base.default, "years": years,
            "grand_posts": [str(row["label"]) for row in posts],
            "variables": variables, "limitations": [*base.limits, *COMMON_LIMITS],
        })
    return {"available": bool(bases), "bases": bases, "source": "Open DAMIR, Assurance Maladie"}


def _measures(payload: DetailScope, base: Base, *, service: bool = False) -> list[dict[str, Any]]:
    level, refusal = unit_scope(_filters(payload))
    if service:
        refusal = None
    cards = []
    for key, metric in METRICS.items():
        reason = None
        if metric.unit_key in UNIT_DEPENDENT_KEYS:
            reason = refusal
        elif key in BASE_METRICS and lacks_base(payload.grand_post, payload.branch):
            reason = "Ce grand poste n’a pas de base de remboursement."
        cards.append({
            "key": key, "label": metric.label, "kind": metric.kind, "family": metric.family,
            "definition": metric.definition, "formula": metric.formula, "caveat": metric.caveat,
            "additive": metric.additive, "unit_key": metric.unit_key, "unit_label": metric.unit_label,
            "formula_spec": FORMULAS[key], "unavailable_reason": reason,
        })
    cards.append({**ACTS, "unavailable_reason": refusal})
    caveat = None if service else unit_caveat(level)
    for card in cards:
        if card["unit_key"] in UNIT_DEPENDENT_KEYS and caveat:
            card["caveat"] = " ".join(part for part in (card["caveat"], caveat) if part)
    return cards


def _components(row: dict[str, Any]) -> list[float]:
    return [float(row[name] or 0.0) for name in _COMPONENTS]


def _accumulate(target: list[float], source: list[float]) -> None:
    for index, value in enumerate(source):
        target[index] += value


def _pack(values: list[float] | None) -> dict[str, float] | None:
    return None if values is None else dict(zip(_COMPONENTS, values))


def detail_view(repo: DetailRepository, payload: DetailRequest) -> dict[str, Any]:
    """Une variable par année, ou deux variables croisées sur une année."""
    base = _base(repo, payload.base)
    if payload.split == payload.variable:
        raise ValueError("Choisissez deux variables différentes pour les croiser.")
    first = _expression(base, payload.variable)
    if payload.split:
        payload = payload.model_copy(update={"start_year": payload.end_year})
        second = _expression(base, payload.split)
    else:
        second = "c.soi_ann"
    where, params = _where(base, payload)
    rows = repo.query(
        f"""SELECT {first} AS item, {second} AS position, {', '.join(_SELECTS)}
            FROM detail_{payload.base} c LEFT JOIN transco t USING (prs_nat)
            WHERE {where} GROUP BY 1, 2""",
        [*POSTES_SANS_BASE, *POSTES_SANS_BASE, *params])

    weight: dict[int, float] = {}
    column_weight: dict[int, float] = {}
    for row in rows:
        weight[int(row["item"])] = weight.get(int(row["item"]), 0.0) + abs(row["rem"] or 0.0)
        column_weight[int(row["position"])] = column_weight.get(int(row["position"]), 0.0) + abs(row["rem"] or 0.0)

    def kept(weights: dict[int, float], limit: int) -> list[int]:
        return sorted(weights, key=lambda code: -weights[code])[:limit]

    items = kept(weight, MAX_ROWS if payload.split else MAX_ITEMS)
    positions = (kept(column_weight, MAX_COLUMNS) if payload.split
                 else list(range(payload.start_year, payload.end_year + 1)))
    if payload.split and payload.split != SERVICE and VARIABLES[payload.split].ordered:
        positions.sort()
    if payload.variable != SERVICE and VARIABLES[payload.variable].ordered:
        items.sort()

    cells: dict[tuple[Any, Any], list[float]] = {}
    totals: dict[Any, list[float]] = {}
    for row in rows:
        item = int(row["item"]) if int(row["item"]) in items else OTHER_KEY
        position = int(row["position"]) if int(row["position"]) in positions else OTHER_KEY
        values = _components(row)
        _accumulate(cells.setdefault((item, position), [0.0] * len(_COMPONENTS)), values)
        _accumulate(totals.setdefault(position, [0.0] * len(_COMPONENTS)), values)

    def described(key: str, codes: list[int], weights: dict[int, float]) -> list[dict[str, Any]]:
        if key == SERVICE:
            names = _service_labels(repo, codes)
            listed = [{"code": str(code), "label": f"{code} · {names.get(code, 'Prestation non libellée')}",
                       "unknown": False, "is_other": False} for code in codes]
        else:
            variable = VARIABLES[key]
            listed = [{"code": str(code), "label": _name(variable, code), "unknown": _unknown(variable, code),
                       "is_other": False} for code in codes]
        folded = len(weights) - len(codes)
        if folded > 0:
            listed.append({"code": OTHER_KEY, "label": f"Autres ({folded} modalités)", "unknown": False, "is_other": True})
        return listed

    columns: list[dict[str, Any]] = (
        described(payload.split, positions, column_weight) if payload.split
        else [{"code": str(year), "label": str(year), "unknown": False, "is_other": False} for year in positions])

    def native(code: str) -> Any:
        return code if code == OTHER_KEY else int(code)

    return {
        "base": payload.base, "variable": payload.variable, "split": payload.split,
        "label": "Prestation" if payload.variable == SERVICE else VARIABLES[payload.variable].label,
        "split_label": None if not payload.split else "Prestation" if payload.split == SERVICE else VARIABLES[payload.split].label,
        "year": payload.end_year,
        "columns": columns,
        "total": [_pack(totals.get(native(column["code"]))) for column in columns],
        "items": [{**item, "cells": [_pack(cells.get((native(item["code"]), native(column["code"])))) for column in columns]}
                  for item in described(payload.variable, items, weight)],
        "measures": _measures(payload, base, service=payload.variable == SERVICE),
        "notes": [VARIABLES[key].note for key in (payload.variable, payload.split)
                  if key and key != SERVICE and VARIABLES[key].note],
    }


def detail_dimensions(base: Base) -> dict[str, str]:
    return {**{key: label for key, (label, _) in _HIERARCHY.items()}, SERVICE: "Prestation",
            **{key: VARIABLES[key].label for key in base.variables}}


def _validate(repo: DetailRepository, payload: DetailExtractionRequest) -> Base:
    base = _base(repo, payload.base)
    if not payload.dimensions or not payload.measures:
        raise ValueError("Choisissez au moins une dimension et une mesure.")
    known = detail_dimensions(base)
    if any(key not in known for key in payload.dimensions):
        raise ValueError("Une dimension n’existe pas dans la base choisie.")
    if any(key != "acts" and key not in METRICS for key in payload.measures):
        raise ValueError("Une mesure est inconnue.")
    refused = {card["key"]: card["unavailable_reason"]
               for card in _measures(payload, base, service=SERVICE in payload.dimensions)}
    for key in payload.measures:
        if refused[key]:
            raise ValueError(refused[key])
    return base


def _extraction(repo: DetailRepository, payload: DetailExtractionRequest, limit: int) -> list[dict[str, Any]]:
    base = _validate(repo, payload)
    where, params = _where(base, payload, exclude_base_less=bool(BASE_METRICS & set(payload.measures)))
    selects, groups = [], []
    for key in payload.dimensions:
        if key == SERVICE:
            selects.append("CAST(c.prs_nat AS VARCHAR) || ' · ' || COALESCE(ANY_VALUE(t.libelle), 'Prestation non libellée') AS service")
            groups.append("c.prs_nat")
        else:
            expression = _HIERARCHY[key][1] if key in _HIERARCHY else VARIABLES[key].expression
            selects.append(f"{expression} AS {key}")
            groups.append(expression)
    selects += [f"({'SUM(c.nbr)' if key == 'acts' else METRICS[key].expression})::DOUBLE AS {key}" for key in payload.measures]
    rows = repo.query(
        f"""WITH aggregated AS (
                SELECT {', '.join(selects)} FROM detail_{payload.base} c LEFT JOIN transco t USING (prs_nat)
                WHERE {where} GROUP BY {', '.join(groups)})
            SELECT *, COUNT(*) OVER () AS __total FROM aggregated
            ORDER BY {', '.join(payload.dimensions)} LIMIT {int(limit)}""", params)
    for row in rows:
        for key in payload.dimensions:
            if key in VARIABLES and row[key] is not None:
                row[key] = _name(VARIABLES[key], int(row[key]))
    return rows


def detail_extraction_columns(payload: DetailExtractionRequest) -> list[dict[str, str]]:
    labels = detail_dimensions(BASES[payload.base])
    return [*({"key": key, "label": labels[key], "kind": "dimension"} for key in payload.dimensions),
            *({"key": key, "label": ACTS["label"] if key == "acts" else METRICS[key].label,
               "kind": ACTS["kind"] if key == "acts" else METRICS[key].kind} for key in payload.measures)]


def detail_extraction_preview(repo: DetailRepository, payload: DetailExtractionRequest) -> dict[str, Any]:
    rows = _extraction(repo, payload, payload.limit)
    total = int(rows[0]["__total"]) if rows else 0
    for row in rows:
        row.pop("__total")
    return {"columns": detail_extraction_columns(payload), "rows": rows,
            "total_rows": total, "limited": total > payload.limit}


def detail_extraction_rows(repo: DetailRepository, payload: DetailExtractionRequest) -> list[dict[str, Any]]:
    rows = _extraction(repo, payload, EXPORT_LIMIT + 1)
    if len(rows) > EXPORT_LIMIT:
        raise ValueError("L’extraction dépasse la limite de 250 000 lignes. Réduisez le périmètre ou le nombre de dimensions.")
    for row in rows:
        row.pop("__total")
    return rows


def detail_limits(payload: DetailScope) -> list[str]:
    return [*BASES[payload.base].limits, *COMMON_LIMITS]
