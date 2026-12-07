"""Actes CCAM à l'hôpital : Open CCAM (ATIH), libellés de la CCAM (Cnam).

**Ce que la source dit.** Pour chaque année, chaque acte et chaque territoire :
le nombre de réalisations de l'acte au cours des séjours MCO (publics et
privés), le nombre de séjours ou séances où il a été réalisé, la durée moyenne
de ces séjours, et ce qui s'est fait en ambulatoire (0 nuit, séances comprises).
Des volumes, **jamais des euros**.

**Ce qu'elle ne dit pas, et que l'écran doit dire.**

- Les séjours ne s'additionnent pas d'un acte à l'autre : un même séjour porte
  souvent plusieurs actes. La mesure « séjours » et la durée moyenne ne sont
  donc servies que pour **un acte seul**, jamais pour un chapitre.
- Les effectifs sous 11 sont masqués par l'ATIH. La somme des régions ne
  retrouve pas le national (environ 140 000 actes d'écart par an) : le
  national se lit sur la table nationale, les territoires sur la table
  régionale, jamais l'un déduit de l'autre.
- L'ATIH regroupe des régions : Antilles-Guyane (et Saint-Pierre-et-Miquelon),
  La Réunion avec Mayotte, la Corse avec Provence-Alpes-Côte d'Azur. La carte
  des 13 régions ne s'applique donc pas : le territoire se lit en classement.

Source : `data/ccam/ccam.parquet` et `data/ccam/ccam_actes.parquet`, fabriqués
par `tools/build_ccam.py`. **Optionnel** : sans eux, l'écran n'est pas offert.
"""
from __future__ import annotations

import unicodedata
from functools import lru_cache
from typing import Any, Protocol

from pydantic import BaseModel, Field


class CcamRepository(Protocol):
    has_ccam: bool
    has_population: bool

    def query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]: ...


FRANCE = "00"
#: Les territoires de l'ATIH, et les régions Insee qu'ils regroupent — pour
#: rapporter les actes à la population.
REGIONS: dict[str, tuple[str, tuple[str, ...]]] = {
    "01": ("Antilles-Guyane", ("01", "02", "03")),
    "04": ("La Réunion et Mayotte", ("04", "06")),
    "11": ("Île-de-France", ("11",)),
    "24": ("Centre-Val de Loire", ("24",)),
    "27": ("Bourgogne-Franche-Comté", ("27",)),
    "28": ("Normandie", ("28",)),
    "32": ("Hauts-de-France", ("32",)),
    "44": ("Grand Est", ("44",)),
    "52": ("Pays de la Loire", ("52",)),
    "53": ("Bretagne", ("53",)),
    "75": ("Nouvelle-Aquitaine", ("75",)),
    "76": ("Occitanie", ("76",)),
    "84": ("Auvergne-Rhône-Alpes", ("84",)),
    "93": ("Provence-Alpes-Côte d’Azur et Corse", ("93", "94")),
}

SOURCE_LABEL = "ATIH · Open CCAM (PMSI MCO) · libellés CCAM V85 de la Cnam"
SCOPE_LABEL = "Séjours MCO des établissements de santé publics et privés"

LIMITATIONS = [
    "Des volumes d’actes, jamais des euros : Open CCAM ne dit rien du coût ni du remboursement.",
    "Champ : séjours de médecine, chirurgie, obstétrique et odontologie (PMSI MCO), hôpitaux publics et cliniques privées. Les actes de ville n’y sont pas.",
    "Les effectifs inférieurs à 11 séjours sont masqués par l’ATIH : la somme des régions ne retrouve pas exactement la France entière (environ 140 000 actes d’écart par an).",
    "L’ATIH regroupe des territoires : Antilles-Guyane (avec Saint-Pierre-et-Miquelon), La Réunion avec Mayotte, la Corse avec Provence-Alpes-Côte d’Azur.",
    "Libellés et chapitres de la CCAM V85 : un acte supprimé depuis garde son code, signalé « absent de la CCAM V85 ».",
]
ACT_ONLY = "Les séjours et la durée moyenne ne se lisent que pour un acte seul : un même séjour porte souvent plusieurs actes, ils ne s’additionnent pas."
AMBULATORY_NOTE = "Ambulatoire = séjours de 0 nuit et séances. Part calculée sur les actes dont l’ATIH publie le volume ambulatoire."


