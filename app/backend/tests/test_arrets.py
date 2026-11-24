"""La base Arrêts de travail.

Cinq choses à verrouiller :

1. **L'additivité annoncée est vraie** : sur chaque axe où une mesure est dite
   additive, les modalités redonnent le total publié ; là où elle ne l'est pas,
   elles ne le redonnent pas.
2. **Les chiffres sont ceux des classeurs ameli**, relevés à la main.
3. **L'étiquette d'année intervertie à la source est remise** : sans elle, le
   montant moyen d'AT-MP par département serait faux en 2016 et 2017.
4. **Une année non publiée est nulle**, jamais zéro.
5. **Un risque ou une population non publiés sont refusés**, pas devinés.
"""
from __future__ import annotations

import unittest

from fastapi import HTTPException

from app.arrets import (
    MEASURES,
    OVER_ONE_YEAR,
    ArretsOverviewRequest,
    arrets_metadata,
    arrets_overview,
)
from app.main import arrets_metadata_view, arrets_overview_view
from app.repository import repository


@unittest.skipUnless(repository.has_arrets, "base Arrêts de travail absente du poste")
class ArretsTests(unittest.TestCase):
    def overview(self, risk="maladie", population="ensemble"):
        return arrets_overview(repository, ArretsOverviewRequest(risk=risk, population=population))

    def test_additivity_is_what_the_metadata_says(self):
        for risk in ("maladie", "atmp", "maternite", "tpt"):
            result = self.overview(risk)
            at = result["years"].index(2024)
            for axis, block in result["axes"].items():
                for measure, spec in MEASURES.items():
                    total = block["total"][measure][at]
                    added = sum(item["values"][measure][at] or 0 for item in block["items"])
                    matches = abs(added - total) <= max(1e-6 * total, 1)
                    if axis in spec["additive_axes"]:
                        self.assertTrue(matches, (risk, axis, measure))
                    elif measure == "beneficiaires" and axis == "duree":
                        self.assertGreater(added, 1.05 * total, (risk, axis))

    def test_published_figures(self):
        result = self.overview()
        at = result["years"].index(2024)
        block = result["axes"]["duree"]
        self.assertAlmostEqual(block["total"]["montant"][at], 10884725041, delta=1)
        self.assertEqual(block["total"]["arrets"][at], 8072709)
        long = [item for item in block["items"] if item["code"] in OVER_ONE_YEAR]
        self.assertEqual(sum(item["values"]["arrets"][at] for item in long), 193919 + 86143)

    def test_swapped_year_labels_are_restored(self):
        result = self.overview("atmp")
        for year in (2015, 2016, 2017, 2018):
            at = result["years"].index(year)
            for item in result["axes"]["departement"]["items"]:
                values = {key: item["values"][key][at] for key in MEASURES}
                if values["montant_jour"] and values["jours"]:
                    self.assertAlmostEqual(values["montant"] / values["jours"], values["montant_jour"], delta=0.02,
                                           msg=f"{item['label']} {year}")

    def test_unpublished_year_is_null_not_zero(self):
        result = self.overview()
        self.assertIsNone(result["axes"]["duree"]["total"]["montant"][result["years"].index(2009)])
        self.assertIsNone(result["axes"]["naf"]["total"]["montant"][result["years"].index(2013)])

    def test_sex_never_reaches_unpublished_axes(self):
        self.assertEqual(set(self.overview(population="femmes")["axes"]), {"duree", "age"})
        self.assertEqual(self.overview("atmp")["sexes"], [])

    def test_unknown_scopes_are_refused(self):
        for payload in ({"risk": "inconnu"}, {"risk": "atmp", "population": "femmes"}):
            with self.assertRaises(ValueError):
                arrets_overview(repository, ArretsOverviewRequest(**payload))

    def test_routes(self):
        self.assertEqual(arrets_metadata_view(), arrets_metadata(repository))
        self.assertEqual(arrets_overview_view(ArretsOverviewRequest(risk="tpt"))["context"]["risk"], "tpt")
        with self.assertRaises(HTTPException) as refused:
            arrets_overview_view(ArretsOverviewRequest(risk="xx"))
        self.assertEqual(refused.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
