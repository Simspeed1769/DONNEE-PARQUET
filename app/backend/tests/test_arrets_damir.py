"""Motifs et prescripteurs : les IJ dans DAMIR, sur un cube factice.

Le vrai cube n'est pas versionné. Le factice porte exactement les colonnes que
`Cube/construire_cube.py` écrit, et des montants dont les sommes se vérifient de
tête.

1. **Chaque facette redonne le total** : rien ne se perd dans les GROUPING SETS,
   y compris une modalité nulle.
2. **Seules les indemnités journalières comptent** : une pension d'invalidité,
   présente dans le cube, reste dehors.
3. **Les filtres se croisent**, motif, ancienneté, sexe — ce que les séries
   ameli ne permettent pas.
4. **Un motif nul n'est pas une ALD**, et ne disparaît pas de « hors ALD ».
5. **L'ancienneté est refusée hors maladie**, où la nomenclature ne la dit pas.
"""
from __future__ import annotations

import unittest

import duckdb

from app.arrets_damir import FACETS, IjOverviewRequest, ij_metadata, ij_overview

COLUMNS = ("soi_ann", "flx_ann", "soi_moi", "prs_nat", "asu_nat", "exo", "age", "sexe",
           "org_reg", "dest", "psp_cat", "psp_spe", "rem", "qte")
ROWS = [
    # soins, règlement, mois, prestation, assurance, motif, âge, sexe, caisse, destinataire, cat., spé., €, jours
    (2023, 2023, 1, 6111, 10, 30, 40, 1, 11, 11, 1, 1, 1000.0, 30.0),
    (2023, 2024, 2, 6112, 10, 42, 50, 2, 11, 33, 1, 33, 2000.0, 60.0),
    (2024, 2024, 2, 6112, 10, 30, 50, 2, 84, 33, 99, 99, 4000.0, 120.0),
    (2024, 2024, 3, 6112, 10, None, 50, 1, 99, 11, 1, 1, 500.0, 15.0),
    (2024, 2024, 3, 6115, 40, 30, 30, 1, 84, 11, 1, 1, 900.0, 20.0),
    (2024, 2024, 3, 7111, 10, 30, 50, 1, 84, 11, 1, 1, 70000.0, 1.0),   # pension : hors IJ
]


class FakeRepo:
    has_ij_damir = True

    def __init__(self) -> None:
        self.connection = duckdb.connect(database=":memory:")
        types = ", ".join(f"{name} {'DOUBLE' if name in ('rem', 'qte') else 'BIGINT'}" for name in COLUMNS)
        self.connection.execute(f"CREATE TABLE ij_damir ({types})")
        self.connection.executemany(f"INSERT INTO ij_damir VALUES ({', '.join('?' for _ in COLUMNS)})", ROWS)
        self.connection.execute("CREATE TABLE transco (prs_nat BIGINT, libelle VARCHAR, grand_poste VARCHAR)")
        self.connection.executemany("INSERT INTO transco VALUES (?, ?, ?)", [
            (6111, "IJ NORMALES -3 MOIS", "Indemnités Journalières"),
            (6112, "IJ NORMALES +3MOIS", "Indemnités Journalières"),
            (6115, "IJ MAJOREES -3MOIS", "Indemnités Journalières"),
            (7111, "PENSION INVALIDITE", "Invalidité, Décès & Rentes"),
        ])

    def query(self, sql, params=None):
        cursor = self.connection.execute(sql, params or [])
        names = [column[0] for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor.fetchall()]


class IjDamirTests(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = FakeRepo()

    def overview(self, **payload):
        return ij_overview(self.repo, IjOverviewRequest(**payload))

    def test_every_facet_adds_up_to_the_total(self):
        result = self.overview()
        self.assertEqual(result["years"], [2023, 2024])
        self.assertEqual(result["total"]["rem"], [3000.0, 4500.0])
        for key in FACETS:
            for index, total in enumerate(result["total"]["rem"]):
                added = sum(item["values"]["rem"][index] or 0 for item in result["facets"][key]["items"])
                self.assertEqual(added, total, (key, index))
        self.assertEqual(sum(row["rem"] for row in result["months"]), 7500.0)

    def test_pension_stays_out_and_risks_are_separate(self):
        self.assertEqual(self.overview(risk="atmp")["total"]["rem"], [None, 900.0])
        self.assertNotIn("7111", [item["code"] for item in self.overview()["facets"]["service"]["items"]])

    def test_filters_cross(self):
        self.assertEqual(self.overview(stage="long", sex=2)["total"]["rem"], [2000.0, 4000.0])
        self.assertEqual(self.overview(motive_group="ald")["total"]["rem"], [2000.0, None])

    def test_null_motive_is_kept_outside_ald(self):
        self.assertEqual(self.overview(motive_group="other")["total"]["rem"], [1000.0, 4500.0])
        motives = {item["code"]: item for item in self.overview()["facets"]["motive"]["items"]}
        self.assertEqual(motives["nul"]["label"], "Non renseigné")
        self.assertTrue(motives["nul"]["unknown"])

    def test_payment_basis_moves_the_year_and_drops_months(self):
        result = self.overview(basis="payment")
        self.assertEqual(result["total"]["rem"], [1000.0, 6500.0])
        self.assertEqual(result["months"], [])

    def test_refusals(self):
        for payload in ({"risk": "xx"}, {"risk": "atmp", "stage": "long"}, {"basis": "xx"}, {"motive_group": "xx"}):
            with self.assertRaises(ValueError):
                self.overview(**payload)

    def test_absent_cube_is_refused_not_invented(self):
        self.repo.has_ij_damir = False
        with self.assertRaises(ValueError):
            ij_metadata(self.repo)


if __name__ == "__main__":
    unittest.main()