class CcamOverviewRequest(BaseModel):
    year: int = Field(default=2025, ge=2000, le=2100)
    region: str = FRANCE
    chapter: str = ""
    subchapter: str = ""
    code: str = ""


def _require(repo: CcamRepository) -> None:
    if not repo.has_ccam:
        raise ValueError("La base Actes CCAM n’est pas disponible : lancez tools/build_ccam.py.")


def _float(value: Any) -> float | None:
    return float(value) if value is not None else None


def _share(numerator: Any, denominator: Any) -> float | None:
    """Une part sans dénominateur n'existe pas : None, jamais 0."""
    if numerator is None or not denominator:
        return None
    return 100.0 * float(numerator) / float(denominator)


@lru_cache(maxsize=2)
def ccam_metadata(repo: CcamRepository) -> dict[str, Any]:
    _require(repo)
    years = [int(row["annee"]) for row in repo.query("SELECT DISTINCT annee FROM ccam ORDER BY 1")]
    if not years:
        raise ValueError("Aucune année exploitable dans la base Actes CCAM.")
    latest = max(years)
    # Chapitres et sous-chapitres classés par volume de la dernière année : la
    # nomenclature est longue, le poids est l'ordre utile.
    rows = repo.query(
        """SELECT a.chapitre, a.sous_chapitre, SUM(c.nb_actes)::DOUBLE AS actes
           FROM ccam c JOIN ccam_actes a USING (code)
           WHERE c.niveau = 'national' AND c.annee = ?
           GROUP BY 1, 2""", [latest])
    chapters: dict[str, dict[str, Any]] = {}
    for row in rows:
        entry = chapters.setdefault(row["chapitre"], {"label": row["chapitre"], "actes": 0.0, "subchapters": []})
        entry["actes"] += row["actes"] or 0.0
        entry["subchapters"].append({"label": row["sous_chapitre"], "actes": row["actes"]})
    ordered = sorted(chapters.values(), key=lambda item: -item["actes"])
    for entry in ordered:
        entry["subchapters"].sort(key=lambda item: -(item["actes"] or 0))
    return {
        "available": True,
        "years": years,
        "default_year": latest,
        "regions": [{"code": FRANCE, "label": "France entière"},
                    *[{"code": code, "label": label} for code, (label, _) in REGIONS.items()]],
        "chapters": ordered,
        "source": SOURCE_LABEL,
        "scope": SCOPE_LABEL,
        "limitations": LIMITATIONS,
        "has_population": repo.has_population,
    }


def _scope(payload: CcamOverviewRequest) -> tuple[str, list[Any], str]:
    """Le périmètre d'actes en clause paramétrée, et sa nature."""
    if payload.code:
        return "a.code = ?", [payload.code], "act"
    if payload.subchapter:
        return "a.chapitre = ? AND a.sous_chapitre = ?", [payload.chapter, payload.subchapter], "subchapter"
    if payload.chapter:
        return "a.chapitre = ?", [payload.chapter], "chapter"
    return "TRUE", [], "all"


def _validate(repo: CcamRepository, payload: CcamOverviewRequest) -> dict[str, Any]:
    metadata = ccam_metadata(repo)
    if payload.year not in metadata["years"]:
        raise ValueError("Cette année n’est pas disponible dans Open CCAM.")
    if payload.region != FRANCE and payload.region not in REGIONS:
        raise ValueError("Le territoire sélectionné est inconnu.")
    chapter = next((item for item in metadata["chapters"] if item["label"] == payload.chapter), None)
    if payload.chapter and chapter is None:
        raise ValueError("Le chapitre sélectionné est inconnu.")
    if payload.subchapter and (chapter is None or not any(
            item["label"] == payload.subchapter for item in chapter["subchapters"])):
        raise ValueError("Le sous-chapitre sélectionné est inconnu.")
    if payload.code and not repo.query("SELECT 1 FROM ccam_actes WHERE code = ?", [payload.code]):
        raise ValueError("Le code d’acte sélectionné est inconnu.")
    return metadata


