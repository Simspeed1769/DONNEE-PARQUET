"""Les grandes tranches d'âge de Population : des sommes exactes, rien de plus.

Une grande tranche — « 65 ans et plus » — n'est pas une donnée de la source :
c'est la somme de tranches quinquennales. Ces tests vérifient qu'elle vaut
exactement cette somme, qu'elle se lit partout où l'âge se filtre (panorama,
comparaison, extraction), et que sa part se rapporte au territoire entier.
"""
from __future__ import annotations

import unittest

from app.main import repository
from app.population import (
    AGE_GROUPS, PopulationExtractionRequest, PopulationOverviewRequest,
    population_extraction_rows, population_metadata, population_overview,
)

YEAR = 2024


def _annual(region: str = "99", age: str = "tsage", sex: str = "tous sexes") -> dict[int, dict]:
    overview = population_overview(repository, PopulationOverviewRequest(
        year=YEAR, start_year=2014, end_year=YEAR, region=region, age=age, sex=sex))
    return {row["year"]: row for row in overview["annual"]}


@unittest.skipUnless(repository.has_population, "base Population absente")
class AgeGroupTests(unittest.TestCase):
    def test_groups_are_listed_in_metadata(self) -> None:
        groups = {item["code"] for item in population_metadata(repository)["age_groups"]}
        self.assertEqual(groups, set(AGE_GROUPS))

    def test_group_is_the_sum_of_its_five_year_bands(self) -> None:
        group = _annual(age="g65+")[YEAR]["population"]
        bands = sum(_annual(age=code)[YEAR]["population"] for code in AGE_GROUPS["g65+"][1])
        self.assertAlmostEqual(group, bands, places=3)

    def test_complementary_groups_make_the_whole(self) -> None:
        whole = _annual()[YEAR]["population"]
        parts = sum(_annual(age=code)[YEAR]["population"] for code in ("g00-19", "g20-59", "g60+"))
        self.assertAlmostEqual(whole, parts, places=3)

    def test_share_is_taken_on_the_whole_territory(self) -> None:
        row = _annual(region="53", age="g65+")[YEAR]
        whole = _annual(region="53")[YEAR]["population"]
        self.assertAlmostEqual(row["share"], 100 * row["population"] / whole, places=6)

    def test_group_label_is_readable(self) -> None:
        overview = population_overview(repository, PopulationOverviewRequest(
            year=YEAR, start_year=YEAR, end_year=YEAR, age="g75+"))
        self.assertEqual(overview["context"]["age_label"], "75 ans et plus")

    def test_extraction_accepts_a_group(self) -> None:
        rows = population_extraction_rows(repository, PopulationExtractionRequest(
            start_year=YEAR, end_year=YEAR, region="99", age="g60+", sex="__all__",
            dimensions=["year"], measures=["population"]))
        self.assertAlmostEqual(rows[0]["population"], _annual(age="g60+")[YEAR]["population"], places=3)

    def test_unknown_age_is_refused(self) -> None:
        with self.assertRaises(ValueError):
            population_overview(repository, PopulationOverviewRequest(
                year=YEAR, start_year=YEAR, end_year=YEAR, age="g99+"))


if __name__ == "__main__":
    unittest.main()
