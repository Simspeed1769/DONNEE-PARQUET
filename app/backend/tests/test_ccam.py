"""La base Actes CCAM dit ce que l'ATIH publie, et rien de plus.

Ce que ces tests tiennent : le national se lit sur la table nationale (jamais
la somme des régions, que le masquage rend plus petite) ; les séjours et la
durée moyenne n'existent que pour un acte seul ; une part sans dénominateur
reste absente ; les filtres inconnus sont refusés.
"""
from __future__ import annotations

import unittest

from app.ccam import FRANCE, REGIONS, CcamOverviewRequest, ccam_metadata, ccam_overview, ccam_search
from app.main import repository

YEAR = 2025


def _overview(**kwargs):
    return ccam_overview(repository, CcamOverviewRequest(year=YEAR, **kwargs))


@unittest.skipUnless(repository.has_ccam, "base Actes CCAM absente")
class CcamTests(unittest.TestCase):
    def test_metadata_lists_years_regions_and_chapters(self) -> None:
        metadata = ccam_metadata(repository)
        self.assertIn(YEAR, metadata["years"])
        self.assertEqual(len(metadata["regions"]), 1 + len(REGIONS))
        self.assertGreater(len(metadata["chapters"]), 10)
        self.assertTrue(all(chapter["subchapters"] for chapter in metadata["chapters"]))

    def test_france_is_the_national_table_not_the_sum_of_regions(self) -> None:
        france = _overview()["annual"]
        national = repository.query(
            "SELECT SUM(nb_actes)::DOUBLE AS n FROM ccam WHERE niveau = 'national' AND annee = ?", [YEAR])[0]["n"]
        regions = sum(item["actes"] or 0 for item in _overview()["territories"])
        value = next(row["actes"] for row in france if row["year"] == YEAR)
        self.assertAlmostEqual(value, national)
        self.assertLess(regions, value, "le masquage rend la somme des régions plus petite")

    def test_chapters_partition_the_national_total(self) -> None:
        overview = _overview()
        total = next(row["actes"] for row in overview["annual"] if row["year"] == YEAR)
        self.assertAlmostEqual(sum(item["actes"] for item in overview["breakdown"]), total)

    def test_stays_and_length_only_for_a_single_act(self) -> None:
        chapter = ccam_metadata(repository)["chapters"][0]["label"]
        grouped = _overview(chapter=chapter)
        self.assertTrue(all(row["sejours"] is None and row["dms"] is None for row in grouped["annual"]))
        code = grouped["acts"][0]["code"]
        single = _overview(code=code)
        row = next(item for item in single["annual"] if item["year"] == YEAR)
        self.assertIsNotNone(row["sejours"])
        self.assertIsNotNone(row["dms"])
        self.assertEqual(single["context"]["kind"], "act")

    def test_subchapter_has_no_breakdown(self) -> None:
        chapter = ccam_metadata(repository)["chapters"][0]
        overview = _overview(chapter=chapter["label"], subchapter=chapter["subchapters"][0]["label"])
        self.assertEqual(overview["breakdown"], [])
        self.assertTrue(overview["acts"])

    def test_rate_per_inhabitant_uses_grouped_regions(self) -> None:
        if not repository.has_population:
            self.skipTest("base Population absente")
        overview = _overview()
        for item in overview["territories"]:
            self.assertIsNotNone(item["per_1000"], item["label"])
            self.assertGreater(item["per_1000"], 0)

    def test_region_reads_the_regional_table(self) -> None:
        overview = _overview(region="53")
        value = next(row["actes"] for row in overview["annual"] if row["year"] == YEAR)
        brittany = next(item["actes"] for item in _overview()["territories"] if item["code"] == "53")
        self.assertAlmostEqual(value, brittany)

    def test_unknown_filters_are_refused(self) -> None:
        for kwargs in ({"region": "94"}, {"chapter": "Inconnu"}, {"code": "XXXX999"}):
            with self.assertRaises(ValueError, msg=kwargs):
                _overview(**kwargs)
        with self.assertRaises(ValueError):
            ccam_overview(repository, CcamOverviewRequest(year=1999, region=FRANCE))

    def test_search_ignores_accents_and_case(self) -> None:
        accented = ccam_search(repository, "Échographie")
        plain = ccam_search(repository, "echographie")
        self.assertTrue(plain["acts"])
        self.assertEqual([row["code"] for row in accented["acts"]], [row["code"] for row in plain["acts"]])
        self.assertTrue(ccam_search(repository, "oeil")["chapters"], "« Oeil et annexes » se trouve sans ligature")

    def test_search_puts_a_matching_code_first(self) -> None:
        code = _overview()["acts"][0]["code"]
        self.assertEqual(ccam_search(repository, code.lower())["acts"][0]["code"], code)

    def test_search_treats_wildcards_as_text(self) -> None:
        # « % » trouve les libellés qui le portent (« FiO2 … 60% »), pas tous.
        self.assertTrue(all("%" in row["label"] for row in ccam_search(repository, "%")["acts"]))
        self.assertEqual(ccam_search(repository, "_")["acts"], [])
        self.assertEqual(ccam_search(repository, "   ")["acts"], [])


if __name__ == "__main__":
    unittest.main()
