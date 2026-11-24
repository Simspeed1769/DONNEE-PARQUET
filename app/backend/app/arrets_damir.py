"""Les indemnités journalières dans Open DAMIR : motifs, prescripteurs, caisses.

Le complément de `arrets.py`. Ameli publie la durée et le nombre de personnes ;
DAMIR publie **pourquoi et par qui** — motif d'exonération, prescripteur, caisse
qui paie, destinataire — et tout s'y croise. Les deux sources n'ont ni le même
champ ni les mêmes montants : elles vivent dans deux sections, jamais dans un
même graphique.

Source : `data/cube_arrets.parquet`, fabriqué par `Cube/construire_cube.py`.
**Optionnel** : sans lui, la section n'est pas offerte.

Trois choses à savoir avant de lire un chiffre :

- **L'ALD non exonérante n'est pas isolable.** Son motif (47) existe dans la
  nomenclature et n'est pas porté par les indemnités journalières : mesuré à
  0 € sur décembre 2024. Le motif 30, « nature de prestation », recueille tous
  les arrêts sans autre motif.
- **La région est celle de la caisse qui paie.** Celle du bénéficiaire manque
  sur neuf euros sur dix.
- **Le prescripteur manque** sur près d'un tiers du montant. La modalité
  inconnue reste affichée, jamais répartie.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Any, Protocol

from pydantic import BaseModel

from .analysis import AGES, SEXES


class IjRepository(Protocol):
    has_ij_damir: bool

    def query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]: ...


IJ_POST = "Indemnités Journalières"

RISKS: dict[str, tuple[str, tuple[int, ...]]] = {
    "maladie": ("Maladie", (10, 11, 12)),
    "atmp": ("Accidents du travail et maladies professionnelles", (40,)),
    "maternite": ("Maternité et paternité", (30,)),
}
# L'ancienneté de l'arrêt n'est dite par la nomenclature que pour la maladie.
STAGES: dict[str, tuple[str, tuple[int, ...]]] = {
    "all": ("Toutes", ()),
    "short": ("Moins de 3 mois", (6111, 6113, 6115, 6117)),
    "long": ("Plus de 3 mois", (6110, 6112, 6114, 6116, 6118)),
}
ALD_MOTIVES = (41, 42, 43, 44, 45, 46)
MOTIVE_GROUPS = {"all": "Tous les motifs", "ald": "ALD exonérantes (41 à 46)", "other": "Hors ALD exonérante"}
BASES = {"care": ("Année de soins", "soi_ann"), "payment": ("Année de règlement", "flx_ann")}

# Libellés officiels d'Open DAMIR, descriptif des variables 2024, remis en
# casse courante. Un code sans libellé s'affiche avec son numéro.
MOTIVES = {
    0: "Sans objet", 10: "Assurance", 20: "Régimes", 21: "Pension militaire d’invalidité",
    30: "Nature de prestation", 41: "ALD liste, sans rapport", 42: "ALD liste, en rapport",
    43: "ALD hors liste, sans rapport", 44: "ALD hors liste, en rapport",
    45: "Polypathologie, sans rapport", 46: "Polypathologie, en rapport",
    47: "Article L324, non exonérant", 51: "Coefficient et acte en rapport",
    54: "Stérilité, diagnostic et traitement", 55: "6e mois de grossesse",
    56: "Éducation spécialisée, sans rapport", 57: "Éducation spécialisée, en rapport",
    62: "Autre cas d’exonération", 63: "Hospitalisation de plus de 30 jours", 81: "Prévention",
    82: "Prévention, soins bucco-dentaires", 91: "Actes exonérants",
    92: "Soins en rapport avec un acte exonérant", 99: "Inconnu",
}
SPECIALTIES = {
    0: "Non renseignée", 1: "Médecine générale", 2: "Anesthésie-réanimation", 3: "Cardiologie",
    4: "Chirurgie", 5: "Dermatologie", 6: "Radiologie", 7: "Gynécologie-obstétrique",
    8: "Gastro-entérologie", 9: "Médecine interne", 11: "ORL", 12: "Pédiatrie", 13: "Pneumologie",
    14: "Rhumatologie", 15: "Ophtalmologie", 18: "Stomatologie",
    31: "Médecine physique et de réadaptation", 32: "Neurologie", 33: "Psychiatrie", 34: "Gériatrie",
    35: "Néphrologie", 36: "Chirurgie dentaire (ODF)", 37: "Anatomie pathologique",
    38: "Laboratoire (médecin directeur)", 42: "Endocrinologie",
    80: "Santé publique et médecine sociale", 99: "Inconnue",
}
PRESCRIBERS = {
    0: "Établissement", 1: "Médecin", 2: "Fournisseur", 3: "Laboratoire", 4: "Dentiste",
    5: "Sage-femme", 6: "Infirmier", 7: "Masseur-kinésithérapeute", 8: "Pédicure-podologue",
    9: "Orthophoniste, orthoptiste, psychologue…", 99: "Sans objet",
}
RECIPIENTS = {
    0: "Sans objet", 11: "Assuré", 12: "Adresse provisoire", 13: "Conjoint divorcé",
    14: "Conjoint séparé", 15: "Procuration", 16: "Tutelle", 17: "Veuvage", 18: "Conjoint",
    19: "Enfant", 21: "Autre ayant droit", 22: "Concubin", 23: "Ascendant, descendant",
    24: "Concubin en rupture", 25: "Bénéficiaire pacsé", 26: "Fin de Pacs",
    27: "Ayant droit résidant dans l’UE", 31: "Correspondant d’entreprise", 32: "Mutuelle",
    33: "Employeur (subrogation)", 34: "Titre médecin", 35: "Tiers payant",
    36: "Tiers payant intégral", 37: "Subrogation multiple", 38: "Tiers payant, C2S", 99: "Inconnu",
}
FUNDS = {
    5: "Départements d’outre-mer", 11: "Île-de-France", 24: "Centre-Val de Loire",
    27: "Bourgogne-Franche-Comté", 28: "Normandie", 32: "Hauts-de-France", 44: "Grand Est",
    52: "Pays de la Loire", 53: "Bretagne", 75: "Nouvelle-Aquitaine", 76: "Occitanie",
    84: "Auvergne-Rhône-Alpes", 93: "Provence-Alpes-Côte d’Azur et Corse", 99: "Inconnue",
}
# facette -> (libellé, colonne, libellés des codes, codes « inconnu »)
FACETS: dict[str, tuple[str, str, dict[int, str], tuple[int, ...]]] = {
    "motive": ("Motif d’exonération", "exo", MOTIVES, (99,)),
    "specialty": ("Spécialité du prescripteur", "psp_spe", SPECIALTIES, (0, 99)),
    "prescriber": ("Catégorie du prescripteur", "psp_cat", PRESCRIBERS, (99,)),
    "fund": ("Caisse qui paie", "org_reg", FUNDS, (99,)),
    "age": ("Âge", "age", AGES, (99,)),
    "sex": ("Sexe", "sexe", SEXES, (0, 9)),
    "recipient": ("Destinataire du règlement", "dest", RECIPIENTS, (0, 99)),
    "service": ("Prestation", "prs_nat", {}, ()),
}

LIMITATIONS = [
    "Open DAMIR, tous régimes : ces montants ne se comparent pas directement à ceux du Panorama, qui couvre le régime général hors indépendants.",
    "L’ALD non exonérante (motif 47) n’est pas portée par les indemnités journalières (0 € mesuré sur décembre 2024) : elle ne peut pas être isolée. Le motif 30, « nature de prestation », recueille tous les arrêts sans autre motif.",
    "DAMIR compte des journées et des euros : ni arrêts, ni personnes, ni durée d’un arrêt.",
    "La région est celle de la caisse qui paie, et non celle du bénéficiaire, qui manque sur neuf euros sur dix.",
    "Le prescripteur manque sur une part importante du montant ; la modalité inconnue reste affichée, jamais répartie.",
    "Les unités sont des cellules agrégées, jamais des individus : un écart entre deux territoires ou deux prescripteurs ne dit rien d’une personne.",
]
CARE_LIMIT = "En année de soins, les dernières années ne sont pas entièrement remboursées : leur baisse est d’abord un retard de règlement."
PAYMENT_LIMIT = "En année de règlement, une année porte aussi des arrêts des années précédentes."


class IjOverviewRequest(BaseModel):
    risk: str = "maladie"
    stage: str = "all"
    basis: str = "care"
    motive_group: str = "all"
    sex: int | None = None
    age: int | None = None


def _require_source(repo: IjRepository) -> None:
    if not repo.has_ij_damir:
        raise ValueError("Le cube des arrêts de travail DAMIR n’est pas sur ce poste.")


@lru_cache(maxsize=2)
def ij_metadata(repo: IjRepository) -> dict[str, Any]:
    _require_source(repo)
    years: dict[str, list[int]] = {}
    for key, (_, column) in BASES.items():
        rows = repo.query(
            f"""SELECT {column} AS year, SUM(rem) AS rem FROM ij_damir
                WHERE {column} IS NOT NULL GROUP BY 1 ORDER BY 1""")
        # Comme DAMIR : une année qui pèse moins de 1 % du maximum n'est que la
        # traîne d'un flux, pas un millésime.
        peak = max((row["rem"] or 0.0 for row in rows), default=0.0)
        years[key] = [int(row["year"]) for row in rows if (row["rem"] or 0.0) >= 0.01 * peak]
    return {
        "available": True,
        "years": years,
        "risks": [{"key": key, "label": value[0]} for key, value in RISKS.items()],
        "stages": [{"key": key, "label": value[0]} for key, value in STAGES.items()],
        "bases": [{"key": key, "label": value[0]} for key, value in BASES.items()],
        "motive_groups": [{"key": key, "label": label} for key, label in MOTIVE_GROUPS.items()],
        "sexes": [{"key": code, "label": SEXES[code]} for code in (2, 1)],
        "ages": [{"key": code, "label": label} for code, label in AGES.items() if code != 99],
        "facets": [{"key": key, "label": value[0]} for key, value in FACETS.items()],
        "ald_motives": list(ALD_MOTIVES),
        "source": "Open DAMIR, Assurance Maladie",
        "scope": "Indemnités journalières, tous régimes",
        "limitations": LIMITATIONS,
        "basis_limits": {"care": CARE_LIMIT, "payment": PAYMENT_LIMIT},
    }


def _where(payload: IjOverviewRequest) -> tuple[str, list[Any]]:
    clauses, params = ["t.grand_poste = ?"], [IJ_POST]

    def within(column: str, values: tuple[int, ...], negate: bool = False) -> None:
        clauses.append(f"{column} {'NOT IN' if negate else 'IN'} ({', '.join('?' for _ in values)})")
        params.extend(values)

    within("c.asu_nat", RISKS[payload.risk][1])
    if STAGES[payload.stage][1]:
        within("c.prs_nat", STAGES[payload.stage][1])
    if payload.motive_group == "ald":
        within("c.exo", ALD_MOTIVES)
    elif payload.motive_group == "other":
        # Un motif nul n'est pas une ALD : sans COALESCE, NOT IN l'écarterait.
        within("COALESCE(c.exo, -1)", ALD_MOTIVES, negate=True)
    if payload.sex is not None:
        clauses.append("c.sexe = ?")
        params.append(payload.sex)
    if payload.age is not None:
        clauses.append("c.age = ?")
        params.append(payload.age)
    return " AND ".join(clauses), params


def _validate(payload: IjOverviewRequest) -> None:
    if payload.risk not in RISKS:
        raise ValueError("Le risque sélectionné est inconnu.")
    if payload.stage not in STAGES:
        raise ValueError("L’ancienneté sélectionnée est inconnue.")
    if payload.stage != "all" and payload.risk != "maladie":
        raise ValueError("L’ancienneté de l’arrêt n’est distinguée que pour la maladie.")
    if payload.basis not in BASES:
        raise ValueError("La datation sélectionnée est inconnue.")
    if payload.motive_group not in MOTIVE_GROUPS:
        raise ValueError("Le groupe de motifs sélectionné est inconnu.")


def ij_overview(repo: IjRepository, payload: IjOverviewRequest) -> dict[str, Any]:
    """Toutes les facettes en un balayage, par `GROUPING SETS`.

    `GROUPING()` rend un bit par colonne, à 1 quand elle n'est **pas** groupée :
    c'est ce qui dit de quelle facette vient une ligne, ce qu'un NULL ne peut
    pas dire — une modalité peut être nulle pour de bon.
    """
    _require_source(repo)
    _validate(payload)
    metadata = ij_metadata(repo)
    years = metadata["years"][payload.basis]
    year_column = BASES[payload.basis][1]
    where, params = _where(payload)
    columns = [FACETS[key][1] for key in FACETS] + ["soi_moi"]
    sets = ", ".join(f"(year, {column})" for column in columns)
    rows = repo.query(
        f"""WITH scoped AS (
                SELECT c.{year_column} AS year, {', '.join(f'c.{column}' for column in columns)}, c.rem, c.qte
                FROM ij_damir c JOIN transco t ON t.prs_nat = c.prs_nat
                WHERE {where} AND c.{year_column} BETWEEN ? AND ?
            )
            SELECT year, {', '.join(columns)}, GROUPING({', '.join(columns)}) AS bits,
                   SUM(rem) AS rem, SUM(qte) AS qte
            FROM scoped GROUP BY GROUPING SETS ((year), {sets})""",
        [*params, years[0] if years else 0, years[-1] if years else 0],
    )
    width = len(columns)
    everything = (1 << width) - 1
    # Le premier argument de GROUPING() porte le bit de poids fort.
    bits_of = {column: everything & ~(1 << (width - 1 - index)) for index, column in enumerate(columns)}

    def series(group: list[dict[str, Any]]) -> dict[str, list[float | None]]:
        by_year = {int(row["year"]): row for row in group}
        return {measure: [float(by_year[year][measure]) if year in by_year and by_year[year][measure] is not None
                          else None for year in years] for measure in ("rem", "qte")}

    labels = {int(row["prs_nat"]): str(row["libelle"]) for row in repo.query(
        "SELECT prs_nat, libelle FROM transco WHERE grand_poste = ?", [IJ_POST])}
    facets: dict[str, Any] = {}
    for key, (_, column, names, unknown) in FACETS.items():
        groups: dict[int | None, list[dict[str, Any]]] = {}
        for row in rows:
            if row["bits"] == bits_of[column]:
                groups.setdefault(None if row[column] is None else int(row[column]), []).append(row)
        dictionary = labels if key == "service" else names
        items = [{
            "code": "nul" if code is None else str(code),
            "label": "Non renseigné" if code is None else dictionary.get(code, f"Code {code}"),
            "unknown": code is None or code in unknown,
            "values": series(group),
        } for code, group in groups.items()]
        facets[key] = {"items": sorted(items, key=lambda item: -sum(value or 0 for value in item["values"]["rem"]))}
    months = [
        {"year": int(row["year"]), "month": int(row["soi_moi"]),
         "rem": float(row["rem"] or 0), "qte": float(row["qte"] or 0)}
        for row in rows
        if row["bits"] == bits_of["soi_moi"] and row["soi_moi"] is not None and 1 <= int(row["soi_moi"]) <= 12
    ] if payload.basis == "care" else []
    return {
        "context": {"risk": payload.risk, "risk_label": RISKS[payload.risk][0],
                    "stage_label": STAGES[payload.stage][0], "basis": payload.basis},
        "years": years,
        "total": series([row for row in rows if row["bits"] == everything]),
        "facets": facets,
        "months": sorted(months, key=lambda row: (row["year"], row["month"])),
    }
