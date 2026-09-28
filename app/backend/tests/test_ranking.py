"""Le classement d'un périmètre.

Quatre choses à verrouiller :

1. **Le contrat central.** Chaque ligne porte des composantes brutes, jamais
   une valeur calculée : c'est le client qui classe selon la mesure.
2. **Rien ne se perd.** La somme des lignes est le total du même périmètre
   dans le Tableau croisé, et la répartition par type d'établissement d'une
   ligne se somme exactement à cette ligne.
3. **La légende ne promet que ce qui existe** : seuls les types
   d'établissement présents sur le périmètre sont annoncés.
4. **Un niveau inconnu est refusé**, pas deviné.
"""
from __future__ import annotations

import unittest

from pydantic import ValidationError

from app.main import REGIONS, repository
from app.pivot import COMPONENTS, PivotRequest, pivot
from app.ranking import RankingRequest, ranking

SCOPE = {"start_year": 2023, "end_year": 2024, "grand_post": "Hospitalisation", "sectors": [1]}


class RankingTests(unittest.TestCase):
    def assert_amount_equal(self, actual: float, expected: float) -> None:
        self.assertAlmostEqual(actual, expected, delta=max(abs(expected) * 1e-9, 1e-6))

    def test_returns_components_not_indicators(self) -> None:
        result = ranking(repository, RankingRequest(**SCOPE))
        self.assertTrue(result["rows"])
        row = result["rows"][0]
        self.assertEqual(set(row["total"]), set(COMPONENTS))
        self.assertNotIn("value", row)

    def test_rows_sum_to_the_pivot_total(self) -> None:
        for level in ("post", "sub_post", "service"):
            with self.subTest(level=level):
                result = ranking(repository, RankingRequest(**SCOPE, level=level))
                reference = pivot(repository, PivotRequest(**SCOPE, rows="grand_post", columns="year"), REGIONS)
                for name in ("rem", "dep"):
                    self.assert_amount_equal(sum(row["total"][name] for row in result["rows"]),
                                             reference["total"]["period"][name])

    def test_facility_split_sums_to_each_row(self) -> None:
        result = ranking(repository, RankingRequest(**SCOPE))
        for row in result["rows"]:
            for name in ("rem", "dep"):
                self.assert_amount_equal(sum(part[name] for part in row["facilities"].values()), row["total"][name])

    def test_legend_lists_only_present_facilities(self) -> None:
        """Secteur public : hôpital public, PSPH, ex-PJP — jamais une clinique."""
        result = ranking(repository, RankingRequest(**SCOPE))
        codes = {item["code"] for item in result["facilities"]}
        self.assertTrue(codes)
        self.assertNotIn("4", codes)
        present = {code for row in result["rows"] for code in row["facilities"]}
        self.assertEqual(codes, present)

    def test_unknown_level_is_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            RankingRequest(**SCOPE, level="region")


if __name__ == "__main__":
    unittest.main()
