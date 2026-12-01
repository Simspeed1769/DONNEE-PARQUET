"""Simuler une réforme : le calcul retrouve le chiffrage dentaire.

1. **Le dentaire 2024 retombe sur le classeur** : base 5 232 M€ à 60 %, donc
   523 M€ pour dix points ; 432 M€ pour les seuls contrats.
2. **Les répartitions redonnent la base** : âge, sexe, région, type de soin.
3. **Un périmètre libre exige un grand poste**, et un périmètre inconnu est refusé.
"""
from __future__ import annotations

import unittest

from app.main import simulate_route
from app.repository import repository
from app.simulate import SimulationRequest, simulate


@unittest.skipUnless("tarif" in repository.detail_paths, "cube_tarif absent du poste")
class SimulateTests(unittest.TestCase):
    def test_dental_2024_matches_the_workbook(self):
        result = simulate(repository, SimulationRequest(year=2024))
        self.assertEqual(result["current_rate"], 60)
        self.assertAlmostEqual(result["base"] / 1e6, 5231.8, delta=0.5)
        self.assertAlmostEqual(result["base"] * 0.10 / 1e6, 523.2, delta=0.1)
        # Prix facturé = base + dépassement : 47 % du prix dentaire est au-delà du tarif.
        self.assertAlmostEqual(result["kept_overrun"] / 1e6, 4689.0, delta=1.0)
        contracts = simulate(repository, SimulationRequest(year=2024, contracts_only=True))
        self.assertAlmostEqual(contracts["kept_base"] * 0.10 / 1e6, 431.5, delta=0.1)
        without = simulate(repository, SimulationRequest(year=2024, exclude_zero_charge=True))
        self.assertAlmostEqual(without["kept_base"] * 0.10 / 1e6, 441.0, delta=0.1)

    def test_breakdowns_add_up(self):
        result = simulate(repository, SimulationRequest(year=2024, contracts_only=True))
        for key, rows in result["breakdowns"].items():
            self.assertAlmostEqual(sum(row["base"] for row in rows), result["kept_base"], delta=1.0, msg=key)

    def test_custom_and_refusals(self):
        result = simulate(repository, SimulationRequest(perimeter="custom", grand_post="Pharmacie", year=2024))
        self.assertIn(result["current_rate"], [item["rate"] for item in result["rates"]])
        self.assertLess(result["current_rate"], 100)
        for payload in (SimulationRequest(perimeter="custom"), SimulationRequest(perimeter="inconnu")):
            with self.assertRaises(Exception):
                simulate_route(payload)


if __name__ == "__main__":
    unittest.main()
