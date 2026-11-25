"""Chantier 3 : ce que la réforme des ALD non exonérantes enlève aux indemnités journalières.

Hors runtime. Lit `data/arrets/arrets.parquet` (séries ameli) et
`data/cube_arrets.parquet` (Open DAMIR), écrit un classeur dont **chaque résultat
est une formule** : on change un paramètre, tout suit.

    app/backend/.venv/Scripts/python.exe tools/etude_ald_non_exonerantes.py

Une seule valeur n'est pas une formule : `k2`, la pente de sortie entre 2 et
3 ans, résolue ici par dichotomie. La feuille Contrôles vérifie qu'elle redonne
la durée observée.
"""
from __future__ import annotations

import datetime as dt
import math
from pathlib import Path

import duckdb
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parents[1]
AMELI = (ROOT / "data" / "arrets" / "arrets.parquet").as_posix()
DAMIR = (ROOT / "data" / "cube_arrets.parquet").as_posix()
OUT = ROOT / "livrables" / "chantier3_ald" / "ALD_non_exonerantes_calcul.xlsx"

LONG = "(6110, 6112, 6114, 6116, 6118)"
ILLNESS = "asu_nat IN (10, 11, 12)"
con = duckdb.connect()


def rows(sql: str) -> list[tuple]:
    return con.execute(sql).fetchall()


# ---------------------------------------------------------------- mise en forme
TITLE, HEAD = Font(bold=True, size=14), Font(bold=True, color="FFFFFF")
FILL = PatternFill(fill_type="solid", fgColor="18243A")
INPUT = PatternFill(fill_type="solid", fgColor="FFF4CC")
KEY = PatternFill(fill_type="solid", fgColor="FBE3E4")
WRAP = Alignment(wrap_text=True, vertical="top")
M, P1, INT, D1 = '#,##0', '0.0%', '#,##0', '#,##0.0'

wb = Workbook()


def sheet(name: str, title: str, widths: list[int], note: str | None = None):
    ws = wb.create_sheet(name)
    ws["A1"] = title
    ws["A1"].font = TITLE
    if note:
        ws["A2"] = note
        ws["A2"].alignment = Alignment(wrap_text=False)
    for index, width in enumerate(widths):
        ws.column_dimensions["ABCDEFGHIJKL"[index]].width = width
    ws.sheet_view.showGridLines = False
    return ws


def header(ws, row: int, labels: list[str]) -> None:
    for column, label in enumerate(labels, 1):
        cell = ws.cell(row, column, label)
        cell.font, cell.fill, cell.alignment = HEAD, FILL, WRAP


def put(ws, ref: str, value, fmt: str | None = None, fill=None, bold: bool = False) -> None:
    ws[ref] = value
    if fmt:
        ws[ref].number_format = fmt
    if fill:
        ws[ref].fill = fill
    if bold:
        ws[ref].font = Font(bold=True)


wb.remove(wb.active)

# ---------------------------------------------------------------- 1. données
read = sheet("Lisez-moi", "Réforme des ALD non exonérantes : le calcul", [120])

data = sheet("Données", "Les données mesurées", [34, 16, 16, 16, 18, 18, 16])
put(data, "A3", "ameli, IJ maladie par durée d’arrêt (régime général hors indépendants, TPT compris, hors dérogatoires)", bold=True)
header(data, 4, ["Année et tranche", "Arrêts ayant au moins un jour dans l’année", "Arrêts terminés",
                 "Durée moyenne des arrêts terminés (j)", "Journées payées dans l’année", "Montant payé (€)", "€ par journée"])
ameli = {(int(r[0]), r[1]): r[2:] for r in rows(
    f"""SELECT annee, code, arrets, arrets_termines, duree_moyenne, jours, montant FROM '{AMELI}'
        WHERE risque = 'maladie' AND population = 'ensemble' AND axe = 'duree'""")}
line = 5
at: dict[tuple[int, str], int] = {}
for year in (2017, 2022, 2023, 2024):
    for code, label in (("366-731", "366 à 731 j"), ("732 et +", "732 j et plus"), ("TOUTE_DUREE", "Ensemble")):
        a = ameli[(year, code)]
        data.cell(line, 1, f"{year} · {label}")
        for column, value in enumerate(a, 2):
            data.cell(line, column, value).number_format = D1 if column == 4 else INT
        data.cell(line, 7, f"=F{line}/E{line}").number_format = "0.00"
        at[(year, code)] = line
        line += 1

line += 1
put(data, f"A{line}", "Open DAMIR, IJ maladie de plus de 3 mois, soins 2024, tous régimes (EXO_MTF)", bold=True)
line += 1
header(data, line, ["Motif d’exonération", "Montant (M€)", "Part", "Journées (M)"])
names = {30: "30 · Nature de prestation", 42: "42 · ALD liste, en rapport", 0: "0 · Sans objet", 41: "41 · ALD liste, sans rapport",
         44: "44 · ALD hors liste, en rapport", 43: "43 · ALD hors liste, sans rapport", 45: "45 · Polypathologie, sans rapport",
         46: "46 · Polypathologie, en rapport", 47: "47 · ALD NON EXONÉRANTE (L. 324-1)"}
