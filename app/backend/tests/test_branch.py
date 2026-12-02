"""Frais de soins et prévoyance : un découpage exact de DAMIR, et des libellés
de grands postes lisibles sans changer leur valeur."""
import unittest

from app.analysis import ExtractionRequest, _mapped_label, extraction_preview
from app.explore import ExploreRequest, _measure_availability
from app.modalites import GRAND_POSTE_LABELS, PREVOYANCE_GRAND_POSTES
from app.repository import REGIONS, repository


def _total(**filters) -> float:
    rows = extraction_preview(repository, ExtractionRequest(
        start_year=2024, end_year=2024, dimensions=["year"], measures=["reimbursed"], **filters), REGIONS)["rows"]
    return sum(row["reimbursed"] or 0.0 for row in rows)


class BranchTests(unittest.TestCase):
    def test_soins_and_prevoyance_partition_damir(self):
        everything = _total()
        soins = _total(branch="soins")
        prevoyance = _total(branch="prevoyance")
        self.assertGreater(soins, 0)
        self.assertGreater(prevoyance, 0)
        self.assertAlmostEqual(soins + prevoyance, everything, delta=abs(everything) * 1e-9)

    def test_prevoyance_is_its_grand_posts(self):
        by_post = sum(_total(grand_post=post) for post in PREVOYANCE_GRAND_POSTES)
        self.assertAlmostEqual(_total(branch="prevoyance"), by_post, delta=abs(by_post) * 1e-9)

    def test_a_chosen_grand_post_overrides_the_branch(self):
        # Une série « IJ » dans un écran « frais de soins » n'est pas vide.
        self.assertAlmostEqual(_total(branch="soins", grand_post="Indemnités Journalières"),
                               _total(grand_post="Indemnités Journalières"), delta=1e-3)

    def test_metadata_lists_the_grand_posts_of_each_branch(self):
        branches = {item["key"]: item for item in repository.metadata()["branches"]}
        self.assertEqual(set(branches["prevoyance"]["grand_posts"]), set(PREVOYANCE_GRAND_POSTES))
        self.assertIn("Pharmacie", branches["soins"]["grand_posts"])

    def test_prevoyance_has_no_base_measures(self):
        reasons = _measure_availability(ExploreRequest(start_year=2024, end_year=2024, branch="prevoyance"))
        self.assertIsNotNone(reasons["copayment"])
        self.assertIsNotNone(reasons["effective_rate"])
        self.assertIsNone(reasons["reimbursed"])
        self.assertIsNone(_measure_availability(ExploreRequest(start_year=2024, end_year=2024, branch="soins"))["copayment"])

    def test_grand_post_labels_change_display_only(self):
        self.assertEqual(_mapped_label("grand_post", "HP", REGIONS), GRAND_POSTE_LABELS["HP"])
        self.assertEqual(_mapped_label("grand_post", "Pharmacie", REGIONS), "Pharmacie")
        meta = repository.metadata()
        self.assertIn("HP", meta["grand_posts"])
        self.assertEqual(meta["grand_post_labels"]["HP"], GRAND_POSTE_LABELS["HP"])
        # Le filtre garde la valeur de la nomenclature.
        self.assertGreater(_total(grand_post="HP"), 0)


if __name__ == "__main__":
    unittest.main()
