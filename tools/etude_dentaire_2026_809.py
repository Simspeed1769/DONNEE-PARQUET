"""Décret n° 2026-809 : ce que coûte un ticket modérateur dentaire relevé.

Hors runtime. Lit `data/cube_tarif.parquet` et `data/population/population.parquet`,
écrit un classeur dont chaque résultat est une formule vivante. À recalculer dans
Excel après génération (openpyxl n'écrit pas les valeurs).

    app/backend/.venv/Scripts/python.exe tools/etude_dentaire_2026_809.py
"""
from __future__ import annotations

from pathlib import Path

import duckdb
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

ROOT = Path(__file__).resolve().parents[1]
TARIF = (ROOT / "data" / "cube_tarif.parquet").as_posix()
POPULATION = (ROOT / "data" / "population" / "population.parquet").as_posix()
TRANSCO = (ROOT / "data" / "prs_nat_transco.csv").as_posix()
OUT = ROOT / "livrables" / "chantier2_dentaire" / "Dentaire_decret_2026-809_calcul.xlsx"

#: Actes de chirurgien-dentiste rangés hors du grand poste Dentaire (codes nés fin 2023).
CD = "(1325, 1353, 1354, 1454, 1455, 1456, 1457, 1460, 1467)"
con = duckdb.connect()
con.execute(f"""CREATE TABLE t AS SELECT CAST(PRS_NAT AS INT) p, libelle l, grand_poste g, poste po, sous_poste sp
    FROM read_csv('{TRANSCO}', delim=';', header=true, all_varchar=true)""")
# rem_typ 0 et 1 : la prestation de référence. Les forfaits et parts C2S sont à part.
con.execute(f"""CREATE TABLE d AS SELECT soi_ann, rem_tau, c2s, mtm, age, sexe, region, exo, bse_ref, rem_ref,
    prs_nat IN {CD} AS cd, l LIKE '%RAC 0%' AS rac0,
    CASE WHEN prs_nat = 1353 THEN 'Radiographies'
         WHEN prs_nat IN (1325, 1354) THEN 'Chirurgie (extractions…)'
         WHEN prs_nat IN {CD} THEN 'Consultations'
         WHEN prs_nat = 1453 THEN 'Prophylaxie (détartrage…)'
         WHEN prs_nat = 1470 THEN 'Endodontie (dévitalisation)'
         WHEN sp = 'Dentaire Inlay Onlay' THEN 'Inlays, onlays'
         WHEN po = 'Dentaire Protheses' THEN 'Prothèses'
         WHEN po = 'Dentaire Orthodontie' THEN 'Orthodontie'
         WHEN po = 'Dentaire Implantologie' THEN 'Implantologie'
         WHEN po = 'Dentaire Parodontologie' THEN 'Parodontologie'
         ELSE 'Soins conservateurs (caries…)' END AS f
    FROM '{TARIF}' JOIN t ON p = prs_nat
    WHERE rem_typ IN (0, 1) AND (g = 'Dentaire' OR prs_nat IN {CD})""")


def rows(sql: str) -> list[tuple]:
    return con.execute(sql).fetchall()


HEAD, FILL = Font(bold=True, color="FFFFFF"), PatternFill(fill_type="solid", fgColor="5B0C02")
INPUT, KEY = PatternFill(fill_type="solid", fgColor="FFF4CC"), PatternFill(fill_type="solid", fgColor="FBE3E4")
WRAP = Alignment(wrap_text=True, vertical="top")
D1, P1 = "#,##0.0", "0.0%"
wb = Workbook()
wb.remove(wb.active)


def sheet(name: str, title: str, widths: list[int]):
    ws = wb.create_sheet(name)
    ws["A1"] = title
    ws["A1"].font = Font(bold=True, size=14)
    for index, width in enumerate(widths):
        ws.column_dimensions["ABCDEFGHIJ"[index]].width = width
    ws.sheet_view.showGridLines = False
    return ws