motives = {int(r[0]): r[1:] for r in rows(
    f"""SELECT CASE WHEN exo IN (0,30,41,42,43,44,45,46,47) THEN exo ELSE -1 END, SUM(rem)/1e6, SUM(qte)/1e6
        FROM '{DAMIR}' WHERE soi_ann = 2024 AND {ILLNESS} AND prs_nat IN {LONG} GROUP BY 1""")}
first = line + 1
for code in (41, 42, 43, 44, 45, 46, 30, 0, 47, -1):
    line += 1
    data.cell(line, 1, names.get(code, "Autres motifs"))
    data.cell(line, 2, motives[code][0]).number_format = "#,##0.00"
    data.cell(line, 4, motives[code][1]).number_format = "#,##0.00"
last = line
for row in range(first, last + 1):
    data.cell(row, 3, f"=B{row}/B${last + 1}").number_format = P1
data.cell(last + 1, 1, "Total")
data.cell(last + 1, 2, f"=SUM(B{first}:B{last})").number_format = "#,##0.00"
data.cell(last + 2, 1, "dont ALD exonérantes (41 à 46)")
data.cell(last + 2, 2, f"=SUM(B{first}:B{first + 5})").number_format = "#,##0.00"
data.cell(last + 2, 3, f"=B{last + 2}/B{last + 1}").number_format = P1
damir_share = f"Données!C{last + 2}"
line = last + 4
put(data, f"A{line}", "La part hors ALD exonérante dans DAMIR, IJ de plus de 3 mois (6112), par année de soins", bold=True)
line += 1
header(data, line, ["Année", "Montant (M€)", "Part hors ALD exonérante", "€ par journée"])
for year, amount, share, unit in rows(
        f"""SELECT soi_ann, SUM(rem)/1e6, 1 - SUM(rem) FILTER (exo BETWEEN 41 AND 46)/SUM(rem), SUM(rem)/SUM(qte)
            FROM '{DAMIR}' WHERE {ILLNESS} AND prs_nat = 6112 AND soi_ann BETWEEN 2015 AND 2025 GROUP BY 1 ORDER BY 1"""):
    line += 1
    data.cell(line, 1, int(year))
    data.cell(line, 2, amount).number_format = M
    data.cell(line, 3, share).number_format = P1
    data.cell(line, 4, unit).number_format = "0.00"

# ---------------------------------------------------------------- 2. paramètres
par = sheet("Paramètres", "Les paramètres (cellules jaunes : à modifier)", [64, 16, 16, 16, 60])
header(par, 3, ["Paramètre", "Minimum Cnam", "Contrôle DAMIR", "Retenu (Cnam)", "D’où vient la valeur"])
par["A4"] = "Part des ALD non exonérantes dans les journées au-delà d’un an"
for ref, value in (("B4", "='Part non exonérante'!B28"), ("C4", 0.68), ("D4", 0.75)):
    put(par, ref, value, P1, INPUT)
par["E4"] = "Feuille « Part non exonérante ». Retenu : le rapport publié par la Cnam, qui compare les deux seuls groupes restants"
par["A5"] = "Scénario affiché (1 minimum Cnam, 2 contrôle DAMIR, 3 retenu)"
put(par, "B5", 3, "0", INPUT)
par["A6"] = "Part retenue"
put(par, "B6", "=CHOOSE(B5,B4,C4,D4)", P1, KEY, True)
par["A8"] = "Date d’effet, lecture large : arrêts commencés à partir de"
put(par, "B8", dt.date(2026, 4, 15), "dd/mm/yyyy", INPUT)
par["E8"] = "Arrêts qui franchissent 6 mois à partir du 15/10/2026 (décret, art. 3, d’après Sancy Avocats)"
par["A9"] = "Date d’effet, lecture stricte : arrêts commencés à partir de"
put(par, "B9", dt.date(2026, 10, 15), "dd/mm/yyyy", INPUT)
par["E9"] = "Arrêts prescrits à partir du 15/10/2026 ; droits déjà reconnus conservés"
par["A10"] = "Durée d’indemnisation après réforme (jours)"
put(par, "B10", 365, "0", INPUT)
par["E10"] = "Un an de date à date (R. 323-1, 2°, b), rapporté ici à 365 journées"
par["A12"] = "Croissance annuelle des journées"
put(par, "B12", 0.03, P1, INPUT)
par["E12"] = "Cour des comptes, mai 2024 : tendance longue des arrêts de plus de 6 mois (2012-2019)"
par["A13"] = "Prix de la journée, 2025"
put(par, "B13", 0.003, P1, INPUT)
par["E13"] = "DAMIR 6112 : 33,34 € en 2024, 33,45 € en 2025 (plafond abaissé à 1,4 Smic en avril 2025)"
par["A14"] = "Prix de la journée, 2026"
put(par, "B14", 0.021, P1, INPUT)
par["E14"] = "Annexe 5 PLFSS 2027 : effet prix 2027 de 2,4 %, supérieur d’un peu plus de 0,3 point à 2026"
par["A15"] = "Prix de la journée, 2027 et après"
put(par, "B15", 0.022, P1, INPUT)
par["E15"] = "Annexe 5 PLFSS 2027 : IJ maladie de plus de 3 mois"
par["A17"] = "Couverture du champ ameli par rapport à DAMIR tous régimes (2024)"
put(par, "B17", 0.91, P1, INPUT)
par["E17"] = "10 885 M€ ameli contre 11 921 M€ DAMIR ; sert seulement à l’extension tous régimes"
validation = DataValidation(type="list", formula1='"1,2,3"', allow_blank=False)
par.add_data_validation(validation)
validation.add("B5")