def _population(repo: CcamRepository, year: int) -> dict[str, float | None]:
    """La population moyenne de l'année par territoire ATIH, si la base
    Population est là. Un territoire dont une composante manque n'a pas de
    population : la somme partielle mentirait."""
    if not repo.has_population:
        return {}
    from .population import population_reference
    result: dict[str, float | None] = {}
    for code, (_, members) in REGIONS.items():
        values = [population_reference(repo, [year], region=member)[year]["population"] for member in members]
        result[code] = None if any(value is None for value in values) else float(sum(values))
    return result


def ccam_overview(repo: CcamRepository, payload: CcamOverviewRequest) -> dict[str, Any]:
    _require(repo)
    metadata = _validate(repo, payload)
    scope_sql, scope_params, kind = _scope(payload)
    act_only = kind == "act"
    level_sql = "c.niveau = 'national'" if payload.region == FRANCE else "c.niveau = 'regional' AND c.reg = ?"
    level_params = [] if payload.region == FRANCE else [payload.region]

    # — Évolution — Les séjours et la durée moyenne n'ont de sens que sur un
    #   acte : ils ne sont même pas calculés au-delà.
    annual_rows = repo.query(
        f"""SELECT c.annee AS year,
                   SUM(c.nb_actes)::DOUBLE AS actes,
                   SUM(c.nb_acte_ambu)::DOUBLE AS ambu,
                   SUM(c.nb_actes) FILTER (WHERE c.nb_acte_ambu IS NOT NULL)::DOUBLE AS ambu_base,
                   SUM(c.nb_sejsea)::DOUBLE AS sejours,
                   (SUM(c.dms * c.nb_sejsea) / NULLIF(SUM(c.nb_sejsea) FILTER (WHERE c.dms IS NOT NULL), 0))::DOUBLE AS dms
            FROM ccam c JOIN ccam_actes a USING (code)
            WHERE {level_sql} AND {scope_sql}
            GROUP BY 1 ORDER BY 1""",
        [*level_params, *scope_params])
    annual = [{
        "year": int(row["year"]),
        "actes": _float(row["actes"]),
        "ambu_share": _share(row["ambu"], row["ambu_base"]),
        "sejours": _float(row["sejours"]) if act_only else None,
        "dms": _float(row["dms"]) if act_only else None,
    } for row in annual_rows]

    # — Territoire — la table régionale seule ; le taux par habitant sur la
    #   population moyenne de l'année, territoires ATIH regroupés.
    territory_rows = repo.query(
        f"""SELECT c.reg AS code, SUM(c.nb_actes)::DOUBLE AS actes,
                   SUM(c.nb_acte_ambu)::DOUBLE AS ambu,
                   SUM(c.nb_actes) FILTER (WHERE c.nb_acte_ambu IS NOT NULL)::DOUBLE AS ambu_base
            FROM ccam c JOIN ccam_actes a USING (code)
            WHERE c.niveau = 'regional' AND c.annee = ? AND {scope_sql}
            GROUP BY 1""",
        [payload.year, *scope_params])
    population = _population(repo, payload.year)
    by_code = {row["code"]: row for row in territory_rows}
    territories = []
    for code, (label, _) in REGIONS.items():
        row = by_code.get(code)
        actes = _float(row["actes"]) if row else None
        inhabitants = population.get(code)
        territories.append({
            "code": code, "label": label, "actes": actes,
            "per_1000": (1000.0 * actes / inhabitants) if actes is not None and inhabitants else None,
            "ambu_share": _share(row["ambu"], row["ambu_base"]) if row else None,
        })
    territories.sort(key=lambda item: -(item["actes"] or 0))

    # — Répartition — par chapitre, puis par sous-chapitre ; rien en dessous :
    #   un sous-chapitre se lit acte par acte.
    group_column = {"all": "a.chapitre", "chapter": "a.sous_chapitre"}.get(kind)
    breakdown = []
    if group_column:
        breakdown = [{
            "label": row["label"], "actes": _float(row["actes"]),
            "ambu_share": _share(row["ambu"], row["ambu_base"]),
        } for row in repo.query(
            f"""SELECT {group_column} AS label, SUM(c.nb_actes)::DOUBLE AS actes,
                       SUM(c.nb_acte_ambu)::DOUBLE AS ambu,
                       SUM(c.nb_actes) FILTER (WHERE c.nb_acte_ambu IS NOT NULL)::DOUBLE AS ambu_base
                FROM ccam c JOIN ccam_actes a USING (code)
                WHERE {level_sql} AND c.annee = ? AND {scope_sql}
                GROUP BY 1 ORDER BY 2 DESC""",
            [*level_params, payload.year, *scope_params])]

    # — Les actes du périmètre, du plus fréquent au moins fréquent — avec leur
    #   volume de la première année, pour l'évolution sur la période.
    first_year = min(metadata["years"])
    acts_scope_sql, acts_scope_params, _ = _scope(CcamOverviewRequest(
        year=payload.year, region=payload.region, chapter=payload.chapter, subchapter=payload.subchapter))
    acts = [{
        "code": row["code"], "label": row["libelle"],
        "actes": _float(row["actes"]), "first": _float(row["first"]),
        "change": (100.0 * (row["actes"] / row["first"] - 1)) if row["actes"] is not None and row["first"] else None,
        "ambu_share": _share(row["ambu"], row["ambu_base"]),
    } for row in repo.query(
        f"""SELECT a.code, ANY_VALUE(a.libelle) AS libelle,
                   SUM(c.nb_actes) FILTER (WHERE c.annee = ?)::DOUBLE AS actes,
                   SUM(c.nb_actes) FILTER (WHERE c.annee = ?)::DOUBLE AS first,
                   SUM(c.nb_acte_ambu) FILTER (WHERE c.annee = ?)::DOUBLE AS ambu,
                   SUM(c.nb_actes) FILTER (WHERE c.annee = ? AND c.nb_acte_ambu IS NOT NULL)::DOUBLE AS ambu_base
            FROM ccam c JOIN ccam_actes a USING (code)
            WHERE {level_sql} AND {acts_scope_sql}
            GROUP BY a.code
            HAVING SUM(c.nb_actes) FILTER (WHERE c.annee = ?) IS NOT NULL
            ORDER BY 3 DESC
            LIMIT 300""",
        [payload.year, first_year, payload.year, payload.year, *level_params, *acts_scope_params, payload.year])]

    current = next((row for row in annual if row["year"] == payload.year), None)
    previous = next((row for row in annual if row["year"] == payload.year - 1), None)
    change = None
    if current and previous and current["actes"] is not None and previous["actes"]:
        change = 100.0 * (current["actes"] / previous["actes"] - 1)
    act = repo.query("SELECT libelle, chapitre, sous_chapitre FROM ccam_actes WHERE code = ?",
                     [payload.code])[0] if payload.code else None
    region_label = "France entière" if payload.region == FRANCE else REGIONS[payload.region][0]
    subject = (f"{payload.code} · {act['libelle']}" if act else payload.subchapter or payload.chapter
               or "Tous les actes CCAM")
    kpis = [
        {"key": "actes", "label": "Actes réalisés", "kind": "quantity",
         "value": current["actes"] if current else None, "detail": f"{region_label} · {payload.year}"},
        {"key": "change", "label": f"Variation depuis {payload.year - 1}", "kind": "percent",
         "value": change, "detail": "même périmètre"},
        {"key": "ambu", "label": "Part en ambulatoire", "kind": "percent",
         "value": current["ambu_share"] if current else None, "detail": "0 nuit et séances"},
    ]
    if act_only:
        kpis.append({"key": "dms", "label": "Durée moyenne de séjour", "kind": "raw",
                     "value": current["dms"] if current else None, "detail": "nuitées, séjours avec l’acte"})

    return {
        "context": {
            "year": payload.year, "region": payload.region, "region_label": region_label,
            "chapter": act["chapitre"] if act else payload.chapter,
            "subchapter": act["sous_chapitre"] if act else payload.subchapter,
            "code": payload.code, "kind": kind, "subject": subject,
        },
        "kpis": kpis,
        "annual": annual,
        "territories": territories,
        "breakdown": breakdown,
        "acts": acts,
        "quality": {
            "source": SOURCE_LABEL, "scope": SCOPE_LABEL,
            "limitations": [*LIMITATIONS, AMBULATORY_NOTE, *([] if act_only else [ACT_ONLY])],
            "population": bool(population),
        },
    }