def header(ws, row: int, labels: list[str]) -> None:
    for column, label in enumerate(labels, 1):
        cell = ws.cell(row, column, label)
        cell.font, cell.fill, cell.alignment = HEAD, FILL, WRAP


def put(ws, ref: str, value, fmt: str | None = None, fill=None) -> None:
    ws[ref] = value
    if fmt:
        ws[ref].number_format = fmt
    if fill:
        ws[ref].fill = fill
        ws[ref].font = Font(bold=True)


# ---------------------------------------------------------------- lisez-moi
read = sheet("Lisez-moi", "Décret n° 2026-809 : le calcul dentaire", [120])
for row, text in enumerate([
    "Source : Open DAMIR, cube_tarif. Périmètre : actes dentaires remboursés à 60 %, prestation de référence, tous régimes.",
    "Pourquoi 60 % : c'est le taux de droit commun depuis octobre 2023. Une ligne à 60 % est touchée par un relèvement ; "
    "une ligne à 100 % (ALD, maternité, prévention) ne l'est pas.",
    "Effet = base de remboursement × hausse du ticket modérateur, à comportements inchangés.",
    "Cellules jaunes : à modifier, tout se recalcule.",
    "Non couvert : renoncement ou anticipation de soins, assurés sans complémentaire, taux définitif (non trouvé publié au 25/11/2026).",
    "Le texte du décret n'a pas été lu sur Légifrance : le périmètre exact (100 % santé, chirurgie) reste à vérifier.",
], 3):
    read[f"A{row}"] = text
    read[f"A{row}"].alignment = WRAP

# ---------------------------------------------------------------- données
data = sheet("Données", "Base de remboursement des lignes à 60 % (M€)", [64, 14, 14])
header(data, 3, ["Soins de l'année", "2024", "2025"])
LABELS = [
    ("Grand poste Dentaire", "SUM(bse_ref) FILTER (NOT cd)"),
    ("Consultations, radios et chirurgie de chirurgien-dentiste", "SUM(bse_ref) FILTER (cd)"),
    ("dont panier 100 % santé (libellés RAC 0)", "SUM(bse_ref) FILTER (rac0)"),
    ("dont bénéficiaires de la C2S", "SUM(bse_ref) FILTER (c2s = 1)"),
    ("dont 100 % santé et C2S à la fois", "SUM(bse_ref) FILTER (rac0 AND c2s = 1)"),
    ("dont régime local d'Alsace-Moselle", "SUM(bse_ref) FILTER (mtm = 2)"),
    ("dont Alsace-Moselle et C2S à la fois", "SUM(bse_ref) FILTER (mtm = 2 AND c2s = 1)"),
    ("dont prévention bucco-dentaire (motif 82)", "SUM(bse_ref) FILTER (exo = 82)"),
    ("Remboursé par l'Assurance maladie sur ces lignes", "SUM(rem_ref)"),
]
for column, year in (("B", 2024), ("C", 2025)):
    values = rows(f"SELECT {', '.join(sql for _, sql in LABELS)} FROM d WHERE rem_tau = 60 AND soi_ann = {year}")[0]
    for index, value in enumerate(values):
        put(data, f"{column}{4 + index}", (value or 0) / 1e6, D1)
for index, (label, _) in enumerate(LABELS):
    data[f"A{4 + index}"] = label
data["A14"] = "Contrôle : remboursé ÷ base (doit valoir 60 %)"
put(data, "B14", "=B12/(B4+B5)", P1)
put(data, "C14", "=C12/(C4+C5)", P1)