# ---------------------------------------------------------------- 3. part non exonérante
share = sheet("Part non exonérante", "Quelle part des arrêts de plus d’un an est en ALD non exonérante ?", [74, 18, 18, 18, 18])
share["A3"] = ("Sans ALD, la Sécurité sociale paie au plus 360 journées sur 3 ans. Au-delà d’un an d’arrêt continu, il ne reste donc "
               "que deux populations : ALD exonérantes et ALD non exonérantes.")
share["A3"].alignment = WRAP
share.row_dimensions[3].height = 34
put(share, "A5", "Méthode A · Open DAMIR : 1 − part des motifs 41 à 46, IJ de plus de 3 mois, 2024", bold=True)
put(share, "B5", f"=1-{damir_share}", P1, KEY, True)
share["A6"] = "Limite : au-delà de 3 mois et non d’un an. Les arrêts sans ALD y sont encore, les ALD exonérantes y pèsent peut-être moins."
put(share, "A8", "Méthode B · Cnam, cité par le Sénat : dépense non exonérante = le triple de l’exonérante (2023)", bold=True)
put(share, "B8", "=3/(3+1)", P1, KEY, True)
share["A9"] = "Limite : toutes durées confondues. Le Sénat écrit aussi « plus de 4 Md€ » pour l’ensemble, dont 3,17 Md€ non exonérants."
put(share, "A11", "Méthode C · Par les croissances 2017-2022 : ameli donne le total, la Cnam chaque composante", bold=True)
header(share, 12, ["", "Arrêts de 1 à 2 ans", "Arrêts de plus de 2 ans", "", ""])
L17a, L22a, L17b, L22b = at[(2017, "366-731")], at[(2022, "366-731")], at[(2017, "732 et +")], at[(2022, "732 et +")]
share["A13"] = "Croissance non exonérante (Cnam, cité par le Sénat)"
put(share, "B13", 0.312, P1, INPUT); put(share, "C13", 0.83, P1, INPUT)
share["A14"] = "Croissance exonérante (Cnam : « moins de 2 % » ; 1 % retenu, étendu au-delà de 2 ans)"
put(share, "B14", 0.01, P1, INPUT); put(share, "C14", 0.01, P1, INPUT)
share["A15"] = "Croissance totale, tous arrêts de l’année (ameli)"
put(share, "B15", f"=Données!B{L22a}/Données!B{L17a}-1", P1); put(share, "C15", f"=Données!B{L22b}/Données!B{L17b}-1", P1)
share["A16"] = "Croissance totale, arrêts terminés (ameli)"
put(share, "B16", f"=Données!C{L22a}/Données!C{L17a}-1", P1); put(share, "C16", f"=Données!C{L22b}/Données!C{L17b}-1", P1)
share["A17"] = "Part non exonérante 2022 déduite, tous arrêts"
share["A18"] = "Part non exonérante 2022 déduite, arrêts terminés"
for col in "BC":
    put(share, f"{col}17", f"=({col}15-{col}14)/({col}13-{col}14)*(1+{col}13)/(1+{col}15)", P1)
    put(share, f"{col}18", f"=({col}16-{col}14)/({col}13-{col}14)*(1+{col}13)/(1+{col}16)", P1)
share["A19"] = "Poids dans les journées au-delà de 365 (2024)"
put(share, "B19", "=Calcul!B8/Calcul!D8", P1); put(share, "C19", "=Calcul!C8/Calcul!D8", P1)
share["A20"] = "Part pondérée, tous arrêts"
put(share, "B20", "=B17*B19+C17*C19", P1, KEY, True)
share["A21"] = "Part pondérée, arrêts terminés"
put(share, "B21", "=B18*B19+C18*C19", P1, KEY, True)
share["A22"] = "Limite : on ne sait pas si la Cnam compte les arrêts terminés ou tous les arrêts ; les deux sont donnés."
put(share, "A24", "Retenu : 75 % (méthode B). Contrôle DAMIR : 68 %. Minimum : méthode D", bold=True)
share["A25"] = ("La méthode B est publiée et compare exonérantes et non exonérantes, les deux groupes qui restent après un an ; mais toutes durées. "
                "La méthode A contient des arrêts sans ALD. La méthode C dépend d’une croissance choisie (64 à 68 %).")