#: La recherche rend peu de lignes : c'est un raccourci vers un filtre, pas une
#: liste à parcourir. Au-delà de six mots, la saisie n'est plus une recherche.
SEARCH_LIMIT = 12
SEARCH_MAX_TOKENS = 6
#: L'expression SQL qui plie un libellé comme `_fold` plie la saisie.
_FOLDED_LABEL = "replace(replace(strip_accents(lower(a.libelle)), 'œ', 'oe'), 'æ', 'ae')"


def _fold(text: str) -> str:
    """Sans accents, sans casse, ligatures dépliées : « Œil » se trouve en
    tapant « oeil », « échographie » en tapant « echographie »."""
    text = text.lower().replace("œ", "oe").replace("æ", "ae")
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(char for char in decomposed if not unicodedata.combining(char))


def _like(token: str) -> str:
    """Un mot tapé reste un mot : `%` et `_` n'y sont pas des jokers."""
    return token.replace("!", "!!").replace("%", "!%").replace("_", "!_")


def ccam_search(repo: CcamRepository, query: str) -> dict[str, Any]:
    """Chapitres, sous-chapitres et actes dont le libellé contient tous les mots
    tapés, ou dont le code commence par eux. Les actes sont classés : code qui
    commence par la saisie d'abord, puis du plus fréquent au moins fréquent la
    dernière année."""
    _require(repo)
    tokens = _fold(query).split()[:SEARCH_MAX_TOKENS]
    if not tokens:
        return {"query": query, "chapters": [], "subchapters": [], "acts": []}
    metadata = ccam_metadata(repo)

    def matches(label: str) -> bool:
        folded = _fold(label)
        return all(token in folded for token in tokens)

    chapters = [{"label": item["label"]} for item in metadata["chapters"] if matches(item["label"])]
    subchapters = [{"chapter": item["label"], "label": sub["label"]}
                   for item in metadata["chapters"] for sub in item["subchapters"] if matches(sub["label"])]

    conditions: list[str] = []
    params: list[Any] = []
    for token in tokens:
        conditions.append(f"({_FOLDED_LABEL} LIKE ? ESCAPE '!' OR lower(a.code) LIKE ? ESCAPE '!')")
        params += [f"%{_like(token)}%", f"{_like(token)}%"]
    rows = repo.query(
        f"""SELECT a.code, a.libelle, a.chapitre, a.sous_chapitre, v.actes
            FROM ccam_actes a
            LEFT JOIN (SELECT code, SUM(nb_actes)::DOUBLE AS actes FROM ccam
                       WHERE niveau = 'national' AND annee = ? GROUP BY 1) v USING (code)
            WHERE {" AND ".join(conditions)}
            ORDER BY (lower(a.code) LIKE ? ESCAPE '!') DESC, v.actes DESC NULLS LAST, a.code
            LIMIT ?""",
        [metadata["default_year"], *params, f"{_like(tokens[0])}%", SEARCH_LIMIT])
    acts = [{"code": row["code"], "label": row["libelle"], "chapter": row["chapitre"],
             "subchapter": row["sous_chapitre"], "actes": _float(row["actes"])} for row in rows]
    return {"query": query, "chapters": chapters[:SEARCH_LIMIT],
            "subchapters": subchapters[:SEARCH_LIMIT], "acts": acts}