# ---------------------------------------------------------------- calcul
calc = sheet("Calcul", "Ce qu'un ticket modérateur relevé transfère", [74, 16, 16, 16, 70])
header(calc, 3, ["Paramètre", "Valeur", "", "", "D'où vient la valeur"])
calc["A4"] = "Hausse du ticket modérateur (points)"
put(calc, "B4", 0.10, P1, INPUT)
calc["E4"] = "40 % → 50 % : cible annoncée. Le décret permet 50 à 60 % ; taux définitif non trouvé publié au 25/11/2026"
calc["A5"] = "Croissance annuelle de la base"
put(calc, "B5", "=(Données!C4+Données!C5)/(Données!B4+Données!B5)-1", P1, INPUT)
calc["E5"] = "Soins 2024 → 2025, 2025 encore incomplète : sans doute un peu trop basse"
header(calc, 7, ["Transfert, M€", "Volumes 2024", "Volumes 2025", "Projeté 2027", "Lecture"])
SCOPES = [
    ("Périmètre complet : toute ligne à 60 %", "{s}4+{s}5", "Consultations, radios et chirurgie de dentiste comprises"),
    ("… hors 100 % santé", "{s}4+{s}5-{s}6", "Si la part de l'Assurance maladie y est maintenue"),
    ("… hors C2S", "{s}4+{s}5-{s}7", "La C2S paie le ticket modérateur, pas les contrats responsables"),
    ("… hors 100 % santé et hors C2S", "{s}4+{s}5-{s}6-{s}7+{s}8", "Le périmètre le plus étroit"),
    ("Grand poste Dentaire seul", "{s}4", "Le premier calcul du 25/11/2026 : il oubliait les codes de consultation, radio et chirurgie"),
]
for index, (label, formula, reading) in enumerate(SCOPES):
    row = 8 + index
    calc[f"A{row}"], calc[f"E{row}"] = label, reading
    for column in "BC":
        put(calc, f"{column}{row}", f"=$B$4*({formula.replace('{s}', 'Données!' + column)})", D1, KEY if index == 0 else None)
    put(calc, f"D{row}", f"=C{row}*(1+$B$5)^2", D1)
header(calc, 14, ["Comparaisons", "Valeur", "", "", "Lecture"])
calc["A15"] = "Chiffrage de la Mutualité française (M€), sans hypothèse publiée"
put(calc, "B15", 510, D1, INPUT)
calc["A16"] = "Périmètre complet, +20 points, volumes 2024 (M€)"
put(calc, "B16", "=0.2*(Données!B4+Données!B5)", D1)
calc["E16"] = "Deux fois 510 M€ environ : le chiffre cité correspond à +10 points"
calc["A17"] = "Écart entre notre périmètre complet 2024 et 510 M€"
put(calc, "B17", "=B8/B15-1", P1)
calc["A18"] = "Reste aux contrats : complet − C2S − Alsace-Moselle (M€, volumes 2024)"
put(calc, "B18", "=$B$4*(Données!B4+Données!B5-Données!B7-Données!B9+Données!B10)", D1, KEY)
calc["E18"] = "Borne basse : on retire toute la part du régime local, qui ne paie qu'une partie du ticket modérateur"
calc["A19"] = "Périmètre complet ÷ prestations dentaires des complémentaires (6 403 M€)"
put(calc, "B19", "=B8/6403", P1)
calc["E19"] = "6 403 M€ : chiffre de la diapo reçue, attribué à la DREES 2024, non revérifié ici"

# ---------------------------------------------------------------- familles
fam = sheet("Familles", "D'où vient le transfert (soins 2024)", [42, 18, 18, 12, 20])
header(fam, 3, ["Famille d'actes", "Base à 60 % (M€)", "Transfert (M€)", "Part", "dont base 100 % santé (M€)"])
families = rows("""SELECT f, SUM(bse_ref) / 1e6, SUM(bse_ref) FILTER (rac0) / 1e6 FROM d
    WHERE rem_tau = 60 AND soi_ann = 2024 GROUP BY 1 ORDER BY 2 DESC""")