share["A25"].alignment = WRAP
share.row_dimensions[25].height = 34
put(share, "A27", "Méthode D · Minimum : tout l’exonérant de la Cnam (3,17 Md€ ÷ 3) placé dans les arrêts de plus d’un an (ameli 2023)", bold=True)
put(share, "B28", f"=1-(3170000000/3)/(Données!F{at[(2023, '366-731')]}+Données!F{at[(2023, '732 et +')]})", P1, KEY, True)
share["A28"] = "Minimum de la part non exonérante"
share["A29"] = "Limite : suppose le même champ chez la Cnam et ameli. DAMIR compte plus d’exonérant (1 596 M€ au-delà de 3 mois), ce qui abaisserait ce minimum."

# ---------------------------------------------------------------- 4. calcul
calc = sheet("Calcul", "De la dépense totale à l’enjeu de la réforme (régime général, 2024)", [66, 18, 18, 18, 46])
header(calc, 3, ["", "366 à 731 j", "732 j et plus", "Ensemble", "Formule"])
a, b, total = at[(2024, "366-731")], at[(2024, "732 et +")], at[(2024, "TOUTE_DUREE")]
calc["A4"] = "Montant payé aux arrêts de plus d’un an (€)"
put(calc, "B4", f"=Données!F{a}", M); put(calc, "C4", f"=Données!F{b}", M); put(calc, "D4", "=B4+C4", M, KEY, True)
calc["E4"] = "ameli. Contient les journées d’avant le 366e jour"
calc["A5"] = "Part du total des IJ maladie"
put(calc, "D5", f"=D4/Données!F{total}", P1)
calc["A6"] = "Arrêts terminés dans l’année"
put(calc, "B6", f"=Données!C{a}", INT); put(calc, "C6", f"=Données!C{b}", INT); put(calc, "D6", "=B6+C6", INT, KEY, True)
calc["A7"] = "Journées moyennes au-delà de la durée d’un an, par arrêt"
put(calc, "B7", f"=Données!D{a}-Paramètres!B10", D1); put(calc, "C7", f"=Données!D{b}-Paramètres!B10", D1); put(calc, "D7", "=D8/D6", D1)
calc["A8"] = "Journées au-delà d’un an"
put(calc, "B8", "=B6*B7", INT); put(calc, "C8", "=C6*C7", INT); put(calc, "D8", "=B8+C8", INT, KEY, True)
calc["E8"] = "Régime permanent : chaque année, les arrêts terminés livrent toutes leurs journées d’après 365"
calc["A9"] = "Prix de la journée (€)"
put(calc, "B9", f"=Données!G{a}", "0.00"); put(calc, "C9", f"=Données!G{b}", "0.00"); put(calc, "D9", "=D10/D8", "0.00")
calc["A10"] = "Montant au-delà d’un an, toutes ALD (€)"
put(calc, "B10", "=B8*B9", M); put(calc, "C10", "=C8*C9", M); put(calc, "D10", "=B10+C10", M, KEY, True)
calc["A11"] = "× part non exonérante"
put(calc, "D11", "=Paramètres!B6", P1)
calc["A12"] = "ENJEU BRUT en régime permanent (€ et volumes 2024)"
put(calc, "D12", "=D10*D11", M, KEY, True)
calc["E12"] = "Ce que la Sécurité sociale cesserait de payer, comportements inchangés"
calc["A13"] = "Arrêts touchés par an"
put(calc, "D13", "=D6*D11", INT, KEY, True)
calc["A14"] = "Perte moyenne d’IJ par arrêt touché (€)"
put(calc, "D14", "=D12/D13", M)
calc["A15"] = "Extension tous régimes (€)"
put(calc, "D15", "=D12/Paramètres!B17", M)
calc["E15"] = "Règle de trois sur le champ ; non démontrée"
calc["A17"] = "Borne haute des journées : méthode du stock"
put(calc, "D17", f"=Données!E{b}+Données!B{a}*(Données!D{a}-Paramètres!B10)", INT)
calc["E17"] = "Toutes les journées de l’année des arrêts ≥ 732 j sont au-delà de 365 ; excédent moyen pour les autres"
calc["A18"] = "Montant correspondant (€), toutes ALD"
put(calc, "D18", f"=Données!E{b}*C9+Données!B{a}*(Données!D{a}-Paramètres!B10)*B9", M)
calc["A20"] = "Forme de la sortie au-delà d’un an"
calc["A20"].font = Font(bold=True)
calc["A21"] = "Part des arrêts d’un an qui atteignent deux ans"
put(calc, "B21", "=C6/D6", P1)
calc["A22"] = "Jours moyens entre 366 et 731, par arrêt d’un an"
put(calc, "B22", "=(B8+C6*366)/D6", D1)
calc["A23"] = "Jours moyens après 731, par arrêt d’un an"
put(calc, "B23", "=(C8-C6*366)/D6", D1)
calc["A24"] = "k1, sortie exponentielle de 1 à 2 ans"
put(calc, "B24", "=-LN(B21)/366", "0.00000")
calc["A25"] = "k2, sortie exponentielle de 2 à 3 ans (résolue par dichotomie)"

