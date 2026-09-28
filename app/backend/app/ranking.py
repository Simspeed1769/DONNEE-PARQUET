"""Le classement d'un périmètre : ce qui y pèse le plus, et où c'est facturé.

Le Comparateur trace au plus huit séries. La question qui précède souvent le
tracé est plus simple : dans ce périmètre — un grand poste, un secteur, un type
d'établissement —, quelles prestations, quels sous-postes, quels postes pèsent
le plus ? Et chez qui sont-elles facturées ?

Le Tableau croisé ne peut pas y répondre : prestations × types d'établissement
dépasse vite son plafond de cellules, qui est une limite de lecture d'une
grille. Un classement n'est pas une grille : on lit les premières lignes. D'où
une route à part, sans plafond, qui renvoie toutes les lignes du niveau choisi.

**Le contrat central est tenu.** Aucune mesure n'est calculée ici : chaque
ligne porte ses composantes additives sur la période, et leur répartition par
type d'établissement. Le client classe selon la mesure affichée, avec les
formules de `explore.py` — changer de mesure ne provoque aucune requête.
"""

from __future__ import annotations

from typing import Any, Literal

from .analysis import FACILITIES, POSTES_SANS_BASE, FilterPayload, QueryRepository, cube_where
from .explore import COMPONENTS, _COMPONENT_SQL, _add, _components_from_row, _dimension_sql, _empty, _service_labels

#: Le niveau classé, et le niveau qui le contient — affiché à côté du libellé
#: pour qu'une prestation se lise avec son poste sans ouvrir un autre écran.
LEVELS: dict[str, tuple[str, str]] = {
    "post": ("Poste", "t.grand_poste"),
    "sub_post": ("Sous-poste", "t.poste"),
    "service": ("Prestation", "t.poste || ' › ' || t.sous_poste"),
}


class RankingRequest(FilterPayload):
    level: Literal["post", "sub_post", "service"] = "service"


def ranking(repo: QueryRepository, payload: RankingRequest) -> dict[str, Any]:
    _, row_expression, _ = _dimension_sql(payload.level)
    level_label, parent_expression = LEVELS[payload.level]

    where, params = cube_where(payload)
    # Les paramètres des `CASE WHEN` du ticket modérateur précèdent ceux du
    # WHERE dans l'ordre d'apparition du SQL, comme dans `pivot.py`.
    base_less_params = list(POSTES_SANS_BASE) * 2
    rows = repo.query(
        f"""
        SELECT {row_expression} AS row_key,
               c.ete_typ AS facility,
               ANY_VALUE({parent_expression}) AS parent,
               MIN(c.soi_ann) AS first_year,
               MAX(c.soi_ann) AS last_year,
               {', '.join(_COMPONENT_SQL)}
        FROM cube c LEFT JOIN transco t USING (prs_nat)
        WHERE {where}
        GROUP BY 1, 2
        """,
        [*base_less_params, *params],
    )

    lines: dict[Any, dict[str, Any]] = {}
    years: list[int] = []
    for row in rows:
        components = _components_from_row(row)
        line = lines.setdefault(row["row_key"], {"parent": row["parent"], "total": _empty(), "facilities": {}})
        _add(line["total"], components)
        facility = "99" if row["facility"] is None else str(int(row["facility"]))
        _add(line["facilities"].setdefault(facility, _empty()), components)
        years.extend(int(year) for year in (row["first_year"], row["last_year"]) if year is not None)

    service_labels = (
        _service_labels(repo, [int(key) for key in lines if key is not None])
        if payload.level == "service" else {}
    )

    def label_of(key: Any) -> str:
        if payload.level != "service":
            return str(key) if key is not None else "Non classé"
        code = int(key)
        return f"{code} · {service_labels.get(code, 'Prestation non libellée')}"

    present = {facility for line in lines.values() for facility in line["facilities"]}
    return {
        "level": payload.level,
        "level_label": level_label,
        "rows": [
            {"key": str(key), "label": label_of(key), "parent": line["parent"],
             "total": line["total"], "facilities": line["facilities"]}
            for key, line in lines.items()
        ],
        # Les types d'établissement dans l'ordre de la nomenclature, et
        # seulement ceux qui existent sur le périmètre : une légende ne
        # promet pas une couleur qui n'apparaîtra nulle part.
        "facilities": [
            {"code": str(code), "label": facility_label}
            for code, facility_label in FACILITIES.items() if str(code) in present
        ],
        "first_year": min(years) if years else payload.start_year,
        "last_year": max(years) if years else payload.end_year,
        "components": list(COMPONENTS),
    }