last = 3 + len(families)
for row, (family, base, zero) in enumerate(families, 4):
    fam[f"A{row}"] = family
    put(fam, f"B{row}", base, D1)
    put(fam, f"C{row}", f"=B{row}*Calcul!$B$4", D1)
    put(fam, f"D{row}", f"=C{row}/C${last + 1}", P1)
    put(fam, f"E{row}", zero or 0, D1)
fam[f"A{last + 1}"] = "Total"
put(fam, f"B{last + 1}", f"=SUM(B4:B{last})", D1, KEY)
put(fam, f"C{last + 1}", f"=SUM(C4:C{last})", D1, KEY)

# ---------------------------------------------------------------- répartition
AGE = {0: "0-19 ans", 20: "20-29 ans", 30: "30-39 ans", 40: "40-49 ans", 50: "50-59 ans", 60: "60-69 ans", 70: "70-79 ans",
       80: "80 ans et plus"}
REGION = {11: "Île-de-France", 24: "Centre-Val de Loire", 27: "Bourgogne-Franche-Comté", 28: "Normandie", 32: "Hauts-de-France",
          44: "Grand Est", 52: "Pays de la Loire", 53: "Bretagne", 75: "Nouvelle-Aquitaine", 76: "Occitanie",
          84: "Auvergne-Rhône-Alpes", 93: "Paca et Corse", 5: "Outre-mer"}
rep = sheet("Répartition", "Qui et où (soins 2024, périmètre complet)", [30, 18, 16, 16, 16])


def block(top: int, title: str, key: str, labels: dict[int, str], population: dict[int, int]) -> int:
    header(rep, top, [title, "Base à 60 % (M€)", "Transfert (M€)", "Population 2024", "€ par habitant"])
    codes = ",".join(map(str, labels))
    found = rows(f"""SELECT {key}, SUM(bse_ref) / 1e6 FROM d WHERE rem_tau = 60 AND soi_ann = 2024 AND {key} IN ({codes})
        GROUP BY 1 ORDER BY {'1' if key == 'age' else '2 DESC'}""")
    for row, (code, base) in enumerate(found, top + 1):
        rep[f"A{row}"] = labels[code]
        put(rep, f"B{row}", base, D1)
        put(rep, f"C{row}", f"=B{row}*Calcul!$B$4", D1)
        put(rep, f"D{row}", population[code], "#,##0")
        put(rep, f"E{row}", f"=C{row}*1000000/D{row}", "0.00")
    return top + len(found) + 2


by_age = dict(rows(f"SELECT age_decennal, SUM(population) FROM '{POPULATION}' WHERE annee = 2024 GROUP BY 1"))
by_sex = {1 if sex == "Hommes" else 2: n for sex, n in rows(f"SELECT sexe, SUM(population) FROM '{POPULATION}' WHERE annee = 2024 GROUP BY 1")}
by_region: dict[int, int] = {}
for code, n in rows(f"SELECT region, SUM(population) FROM '{POPULATION}' WHERE annee = 2024 GROUP BY 1"):
    target = 5 if code in ("01", "02", "03", "04", "06") else 93 if code == "94" else int(code)
    by_region[target] = by_region.get(target, 0) + n
row = block(3, "Âge", "age", AGE, by_age)
row = block(row, "Sexe", "sexe", {1: "Hommes", 2: "Femmes"}, by_sex)
row = block(row, "Région du bénéficiaire", "region", REGION, by_region)
rep[f"A{row}"] = ("Par habitant, et non par assuré. Ces écarts décrivent des territoires et des classes d'âge, jamais des individus.")

# ---------------------------------------------------------------- contrôles
ctl = sheet("Contrôles", "La réforme d'octobre 2023 (70 % → 60 %) comme point de comparaison", [80, 16, 60])
base, refunded = rows("SELECT SUM(bse_ref) / 1e6, SUM(rem_ref) / 1e6 FROM d WHERE NOT cd AND soi_ann = 2024 AND rem_tau = 60")[0]
for line, label, value in ((3, "Grand poste Dentaire, base à 60 % en 2024 (M€)", base), (4, "Remboursé sur cette base (M€)", refunded)):
    ctl[f"A{line}"] = label
    put(ctl, f"B{line}", value, D1)