ta, tb = ameli[(2024, "366-731")], ameli[(2024, "732 et +")]
n = ta[1] + tb[1]
s2 = tb[1] / n
i2 = (tb[1] * (tb[2] - 365) - tb[1] * 366) / n
low, high = 1e-6, 0.05
for _ in range(200):
    middle = (low + high) / 2
    low, high = (middle, high) if s2 * (1 - math.exp(-364 * middle)) / middle > i2 else (low, middle)
put(calc, "B25", low, "0.00000", INPUT)
calc["A26"] = "Total modélisé (jours par arrêt d’un an)"
put(calc, "B26", "=(1-B21)/B24+B21*(1-EXP(-364*B25))/B25", D1)

# ---------------------------------------------------------------- 5. montée en charge
ramp = sheet("Montée en charge", "Combien de l’enjeu est atteint chaque mois ?", [14, 22, 22, 22, 22, 22],
             "Part des journées d’après 365 perdues, selon l’ancienneté maximale des arrêts déjà soumis au nouveau régime.")
header(ramp, 4, ["Milieu de mois", "Jours au-delà d’un an, lecture large", "Part atteinte, large",
                 "Jours au-delà d’un an, stricte", "Part atteinte, stricte"])


def reached(cell: str) -> str:
    first_part = f"(1-EXP(-Calcul!$B$24*MIN({cell},366)))/Calcul!$B$24"
    second = f"Calcul!$B$21*(1-EXP(-Calcul!$B$25*MAX(MIN({cell},730)-366,0)))/Calcul!$B$25"
    return f"=IF({cell}<=0,0,({first_part}+{second})/Calcul!$B$26)"


line = 4
span: dict[int, tuple[int, int]] = {}
for year in range(2026, 2032):
    start = line + 1
    for month in range(1, 13):
        line += 1
        put(ramp, f"A{line}", dt.date(year, month, 15), "mm/yyyy")
        put(ramp, f"B{line}", f"=A{line}-Paramètres!$B$8-Paramètres!$B$10", "0")
        put(ramp, f"C{line}", reached(f"B{line}"), P1)
        put(ramp, f"D{line}", f"=A{line}-Paramètres!$B$9-Paramètres!$B$10", "0")
        put(ramp, f"E{line}", reached(f"D{line}"), P1)
    span[year] = (start, line)

# ---------------------------------------------------------------- 6. résultats
res = sheet("Résultats", "Résultats par année", [52, 16, 16, 16, 16, 16, 16])
years = list(range(2026, 2032))
cols = "BCDEFG"


def band(row: int, label: str) -> None:
    put(res, f"A{row}", label, bold=True)


header(res, 3, ["Part de l’enjeu atteinte dans l’année", *map(str, years)])
res["A4"], res["A5"] = "Lecture large", "Lecture stricte"
for col, year in zip(cols, years):
    s, e = span[year]
    put(res, f"{col}4", f"=AVERAGE('Montée en charge'!C{s}:C{e})", P1)
    put(res, f"{col}5", f"=AVERAGE('Montée en charge'!E{s}:E{e})", P1)
header(res, 7, ["Brut, M€ et volumes 2024, scénario choisi", *map(str, years)])
res["A8"], res["A9"] = "Lecture large", "Lecture stricte"
header(res, 15, ["Brut projeté, M€ courants", *map(str, years)])
res["A16"] = "Facteur volume × prix depuis 2024"
res["A17"], res["A18"] = "Lecture large", "Lecture stricte"
for index, (col, year) in enumerate(zip(cols, years)):
    for source, gross, projected in ((4, 8, 17), (5, 9, 18)):
        put(res, f"{col}{gross}", f"=Calcul!$D$12/1000000*{col}{source}", M)
        put(res, f"{col}{projected}", f"={col}{gross}*{col}16", M)
    put(res, f"{col}16", f"=(1+Paramètres!$B$12)^({year}-2024)*(1+Paramètres!$B$13)*(1+Paramètres!$B$14)"
                         f"*(1+Paramètres!$B$15)^{max(year - 2026, 0)}", "0.000")
header(res, 20, ["Régime permanent, M€ 2024", "Minimum Cnam", "Contrôle DAMIR", "Retenu (Cnam)"])
res["A21"], res["A23"] = "Brut (journées, régime permanent)", "Brut, borne haute des journées (stock)"
for col in "BCD":
    put(res, f"{col}21", f"=Calcul!$D$10*Paramètres!{col}4/1000000", M, KEY, True)
    put(res, f"{col}23", f"=Calcul!$D$18*Paramètres!{col}4/1000000", M)

# ---------------------------------------------------------------- 7. prévoyance
prev = sheet("Prévoyance", "Et pour l’assureur ? Le signe dépend du contrat", [70, 18, 18, 18, 52],
             "HYPOTHÈSES DE TRAVAIL, sans source : à remplacer par la lecture des contrats du portefeuille.")
