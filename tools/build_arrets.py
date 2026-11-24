"""Convertit les séries « Indemnités journalières » d'ameli en Parquet long.

Source : 22 des 24 classeurs de la rubrique « Indemnités journalières » des
données ouvertes de l'Assurance maladie, déposés dans `data/source/ij_ameli/`.
Les deux séries d'arrêts dérogatoires Covid (2020-2023) restent dehors : elles
sont closes, et les autres séries les excluent déjà.

Ce que le script produit — `data/arrets/arrets.parquet`, une ligne par
risque × population × axe × modalité × année, avec six mesures publiées.

Quatre décisions :

1. **Les axes ne se croisent pas.** Ameli publie la durée, l'âge, la région, le
   département et le secteur dans des classeurs séparés. Le fichier garde une
   colonne `axe` : aucune requête ne peut additionner deux axes par mégarde sans
   l'écrire.
2. **Le total publié est gardé, marqué `est_total`.** Les bénéficiaires ne
   s'additionnent pas — une personne a plusieurs arrêts — et leur total ne se
   recalcule donc pas.
3. **« NS », « ND » et « NC » deviennent NULL**, jamais zéro.
4. **Le contrôle est bloquant.** Arrêts, journées et montants doivent retrouver
   le total publié sur chaque axe ; les totaux d'un même risque doivent
   s'accorder d'un classeur à l'autre ; femmes et hommes doivent redonner
   l'ensemble, au sexe non renseigné près ; montant ÷ journées doit redonner le montant moyen publié.

    app/backend/.venv/Scripts/python.exe tools/build_arrets.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import duckdb
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "source" / "ij_ameli"
TARGET = ROOT / "data" / "arrets" / "arrets.parquet"
MANIFEST = ROOT / "data" / "arrets" / "arrets_build_manifest.json"

# Le début du nom de fichier, après la période, donne le risque ; l'ordre
# compte : le temps partiel thérapeutique commence aussi par « maladie ».
RISKS = (
    ("ij-maladie-temps-partiel-therapeutique", "tpt"),
    ("ij-maladie-hors-derogatoires", "maladie"),
    ("ij-accident-du-travail-maladie-professionnelle", "atmp"),
    ("ij-maternite-adoption", "maternite"),
)
AXES = (
    ("selon-duree-arret", "duree"), ("selon-age", "age"),
    ("selon-departement", "departement"), ("selon-region", "region"),
    ("selon-code-naf-employeur", "naf"),
)
EXCLUDED = "covid-19"

MEASURES = {
    "tous Nb arr": "arrets", "tous Nb jour": "jours",
    "tous Nb bénéf": "beneficiaires", "tous Mnt": "montant",
    "tous Mnt moy": "montant_jour",
    "term Nb arr": "arrets_termines", "term Dur moy": "duree_moyenne",
}
# Publiée par âge seulement, et déductible : elle n'apporte rien de plus.
IGNORED = {"tous Nb arr moy"}
TOTALS = {"TOUTE_DUREE", "TOUT_AGE", "99", "999", "ZZ"}
ADDITIVE = ("arrets", "jours", "montant", "arrets_termines")
NOT_PUBLISHED = {"NS", "ND", "NC", "-", ""}

# Jusqu'en 2016, le sexe manque sur une petite part des arrêts maladie.
UNKNOWN_SEX = 0.003

COLUMNS = ("risque", "population", "axe", "code", "libelle", "ordre", "annee",
           "est_total", "arrets", "jours", "beneficiaires", "montant",
           "montant_jour", "arrets_termines", "duree_moyenne")


def identify(name: str) -> tuple[str, str, str]:
    stem = re.sub(r"^\d{4}-a-\d{4}_", "", name)
    risk = next((key for prefix, key in RISKS if stem.startswith(prefix)), None)
    axis = next((key for part, key in AXES if part in stem), None)
    if risk is None or axis is None:
        raise SystemExit(f"Classeur non reconnu : {name}")
    population = "femmes" if "-femmes_" in stem else "hommes" if "-hommes_" in stem else "ensemble"
    return risk, population, axis


def number(value, where: str) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if str(value).strip() in NOT_PUBLISHED:
        return None
    raise SystemExit(f"Valeur inattendue « {value} » dans {where}")


# Les feuilles dont l'en-tête a été remis dans l'ordre, pour le journal.
REORDERED: list[str] = []


def read_sheet(sheet, where: str) -> list[tuple[str, str, int, int, float | None]]:
    rows = [list(row) for row in sheet.iter_rows(values_only=True)]
    # L'en-tête est la ligne dont la deuxième cellule dit « Libellé ». La
    # chercher par ses années ferait prendre pour elle une ligne de données
    # dont les effectifs tombent entre 2000 et 2100.
    headers = [i for i, row in enumerate(rows) if len(row) > 1 and row[1] == "Libellé"]
    if len(headers) != 1:
        raise SystemExit(f"En-tête introuvable ou multiple : {where}")
    years = [(j, int(str(x).strip()[:4])) for j, x in enumerate(rows[headers[0]])
             if x is not None and re.fullmatch(r"20\d\d\*?", str(x).strip())]
    # Deux feuilles d'AT-MP portent « 2015, 2017, 2016, 2018 » (constaté le
    # 24/11/2026). Les valeurs, elles, sont dans l'ordre : lues à leur place,
    # elles redonnent les totaux des quatre autres classeurs et les moyennes
    # publiées. C'est l'étiquette qu'on remet, et `check` juge du résultat.
    labels = sorted(year for _, year in years)
    if labels != [year for _, year in years]:
        REORDERED.append(where)
        years = [(column, label) for (column, _), label in zip(years, labels)]
    if len(set(labels)) != len(labels):
        raise SystemExit(f"Année en double dans l'en-tête : {where}")
    found = []
    for order, row in enumerate(rows[headers[0] + 1:]):
        if row[0] is None or row[1] is None:
            continue
        code = str(row[0]).strip()
        for column, year in years:
            found.append((code, str(row[1]).strip(), order, year,
                          number(row[column], f"{where}, {code}, {year}")))
        if code in TOTALS:
            return found
    raise SystemExit(f"Ligne de total absente : {where}")


def collect() -> tuple[list[dict], list[str]]:
    cells: dict[tuple, dict] = {}
    files = sorted(p for p in SOURCE.glob("*.xlsx") if EXCLUDED not in p.name)
    if not files:
        raise SystemExit(f"Aucun classeur dans {SOURCE}")
    for path in files:
        risk, population, axis = identify(path.name)
        book = load_workbook(path, read_only=True, data_only=True)
        seen = set()
        for sheet in book.worksheets:
            prefix = sheet.title.split(",")[0].strip()
            if prefix in IGNORED or not prefix.startswith(("tous ", "term ")):
                continue
            if prefix not in MEASURES:
                raise SystemExit(f"Onglet inconnu « {sheet.title} » dans {path.name}")
            measure = MEASURES[prefix]
            seen.add(measure)
            for code, label, order, year, value in read_sheet(sheet, f"{path.name} / {sheet.title}"):
                key = (risk, population, axis, code, year)
                cell = cells.setdefault(key, {
                    "risque": risk, "population": population, "axe": axis, "code": code,
                    "libelle": label, "ordre": order, "annee": year,
                    "est_total": code in TOTALS,
                })
                cell[measure] = value
        if seen != set(MEASURES.values()):
            raise SystemExit(f"Mesures manquantes dans {path.name} : {set(MEASURES.values()) - seen}")
    return list(cells.values()), [p.name for p in files]


def check(rows: list[dict]) -> list[str]:
    """Rend la liste des écarts. Vide : le fichier peut être écrit."""
    problems: list[str] = []

    def close(left: float, right: float) -> bool:
        return abs(left - right) <= max(1e-6 * abs(right), 1.0)

    groups: dict[tuple, list[dict]] = {}
    for row in rows:
        groups.setdefault((row["risque"], row["population"], row["axe"], row["annee"]), []).append(row)
    totals = {}
    for key, members in groups.items():
        total = next((r for r in members if r["est_total"]), None)
        if total is None:
            problems.append(f"{key} : pas de total")
            continue
        totals[key] = total
        for measure in ADDITIVE:
            if total.get(measure) is None:
                continue
            added = sum(r.get(measure) or 0.0 for r in members if not r["est_total"])
            if not close(added, total[measure]):
                problems.append(f"{key} {measure} : somme {added:.2f}, total {total[measure]:.2f}")
    # Un même risque, une même année : les classeurs doivent dire le même total.
    for (risk, population, axis, year), total in totals.items():
        reference = totals.get((risk, population, "age", year))
        if reference is None:
            continue
        for measure in (*ADDITIVE, "beneficiaires"):
            left, right = total.get(measure), reference.get(measure)
            if left is not None and right is not None and not close(left, right):
                problems.append(f"{risk}/{population}/{year} {measure} : {axis} {left:.0f}, âge {right:.0f}")
    for (risk, population, axis, year), total in totals.items():
        if population != "femmes":
            continue
        men, both = totals.get((risk, "hommes", axis, year)), totals.get((risk, "ensemble", axis, year))
        for measure in (*ADDITIVE, "beneficiaires"):
            parts = (total.get(measure), men and men.get(measure), both and both.get(measure))
            if None in parts:
                continue
            gap = (parts[0] + parts[1]) / parts[2] - 1
            if not -UNKNOWN_SEX <= gap <= 1e-4:
                problems.append(f"{risk}/{axis}/{year} {measure} : femmes + hommes = ensemble {gap:+.2%}")
    for row in rows:
        mean, days, amount = row.get("montant_jour"), row.get("jours"), row.get("montant")
        if mean and days and amount is not None and abs(amount / days - mean) > 0.02:
            problems.append(f"{row['risque']}/{row['axe']}/{row['code']}/{row['annee']} : "
                            f"montant moyen publié {mean:.2f}, calculé {amount / days:.2f}")
    return problems


def write(rows: list[dict]) -> int:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    connection = duckdb.connect(database=":memory:")
    connection.execute(
        "CREATE TABLE arrets (risque VARCHAR, population VARCHAR, axe VARCHAR, code VARCHAR, "
        "libelle VARCHAR, ordre INTEGER, annee INTEGER, est_total BOOLEAN, arrets DOUBLE, "
        "jours DOUBLE, beneficiaires DOUBLE, montant DOUBLE, montant_jour DOUBLE, "
        "arrets_termines DOUBLE, duree_moyenne DOUBLE)")
    connection.executemany(
        f"INSERT INTO arrets VALUES ({', '.join('?' for _ in COLUMNS)})",
        [[row.get(column) for column in COLUMNS] for row in rows])
    staging = TARGET.with_suffix(".tmp.parquet")
    connection.execute(
        f"COPY (SELECT * FROM arrets ORDER BY risque, population, axe, ordre, annee) "
        f"TO '{staging.as_posix()}' (FORMAT PARQUET, COMPRESSION ZSTD)")
    staging.replace(TARGET)
    return len(rows)


def main() -> None:
    rows, files = collect()
    problems = check(rows)
    print(f"{len(files)} classeurs, {len(rows)} lignes lues")
    if problems:
        print(f"ARRET : {len(problems)} ecart(s), rien n'est ecrit.")
        for problem in problems[:25]:
            print("  " + problem)
        sys.exit(1)
    write(rows)
    years = sorted({row["annee"] for row in rows})
    MANIFEST.write_text(json.dumps({
        "source": "Assurance maladie, données ouvertes, rubrique Indemnités journalières",
        "fichiers": files, "lignes": len(rows), "annees": [years[0], years[-1]],
        "entetes_remis_dans_l_ordre": REORDERED,
        "controles": ["sommes = totaux publiés", "totaux identiques entre classeurs",
                      "femmes + hommes = ensemble", "montant / journées = montant moyen publié"],
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for where in REORDERED:
        print(f"  en-tete remis dans l'ordre : {where}")
    print(f"-> {TARGET.name} : {len(rows)} lignes, {TARGET.stat().st_size / 1e3:.0f} Ko, "
          f"{years[0]}-{years[-1]}")


if __name__ == "__main__":
    main()