ctl["A5"] = "Remboursé si le taux était resté à 70 % (M€)"
put(ctl, "B5", "=B3*0.7", D1)
ctl["A6"] = "Effet des 10 points de 2023, grand poste Dentaire seul, volumes 2024 (M€)"
put(ctl, "B6", "=B5-B4", D1, KEY)
ctl["A7"] = "Effet des 10 points de 2023, périmètre complet, volumes 2024 (M€)"
put(ctl, "B7", "=B6+0.1*Données!B5", D1, KEY)
ctl["A8"] = "Chiffrage avancé en 2023 (question écrite n° 9527), M€"
put(ctl, "B8", 500, D1, INPUT)
ctl["A9"] = "Écart du grand poste Dentaire seul"
put(ctl, "B9", "=B6/B8-1", P1)
ctl["A10"] = "Écart du périmètre complet"
put(ctl, "B10", "=B7/B8-1", P1)
ctl["C10"] = "Indice, pas preuve : le chiffrage de 2023 n'est pas détaillé et nos volumes sont ceux de 2024"
ctl["A11"] = "Base du grand poste Dentaire à 70 % en 2022 (M€), pour mémoire"
put(ctl, "B11", rows("SELECT SUM(bse_ref) / 1e6 FROM d WHERE NOT cd AND soi_ann = 2022 AND rem_tau = 70")[0][0], D1)
ctl["A12"] = "Codes de consultation, radio et chirurgie de dentiste : nés fin 2023, donc sans comparaison avant/après possible."
ctl["A13"] = "Contrôle : familles − périmètre complet (doit valoir 0)"
put(ctl, "B13", f"=Familles!B{last + 1}-Données!B4-Données!B5", "0.000")

# ---------------------------------------------------------------- sources
src = sheet("Sources", "Sources", [66, 100])
header(src, 3, ["Source", "Adresse"])
for line, (label, where) in enumerate([
    ("Open DAMIR, soins 2022-2025", "data/cube_tarif.parquet"),
    ("Population 2024, Insee", "data/population/population.parquet"),
    ("Question écrite n° 18417 (29/09/2026) : 510 M€, Mutualité française", "https://questions.assemblee-nationale.fr/q17/17-18417QE.htm"),
    ("Question écrite n° 18871 (13/10/2026) : 1,4 à 1,5 Md€ pour l'ensemble, Unocam", "https://questions.assemblee-nationale.fr/q17/17-18871QE.htm"),
    ("Question écrite n° 9527 (2023) : 500 M€ pour 70 % → 60 %", "https://questions.assemblee-nationale.fr/q16/16-9527QE.htm"),
    ("Selectra (23/10/2026) : taux non publié", "https://selectra.info/assurance/actualites/marche/dentaire-2027-taux-uncam-delai-22-octobre"),
    ("PRO BTP (04/11/2026) : taux définitif à arrêter", "https://www.probtp.com/particuliers/conseils/sante/soins-dentaires-comment-rester-bien-rembourse-en-2027.html"),
    ("Caducee.net (09/09/2026) : les quatre décrets, les exclusions", "https://www.caducee.net/actualite-medicale/16954/deremboursements-en-2027-les-nouvelles-bornes-sont-fixees-les-taux-restent-a-decider.html"),
    ("Inizys (après le 18/11/2026) : calendrier, contrats responsables", "https://www.inizys-mutuelle.fr/complementaire-sante-2027-ticket-moderateur-taxe/"),
], 4):
    src[f"A{line}"], src[f"B{line}"] = label, where

OUT.parent.mkdir(parents=True, exist_ok=True)
wb.save(OUT)
print(OUT)