header(prev, 4, ["Salaire brut = 100", "Valeur", "", "", "Lecture"])
prev["A5"] = "IJ de la Sécurité sociale"; put(prev, "B5", 50, "0", INPUT); prev["E5"] = "50 % du salaire brut, sous plafond"
prev["A6"] = "Garantie totale, Sécurité sociale comprise"; put(prev, "B6", 80, "0", INPUT); prev["E6"] = "Niveau courant ; à vérifier au contrat"
prev["A7"] = "Complément versé par l’assureur"; put(prev, "B7", "=B6-B5", "0")
header(prev, 9, ["Pour 1 € d’IJ supprimé, ce que fait le contrat", "Charge de l’assureur (€)", "", "", "Pourquoi"])
for row, label, formula, why in (
        (10, "Le contrat suit la Sécurité sociale et s’arrête", "=-B7/B5", "Plus d’IJ, plus de complément : l’assureur économise"),
        (11, "Il déduit une IJ reconstituée (théorique)", "=0", "L’assureur verse le même complément ; l’assuré perd l’IJ"),
        (12, "Il garantit le total, Sécurité sociale déduite si versée", "=1", "L’assureur remplace l’IJ, euro pour euro")):
    prev[f"A{row}"], prev[f"E{row}"] = label, why
    put(prev, f"B{row}", formula, "0.00")
header(prev, 14, ["Répartition des contrats (hypothèse)", "Favorable", "Médian", "Défavorable", ""])
for row, label, values in ((15, "Suit et s’arrête", (0.6, 0.3, 0.1)), (16, "IJ reconstituée", (0.3, 0.5, 0.4)), (17, "Compense", (0.1, 0.2, 0.5))):
    prev[f"A{row}"] = label
    for col, value in zip("BCD", values):
        put(prev, f"{col}{row}", value, "0%", INPUT)
prev["A18"] = "Contrôle : 100 %"
prev["A19"] = "Part des montants couverts par un contrat"
prev["A20"] = "Charge de l’assureur pour 100 M€ d’IJ supprimées (M€)"
prev["A21"] = "Sur l’enjeu brut en régime permanent, scénario choisi (M€ 2024)"
for col in "BCD":
    put(prev, f"{col}18", f"=SUM({col}15:{col}17)", "0%")
    put(prev, f"{col}19", 0.7, "0%", INPUT)
    put(prev, f"{col}20", f"=100*{col}19*({col}15*$B$10+{col}16*$B$11+{col}17*$B$12)", "0.0", KEY, True)
    put(prev, f"{col}21", f"={col}20/100*Calcul!$D$12/1000000", M)
prev["A24"] = "Non compris : la bascule anticipée en invalidité (rente plus tôt, et peut-être plus longue), l’effet sur les provisions, le retour à l’emploi."

# ---------------------------------------------------------------- 8. profil
prof = sheet("Profil", "Qui, où : IJ de plus de 3 mois hors ALD exonérante, 2024 (Open DAMIR, tous régimes)", [44, 20, 22, 22, 22],
             "Indicateur de la population touchée, pas la population elle-même : plus de 3 mois et non plus d’un an, arrêts sans ALD compris.")
AGES = {20: "20-29 ans", 30: "30-39 ans", 40: "40-49 ans", 50: "50-59 ans", 60: "60-69 ans"}
SEXES = {1: "Hommes", 2: "Femmes"}
SPEC = {1: "Médecine générale", 0: "Non renseignée", 33: "Psychiatrie", 4: "Chirurgie"}
FUND = {5: "Départements d’outre-mer", 11: "Île-de-France", 24: "Centre-Val de Loire", 27: "Bourgogne-Franche-Comté", 28: "Normandie",
        32: "Hauts-de-France", 44: "Grand Est", 52: "Pays de la Loire", 53: "Bretagne", 75: "Nouvelle-Aquitaine", 76: "Occitanie",
        84: "Auvergne-Rhône-Alpes", 93: "Paca et Corse", 99: "Inconnue"}
line = 3
for title, column, labels in (("Âge", "age", AGES), ("Sexe", "sexe", SEXES), ("Caisse qui paie", "org_reg", FUND),
                              ("Spécialité du prescripteur", "psp_spe", SPEC)):
    line += 1
    header(prof, line, [title, "IJ > 3 mois (M€)", "dont hors ALD exo (M€)", "Part hors ALD exo", "Répartition du hors ALD exo"])
    start = line + 1
    found = rows(f"""SELECT {column}, SUM(rem)/1e6, (SUM(rem) - COALESCE(SUM(rem) FILTER (exo BETWEEN 41 AND 46), 0))/1e6
                     FROM '{DAMIR}' WHERE soi_ann = 2024 AND {ILLNESS} AND prs_nat IN {LONG} GROUP BY 1 ORDER BY 3 DESC""")
    other = [0.0, 0.0]
    listed = []
    for code, amount, outside in found:
        if code in labels:
            listed.append((labels[code], amount, outside))
        else:
            other[0] += amount
            other[1] += outside
    listed.append(("Autres et inconnus" if column != "sexe" else "Inconnu", *other))
    for label, amount, outside in listed:
        line += 1
        prof[f"A{line}"] = label
        put(prof, f"B{line}", amount, M)
        put(prof, f"C{line}", outside, M)
        # Une modalité quasi vide n'a pas de part lisible.
        put(prof, f"D{line}", f'=IF(B{line}<5,"",C{line}/B{line})', P1)
    end = line
    for row in range(start, end + 1):
        put(prof, f"E{row}", f"=C{row}/SUM(C${start}:C${end})", P1)
    line += 1

