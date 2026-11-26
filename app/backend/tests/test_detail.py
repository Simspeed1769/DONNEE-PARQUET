"""Les variables détaillées et les colonnes optionnelles du cube.

1. **Rien ne se perd** : modalités et « Autres » redonnent le total de la base,
   variable par variable, croisement compris.
2. **Les deux partitions se recollent** : tarif + arrêts = le cube principal.
3. **Le périmètre fait la mesure** : un volume est refusé sans grand poste.
4. **Une variable étrangère à la base est refusée**, en filtre comme en axe.
5. **Une colonne absente du cube est refusée**, jamais ignorée.
"""
from __future__ import annotations

import unittest

from fastapi import HTTPException

from app.analysis import FilterPayload, cube_where
from app.detail import (
    BASES,
    VARIABLES,
    DetailExtractionRequest,
    DetailRequest,
    detail_extraction_preview,
    detail_metadata,
    detail_view,
)
from app.main import detail_extraction_csv, detail_extraction_xlsx, detail_metadata_view, detail_view_route
from app.repository import repository


def total_2024(base: str) -> float:
    return repository.query(f"SELECT SUM(rem) AS rem FROM detail_{base} WHERE soi_ann = 2024")[0]["rem"]


@unittest.skipUnless(len(repository.detail_paths) == len(BASES), "cubes détaillés absents du poste")
class DetailTests(unittest.TestCase):
    def close(self, left: float, right: float, label: object) -> None:
        self.assertLessEqual(abs(left - right), max(1e-9 * abs(right), 0.5), label)

    def test_every_variable_adds_up_to_the_base(self):
        for base, spec in BASES.items():
            expected = total_2024(base)
            for variable in spec.variables:
                view = detail_view(repository, DetailRequest(base=base, variable=variable, start_year=2024, end_year=2024))
                self.close(sum(item["cells"][0]["rem"] for item in view["items"] if item["cells"][0]), expected, (base, variable))
                self.close(view["total"][0]["rem"], expected, (base, variable, "total"))

    def test_crossing_folds_without_losing(self):
        view = detail_view(repository, DetailRequest(base="praticiens", variable="etp_cat", split="parcours", end_year=2024))
        self.assertTrue(view["items"][-1]["is_other"] and view["columns"][-1]["is_other"])
        self.close(sum(cell["rem"] for item in view["items"] for cell in item["cells"] if cell),
                   total_2024("praticiens"), "croisement")

    def test_care_and_sick_pay_rebuild_the_main_cube(self):
        main = repository.query("SELECT SUM(rem) AS rem FROM cube WHERE soi_ann = 2024")[0]["rem"]
        self.close(total_2024("tarif") + total_2024("arrets"), main, "partition")
        self.close(total_2024("praticiens"), total_2024("tarif"), "praticiens")

    def test_units_need_a_scope(self):
        def reason(key, **scope):
            view = detail_view(repository, DetailRequest(base="tarif", variable="rem_typ", start_year=2024, end_year=2024, **scope))
            return next(item for item in view["measures"] if item["key"] == key)["unavailable_reason"]
        self.assertIsNotNone(reason("acts"))
        self.assertIsNone(reason("acts", grand_post="Dentaire"))
        self.assertIsNone(reason("reimbursed"))

    def test_metadata_offers_only_what_exists(self):
        for base in detail_metadata(repository)["bases"]:
            self.assertEqual(base["years"][0], 2015, base["key"])
            for variable in base["variables"]:
                self.assertGreater(len(variable["options"]), 1)
                for option in variable["options"]:
                    # Quatre codes récents manquent au descriptif 2024 : affichés par leur numéro.
                    if option["label"].startswith("Code "):
                        self.assertIn(option["code"], (86, 3406, 3407, 3408), variable["key"])

    def test_base_and_effective_rate(self):
        """Sur les lignes dentaires à 60 %, le taux effectif vaut 60 % et la base = ticket modérateur ÷ 0,4."""
        view = detail_view(repository, DetailRequest(base="tarif", variable="rem_tau", grand_post="Dentaire",
                                                     start_year=2024, end_year=2024, filters={"rem_tau": [60]}))
        cell = view["items"][0]["cells"][0]
        keys = {item["key"]: item for item in view["measures"]}
        self.assertIsNone(keys["base"]["unavailable_reason"])
        self.assertAlmostEqual(100 * cell["rem_tm"] / cell["bse_tm"], 60.0, places=1)
        self.assertAlmostEqual(cell["bse_tm"], (cell["bse_tm"] - cell["rem_tm"]) / 0.4, delta=1e-4 * cell["bse_tm"])
        refused = detail_view(repository, DetailRequest(base="arrets", variable="exo", grand_post="Indemnités Journalières",
                                                        start_year=2024, end_year=2024))
        self.assertIsNotNone({item["key"]: item for item in refused["measures"]}["effective_rate"]["unavailable_reason"])

    def test_refusals(self):
        for payload in ({"base": "xx"}, {"base": "tarif", "variable": "ete_cat"},
                        {"base": "tarif", "variable": "age", "split": "age"},
                        {"base": "tarif", "filters": {"ete_cat": [1101]}}):
            with self.assertRaises(ValueError):
                detail_view(repository, DetailRequest(**payload))
        with self.assertRaises(HTTPException) as refused:
            detail_view_route(DetailRequest(base="xx"))
        self.assertEqual(refused.exception.status_code, 422)

    def test_extraction(self):
        payload = DetailExtractionRequest(base="tarif", grand_post="Dentaire", start_year=2024, end_year=2024,
                                          dimensions=["rem_tau"], measures=["reimbursed", "acts"])
        preview = detail_extraction_preview(repository, payload)
        self.assertIn("70 %", [row["rem_tau"] for row in preview["rows"]])
        with self.assertRaises(ValueError):
            detail_extraction_preview(repository, payload.model_copy(update={"grand_post": None}))
        self.assertIn("csv", detail_extraction_csv(payload).media_type)
        self.assertIn("sheet", detail_extraction_xlsx(payload).media_type)
        self.assertTrue(detail_metadata_view()["available"])


class VocabularyTests(unittest.TestCase):
    def test_every_base_variable_is_described(self):
        for spec in BASES.values():
            self.assertIn(spec.default, spec.variables)
            for key in spec.variables:
                self.assertTrue(VARIABLES[key].source, key)

    def test_missing_column_is_refused_not_ignored(self):
        payload = FilterPayload(start_year=2023, end_year=2024, motives=[42])
        with self.assertRaises(ValueError):
            cube_where(payload, available=frozenset({"ald"}))
        self.assertIn("c.exo IN (?)", cube_where(payload, available=frozenset({"exo"}))[0])


if __name__ == "__main__":
    unittest.main()
