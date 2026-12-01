"""Le filtre « ALD exonérante » n'est que le regroupement des motifs 41 à 46.

Le cube des règlements n'a que ce regroupement : une sélection de motifs qui
lui équivaut s'y traduit exactement, toute autre est refusée.
"""
from __future__ import annotations

import unittest

from app.analysis import FilterPayload, cube_where, motives_as_ald

UNIVERSE = frozenset({0, 10, 20, 41, 42, 43, 44, 45, 46, 62, 99})


class MotivesAsAldTests(unittest.TestCase):
    def test_equivalences(self):
        self.assertEqual(motives_as_ald([41, 42, 43, 44, 45, 46], UNIVERSE), 1)
        self.assertEqual(motives_as_ald([0, 10, 20, 62, 99], UNIVERSE), 0)
        self.assertIsNone(motives_as_ald([41, 42], UNIVERSE))
        self.assertIsNone(motives_as_ald([0, 10], UNIVERSE))

    def test_settlement_cube_translation(self):
        payload = FilterPayload(start_year=2024, end_year=2024, motives=[41, 42, 43, 44, 45, 46])
        where, params = cube_where(payload, available=frozenset({"ald"}), motive_universe=UNIVERSE)
        self.assertIn("c.ald = ?", where)
        self.assertEqual(params[-1], 1)
        with self.assertRaises(ValueError):
            cube_where(FilterPayload(start_year=2024, end_year=2024, motives=[41]),
                       available=frozenset({"ald"}), motive_universe=UNIVERSE)
        # Sur le cube principal, le motif reste le motif.
        where, _ = cube_where(payload, available=frozenset({"ald", "exo"}))
        self.assertIn("c.exo IN", where)