# ---------------------------------------------------------------- 9. contrôles
ctl = sheet("Contrôles", "Les contrôles, et le recoupement avec le chiffrage officiel", [78, 18, 18, 18, 50])
put(ctl, "A3", "Étude d’impact du PLFSS 2026 (article 29, supprimé au Parlement), effet au 1er janvier 2026", bold=True)
header(ctl, 4, ["M€", "2026", "2027", "2028", ""])
ctl["A5"] = "Chiffrage officiel"
for col, value in zip("BCD", (100, 400, 600)):
    put(ctl, f"{col}5", value, M, INPUT)
ctl["E5"] = "Sénat, rapport n° 131 (2025-2026), art. 29"
ctl["A6"] = "Notre modèle, brut, arrêts commencés après le 01/07/2025 (6 mois au 01/01/2026)"
ctl["A7"] = "Notre modèle, brut, arrêts commencés après le 01/01/2026"
for col, year in zip("BCD", (2026, 2027, 2028)):
    for row, origin in ((6, dt.date(2025, 7, 1)), (7, dt.date(2026, 1, 1))):
        parts = []
        for month in range(1, 13):
            x = f"MAX(DATE({year},{month},15)-DATE({origin.year},{origin.month},{origin.day})-365,0)"
            parts.append(f"((1-EXP(-Calcul!$B$24*MIN({x},366)))/Calcul!$B$24"
                         f"+Calcul!$B$21*(1-EXP(-Calcul!$B$25*MAX(MIN({x},730)-366,0)))/Calcul!$B$25)")
        put(ctl, f"{col}{row}", f"=Calcul!$D$10*Paramètres!$D$4/1000000*({'+'.join(parts)})/12/Calcul!$B$26", M)
ctl["E6"] = "Part retenue (75 %), euros 2024"
ctl["A9"] = "Le chiffrage officiel tient-il entre nos deux lectures ?"
for col in "BCD":
    put(ctl, f"{col}9", f'=IF(AND({col}5>={col}7,{col}5<={col}6),"entre les deux",IF({col}5<{col}7,"en dessous","au-dessus"))')
ctl["A10"] = "Officiel / brut, lecture large"
ctl["A11"] = "Officiel / brut, lecture stricte"
for col in "BCD":
    put(ctl, f"{col}10", f"={col}5/{col}6", P1)
    put(ctl, f"{col}11", f'=IF({col}7<1,"",{col}5/{col}7)', P1)
ctl["A12"] = "Officiel / brut projeté en euros courants (moyenne des deux lectures, 3e année)"
put(ctl, "D12", "=AVERAGE(D10:D11)/Résultats!D16", P1)
ctl["E12"] = "Diagnostic, jamais appliqué au résultat : l’écart n’est pas expliqué (invalidité, part, adaptation, périmètre ?)"
put(ctl, "A14", "PLFSS 2027, annexe 5 : économie 2027 sur les IJ (M€)", bold=True)
put(ctl, "B14", 100, M, INPUT)
ctl["A15"] = "Notre modèle 2027, brut : lecture stricte puis large (scénario choisi)"
put(ctl, "B15", "=Résultats!C9", M); put(ctl, "C15", "=Résultats!C8", M)
ctl["A16"] = "Le chiffre officiel tient-il entre les deux ?"
put(ctl, "B16", '=IF(AND(B14>=B15,B14<=C15),"oui","non")')
put(ctl, "A18", "Contrôles internes", bold=True)
ctl["A19"] = "La forme de sortie redonne les jours observés (écart, jours)"
put(ctl, "B19", "=Calcul!B26-Calcul!D7", "0.00")
ctl["E19"] = "Doit rester sous 1 jour"
ctl["A20"] = "Motifs DAMIR : la somme des lignes redonne le total"
put(ctl, "B20", f"=SUM(Données!C{first}:C{last})", P1)
ctl["A21"] = "Plancher de la part non exonérante que suppose le chiffrage officiel (600 M€ la 3e année)"
put(ctl, "B21", "=D5/(D6/Paramètres!D4)", P1); put(ctl, "C21", "=D5/(D7/Paramètres!D4)", P1)
ctl["E21"] = "En dessous, l’État économiserait plus que ce qui est payé"
ctl["A22"] = "Cour des comptes : 756 M€ « au-delà de deux ans » en 2022. Série ameli, arrêts ≥ 732 j : 2021 puis 2022 (M€)"
put(ctl, "B22", ameli[(2021, "732 et +")][4] / 1e6, D1); put(ctl, "C22", ameli[(2022, "732 et +")][4] / 1e6, D1)
ctl["E22"] = "756,0 est notre valeur de 2021 : millésime ou révision à éclaircir"

# ---------------------------------------------------------------- 10. sources
src = sheet("Sources", "Les sources", [46, 70, 90])
header(src, 3, ["Source", "Ce qu’on en tire", "Où"])
for offset, entry in enumerate((
    ("ameli, séries IJ 2011-2024 par durée", "Arrêts, journées, montants par tranche de durée", "data/source/ij_ameli (classeur « IJ maladie hors dérogatoires selon la durée »)"),
    ("Open DAMIR, cube des arrêts V5", "Motif d’exonération, âge, sexe, caisse, prescripteur", "data/cube_arrets.parquet"),
    ("Sénat, rapport n° 131 (2025-2026), art. 29", "3,17 Md€, 401 000 arrêts, 160 000 de plus de 6 mois, croissances 2017-2022, étude d’impact 100/400/600 M€", "https://www.senat.fr/rap/l25-131-22/l25-131-220.html"),
    ("Annexe 5 du PLFSS 2027", "−0,1 Md€ en 2027 sur les IJ ; −0,1 Md€ sur les transports ; compteur d’un an, un an de reprise ; prix +2,2 %", "https://www.securite-sociale.fr/files/live/sites/SSFR/files/medias/PLFSS/2027/annexe-5-PLFSS-2027-Partie-I.pdf (p. 16 et suiv.)"),
    ("Sénat, rapport n° 144 (2026-2027), exposé général", "Durée limitée à 12 mois : 0,1 Md€, décret n° 2026-866 du 16/09/2026", "https://www.senat.fr/rap/l26-144-1/l26-144-1_mono.html"),
    ("Cour des comptes, Ralfss mai 2024, ch. V", "360 jours sur 3 ans, ALD 3 ans de date à date ; 756 M€ au-delà de 2 ans ; +3 %/an", "https://www.ccomptes.fr/sites/default/files/2024-05/20240529-Ralfss-2024-Indemnisation-arrets-de-travail-pour-maladie-du-regime-general.pdf"),
    ("IGAS-IGF, revue de dépenses ALD, 2024", "Tout arrêt de plus de 6 mois doit être rattaché à une ALD, exonérante ou non", "Annexe V, point 3.2.2 (igas.gouv.fr)"),
    ("Drees, Études et Résultats n° 1321, déc. 2024", "Arrêts de plus de 6 mois : 7 % des arrêts, 45 % de la dépense", "https://drees.solidarites-sante.gouv.fr/sites/default/files/2024-12/ER1321_0.pdf"),
    ("Sancy Avocats, 25/09/2026 (secondaire)", "Lecture du décret : R. 323-1 2° b, art. 3 transitoire", "https://www.sancy-avocats.com/academie/ald-non-exonerante"),
), 4):
    for column, value in enumerate(entry, 1):
        src.cell(offset, column, value).alignment = WRAP

# ---------------------------------------------------------------- lisez-moi
for row, text in enumerate((
    "Question : combien la Sécurité sociale cesse-t-elle de payer quand l’indemnisation des ALD non exonérantes passe de 3 ans à 1 an ?",
    "",
    "Chemin : dépense des arrêts de plus d’un an (ameli) → journées au-delà du 365e jour → part non exonérante (4 méthodes) → montée en charge → prévoyance.",
    "Cellules jaunes : valeurs à modifier (paramètres ou chiffres cités). Cellules roses : résultats clés. Tout le reste est une formule.",
    "Paramètres!B5 change le scénario affiché : 1 minimum Cnam, 2 contrôle DAMIR, 3 retenu.",
    "",
    "Ce que le calcul ne dit pas :",
    "· Le code 47 (ALD non exonérante) est vide dans Open DAMIR : la part est estimée, jamais observée.",
    "· Régime général hors indépendants. L’extension tous régimes est une règle de trois.",
    "· Un an de date à date est rapporté à 365 journées ; un arrêt coupé par une courte reprise compte pour deux dans ameli, et échappe alors au seuil.",
    "· Le temps partiel thérapeutique est compris dans les journées ; le décret peut en maintenir jusqu’à un an de plus (R. 323-3).",
    "· Brut = comportements inchangés. Aucun net n’est calculé : l’écart avec le chiffrage de l’État n’est pas expliqué.",
    "· La feuille Prévoyance repose sur des hypothèses sans source.",
    "",
    "Refaire : app/backend/.venv/Scripts/python.exe tools/etude_ald_non_exonerantes.py",
), 3):
    read.cell(row, 1, text).alignment = WRAP

OUT.parent.mkdir(parents=True, exist_ok=True)
wb.save(OUT)
print("écrit :", OUT)
