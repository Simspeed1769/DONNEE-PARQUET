import sys
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION
from pptx.enum.dml import MSO_THEME_COLOR as TC
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches as I, Pt

src, out = sys.argv[1], sys.argv[2]
prs = Presentation(src)
ids = prs.slides._sldIdLst
keep_first, keep_last = ids[0], ids[-1]
for el in list(ids)[1:-1]:
    prs.part.drop_rel(el.rId)
    ids.remove(el)
# Un aller-retour renumérote les diapos : sans lui, deux parties portent le même nom.
import io
_buf = io.BytesIO(); prs.save(_buf); _buf.seek(0)
prs = Presentation(_buf)
ids = prs.slides._sldIdLst
keep_last = ids[-1]
LAY = {l.name: l for l in prs.slide_layouts}

RED, DARK, INK, GREY, PALE = TC.ACCENT_1, TC.ACCENT_2, TC.TEXT_1, TC.ACCENT_4, TC.ACCENT_5


import re


def nb(t):
    t = re.sub(r"(?<=\d) (?=\d{3}(?!\d))", "\u00a0", t)
    return re.sub(r" (?=[%€?!;:»]|M€|Md€)", "\u00a0", t).replace("« ", "«\u00a0")


def paint(font, color):
    font.color.theme_color = color


def text(s, x, y, w, h, paras, size=13, color=INK, bold=False, align=None, anchor=MSO_ANCHOR.TOP, gap=4):
    b = s.shapes.add_textbox(I(x), I(y), I(w), I(h))
    fill_text(b.text_frame, paras, size, color, bold, align, anchor, gap)
    return b


def fill_text(tf, paras, size, color, bold, align, anchor, gap=4):
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = I(0.08)
    tf.margin_top = tf.margin_bottom = I(0.04)
    for i, t in enumerate(paras if isinstance(paras, list) else [paras]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(gap)
        if align:
            p.alignment = align
        for k, part in enumerate(t.split("**")):
            if not part:
                continue
            r = p.add_run()
            r.text = nb(part)
            r.font.size = Pt(size)
            r.font.bold = bold or k % 2 == 1
            paint(r.font, color)


def card(s, x, y, w, h, fill=None, dark=False):
    b = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, I(x), I(y), I(w), I(h))
    b.adjustments[0] = 0.06
    b.shadow.inherit = False
    b.line.fill.background()
    b.fill.solid()
    if dark:
        b.fill.fore_color.theme_color = DARK
    else:
        b.fill.fore_color.theme_color = RED
        b.fill.fore_color.brightness = 0.88
    return b


def slide(title, sub):
    s = prs.slides.add_slide(LAY["Contenu sans spirale"])
    s.placeholders[0].text = title
    for r in s.placeholders[0].text_frame.paragraphs[0].runs:
        paint(r.font, RED)
    s.placeholders[13].text = sub
    for idx in (14,):
        e = s.placeholders[idx]._element
        e.getparent().remove(e)
    return s


def source(s, t):
    text(s, 0.45, 5.6, 8.4, 0.35, t, size=9, color=GREY)


def table(s, x, y, w, cols, data, size=12, rowh=0.36, center=True):
    g = s.shapes.add_table(len(data), len(cols), I(x), I(y), I(w), I(rowh * len(data)))
    t = g.table
    for i, c in enumerate(cols):
        t.columns[i].width = I(c)
    for r, line in enumerate(data):
        t.rows[r].height = I(rowh)
        for c, v in enumerate(line):
            cell = t.cell(r, c)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = I(0.07)
            cell.margin_top = cell.margin_bottom = I(0.03)
            tf = cell.text_frame
            for k, part in enumerate(v.split("**")):
                if not part:
                    continue
                run = tf.paragraphs[0].add_run()
                run.text = nb(part)
                run.font.size = Pt(size)
                run.font.bold = r == 0 or k % 2 == 1
                paint(run.font, TC.BACKGROUND_1 if r == 0 else INK)
            cell.fill.solid()
            if r == 0:
                cell.fill.fore_color.theme_color = DARK
            else:
                cell.fill.fore_color.theme_color = RED
                cell.fill.fore_color.brightness = 0.92 if r % 2 else 0.85
            if center and c > 0:
                tf.paragraphs[0].alignment = PP_ALIGN.CENTER
    return t


def bars(s, x, y, w, h, cats, vals, fmt, color_last=None, gap=45, size=12, lead=None):
    cd = CategoryChartData()
    cd.categories = cats
    cd.add_series("Valeur", vals)
    ch = s.shapes.add_chart(XL_CHART_TYPE.BAR_CLUSTERED, I(x), I(y), I(w), I(h), cd).chart
    ch.has_legend = False
    ch.has_title = False
    ch.value_axis.visible = False
    ch.value_axis.has_major_gridlines = False
    ch.value_axis.minimum_scale = 0
    ch.value_axis.maximum_scale = max(vals) * 1.3 if len(vals) == 3 else max(vals) * 1.22
    ch.category_axis.reverse_order = True
    ch.category_axis.format.line.fill.background()
    ch.category_axis.has_major_gridlines = False
    ch.category_axis.tick_labels.font.size = Pt(size)
    paint(ch.category_axis.tick_labels.font, INK)
    pl = ch.plots[0]
    pl.gap_width = gap
    pl.has_data_labels = True
    d = pl.data_labels
    d.number_format, d.number_format_is_linked = fmt, False
    d.position = XL_LABEL_POSITION.OUTSIDE_END
    d.font.size = Pt(size)
    d.font.bold = True
    paint(d.font, INK)
    ser = pl.series[0]
    ser.format.fill.solid()
    ser.format.fill.fore_color.theme_color = PALE
    for i in (lead or []):
        pt = ser.points[i]
        pt.format.fill.solid()
        pt.format.fill.fore_color.theme_color = RED
    return ch


# ------------------------------------------------------------ 1. couverture
cover = prs.slides[0]
cover.shapes.title.text = "Deux réformes pour 2027 : arrêts longs et dentaire"
for p in cover.placeholders:
    if p.placeholder_format.idx == 13:
        p.text = "Novembre 2026"
    if p.placeholder_format.idx == 14:
        p.text = "Ce qui change, pour qui, et ce qu’il faut vérifier dans vos contrats"

# ------------------------------------------------------------ 2. l'essentiel
s = slide("L’essentiel", "Deux transferts de l’Assurance maladie, deux mécanismes différents")
for x, tag, big, unit, lines in (
        (0.5, "ARRÊTS DE TRAVAIL", "3 ans → 1 an", "d’indemnités journalières en ALD non exonérante",
         ["Arrêts prescrits **depuis le 15 octobre 2026**", "Effet **progressif** : 100 M€ attendus en 2027", "Effet sur vous : **dépend de la clause du contrat**"]),
        (5.1, "DENTAIRE", "40 % → 50 %", "de ticket modérateur (cible annoncée, taux à confirmer)",
         ["Effet prévu au **1er janvier 2027**", "Environ **520 M€** de transfert par an", "Effet sur vous : **en principe automatique** en contrat responsable"])):
    card(s, x, 1.3, 4.4, 4.1)
    text(s, x + 0.2, 1.42, 4.0, 0.35, tag, size=12, color=RED, bold=True)
    text(s, x + 0.2, 1.8, 4.0, 0.75, big, size=30, color=DARK, bold=True)
    text(s, x + 0.2, 2.6, 4.0, 0.65, unit, size=13)
    text(s, x + 0.2, 3.5, 4.0, 1.8, lines, size=14, gap=10)
source(s, "Textes : décrets n° 2026-866 et n° 2026-809. État des informations au 25/11/2026.")

# ------------------------------------------------------------ 3. ALD : ce qui change
s = slide("Arrêts longs : ce qui change", "Décret n° 2026-866 du 16 septembre 2026")
for x, lab, val, sub, dark in ((0.5, "AVANT", "3 ans", "d’indemnités journalières", False), (3.2, "APRÈS", "1 an", "puis un an de travail pour rouvrir les droits", True)):
    card(s, x, 1.35, 2.45, 2.0, dark=dark)
    col = TC.BACKGROUND_1 if dark else DARK
    text(s, x + 0.1, 1.45, 2.25, 0.3, lab, size=12, color=TC.BACKGROUND_1 if dark else RED, bold=True)
    text(s, x + 0.1, 1.75, 2.25, 0.7, val, size=32, color=col, bold=True)
    text(s, x + 0.1, 2.5, 2.25, 0.75, sub, size=13, color=col)
text(s, 0.45, 3.6, 5.3, 1.9, [
    "**ALD non exonérante** : maladie qui arrête plus de 6 mois mais n’ouvre pas le 100 % (par exemple certains troubles anxieux, dépressifs ou du dos).",
    "Une ALD **exonérante** (cancer, diabète…) garde ses 3 ans."], size=13, gap=8)
card(s, 5.95, 1.35, 3.6, 4.0)
text(s, 6.1, 1.45, 3.3, 0.4, "Qui est concerné ?", size=15, color=DARK, bold=True)
text(s, 6.1, 1.95, 3.3, 3.3, [
    "Arrêts **prescrits à partir du 15/10/2026**",
    "Arrêts en cours qui **atteignent 6 mois après cette date**",
    "Pas les ALD **déjà reconnues** au 15/10/2026 : elles gardent 3 ans",
    "**Premiers arrêts coupés** : à partir du printemps 2027"], size=13, gap=9)
source(s, "D’après les commentaires publiés du décret n° 2026-866 (Egora, Sancy Avocats, Assurance & Sécurité).")

# ------------------------------------------------------------ 4. ALD : le contexte
s = slide("Arrêts longs : pourquoi cette réforme", "Régime général hors indépendants, maladie")
text(s, 0.45, 1.2, 5.6, 0.35, "Dépense d’indemnités journalières, 2017 → 2024", size=13, bold=True)
bars(s, 0.4, 1.55, 5.7, 2.7, ["Tous les arrêts", "Plus d’un an", "Plus de deux ans"], [46.9, 53.7, 71.2], '"+"0" %"', lead=[2])
for y, big, sub in ((1.3, "2 %", "des arrêts durent plus d’un an"), (2.85, "25 %", "de la dépense leur revient")):
    card(s, 6.4, y, 3.15, 1.35)
    text(s, 6.5, y + 0.08, 2.95, 0.65, big, size=32, color=DARK, bold=True)
    text(s, 6.5, y + 0.8, 2.95, 0.45, sub, size=13)
text(s, 0.45, 4.45, 9.1, 1.0, ["**10,9 Md€** d’indemnités journalières maladie en 2024, dont **2,8 Md€** pour les arrêts de plus d’un an.",
                               "L’État attend **100 M€** d’économies de la réforme **en 2027**."], size=14, gap=6)
source(s, "Sources : ameli, séries IJ par durée (2017 et 2024) ; arrêts terminés pour la part de 2 % ; annexe 5 du PLFSS 2027.")

# ------------------------------------------------------------ 5. ALD : un exemple
s = slide("Arrêts longs : un exemple", "2 200 € brut par mois, 731 jours d’arrêt dès le 1er novembre 2026")
data = [["", "Avant", "Après"],
        ["IJ de la Sécurité sociale", "36,16 € par jour", "36,16 € par jour"],
        ["Jours payés", "731", "**365**"],
        ["Versé par la Sécurité sociale", "26 433 €", "**13 198 €**"],
        ["Perte", "", "**− 13 235 €**"]]
table(s, 0.5, 1.35, 9.05, [3.85, 2.6, 2.6], data, size=14, rowh=0.5)
text(s, 0.45, 4.1, 9.1, 1.4, ["À partir du **1er novembre 2027**, plus d’IJ, alors que l’arrêt continue. Une pension d’invalidité peut prendre le relais : ce n’est pas automatique.",
                             "36,16 € = 50 % × (3 × 2 200 € ÷ 91,25)."], size=14, gap=8)
source(s, "Exemple simplifié : sans carence, montants bruts, IJ non revalorisée, conditions de droits remplies.")

# ------------------------------------------------------------ 6. ALD : contrat
s = slide("Arrêts longs : l’effet sur votre contrat", "Même salarié, garantie de 80 % du salaire, sur les 366 jours supprimés")
data = [["Si le contrat…", "L’assureur paie", "Le salarié touche", "Écart pour l’assureur"],
        ["**Avant la réforme**", "7 942 €", "57,86 € par jour", "—"],
        ["**Suit la Sécurité sociale** et s’arrête", "0 €", "0 €", "**− 7 942 €**"],
        ["**Déduit une IJ théorique**", "7 942 €", "21,70 € par jour", "**0 €**"],
        ["**Garantit le total**", "21 177 €", "57,86 € par jour", "**+ 13 235 €**"]]
table(s, 0.5, 1.35, 9.05, [3.3, 1.75, 1.9, 2.1], data, size=13, rowh=0.48)
text(s, 0.45, 4.05, 9.1, 1.4, ["**À vérifier dans vos contrats** : la façon dont l’IJ est déduite, la durée maximale, le relais en invalidité.",
                             "Le complément légal de l’employeur s’arrête au plus tard après **180 jours** : au-delà d’un an, il ne reste que le contrat."], size=14, gap=8)
source(s, "Illustration Forsides : à remplacer par vos garanties. Maintien employeur : Service-Public (F3053), hors accord plus favorable.")

# ------------------------------------------------------------ 6. Dentaire : ce qui change
s = slide("Dentaire : ce qui change", "Décret n° 2026-809 du 21 août 2026, effet prévu au 1er janvier 2027")
data = [["Acte (tarif de la Sécurité sociale)", "Avant : ticket 40 %", "Après : ticket 50 %", "Écart"],
        ["Consultation (≈ 23 €)", "9,20 €", "11,50 €", "**+ 2,30 €**"],
        ["Détartrage (28,92 €)", "11,57 €", "14,46 €", "**+ 2,89 €**"],
        ["Carie, une face (30,74 €)", "12,30 €", "15,37 €", "**+ 3,07 €**"],
        ["Dévitalisation d’une molaire (104 €)", "41,60 €", "52,00 €", "**+ 10,40 €**"]]
table(s, 0.5, 1.35, 9.05, [3.8, 1.85, 1.85, 1.55], data, size=13, rowh=0.42)
text(s, 0.45, 3.6, 4.5, 2.0, ["**Reste pris en charge à 100 %** (annoncé)", "Soins liés à une ALD exonérante", "Rendez-vous M’T dents", "Panier 100 % santé : sans reste à charge",], size=13, gap=5)
text(s, 5.1, 3.6, 4.5, 2.0, ["**Pas encore tranché**", "Taux définitif, fixé par l’Uncam entre 50 et 60 % : **non trouvé publié au 25/11**", "Qui paie la part du 100 % santé"], size=13, gap=5)
source(s, "Tarifs : Selectra (23/10/2026) ; consultation : moyenne Open DAMIR 2024. Dépassements non compris.")

# ------------------------------------------------------------ 7. Dentaire : combien
s = slide("Dentaire : 520 M€, d’où viennent-ils ?", "Transfert de 10 points, volumes 2024, périmètre complet (523 M€)")
bars(s, 0.4, 1.2, 5.9, 4.3, ["Prothèses", "Soins des caries", "Détartrage, prévention", "Radiographies", "Dévitalisation", "Consultations", "Extractions, chirurgie", "Autres"],
     [143.0, 131.5, 87.9, 43.5, 33.1, 31.2, 23.4, 29.7], '0" M€"', gap=35, lead=[0, 1])
card(s, 6.5, 1.3, 3.05, 4.1)
text(s, 6.6, 1.4, 2.85, 0.35, "REPÈRES", size=11, color=RED, bold=True)
text(s, 6.6, 1.75, 2.85, 3.6, ["**510 M€** : chiffre de la Mutualité française (hypothèse non publiée)", "**523 M€** : notre calcul, +10 points", "**≈ 430 M€** pour les contrats, hors C2S et régime local (borne basse)", "**441 M€** si le 100 % santé est épargné", "**≈ 1 050 M€** si le taux va à 60 %"], size=13, gap=9)
source(s, "Open DAMIR 2024, actes à 60 %. Comportements inchangés. « Autres » : inlays, implants, orthodontie, parodontologie.")

# ------------------------------------------------------------ 8. Dentaire : qui
s = slide("Dentaire : qui est le plus concerné ?", "Transfert moyen par habitant et par an, +10 points, 2024")
bars(s, 0.4, 1.2, 4.6, 4.2, ["0-19 ans", "20-29", "30-39", "40-49", "50-59", "60-69", "70-79", "80 et plus"], [4.37, 6.48, 7.94, 8.98, 9.93, 9.90, 9.21, 6.70],
     '0.0" €"', gap=35, lead=[4, 5])
bars(s, 5.0, 1.2, 4.6, 4.2, ["Paca et Corse", "Île-de-France", "Occitanie", "Grand Est", "Auvergne-RA", "Bretagne", "Outre-mer", "Bourgogne-FC", "Nouvelle-Aquit.", "Pays de la Loire", "Hauts-de-France", "Normandie", "Centre-VdL"],
     [9.35, 8.39, 8.12, 8.05, 7.32, 7.22, 7.20, 7.13, 7.06, 6.85, 6.83, 6.39, 6.23], '0.0" €"', gap=30, size=10, lead=[0])
source(s, "Par habitant, et non par assuré. Ces écarts décrivent des âges et des territoires, jamais des personnes.")

# ------------------------------------------------------------ 9. calendrier
s = slide("Calendrier et points à surveiller", "État au 25 novembre 2026")
data = [["Date", "Arrêts longs", "Dentaire"],
        ["**15/10/2026**", "Arrêts prescrits dès cette date concernés", "—"],
        ["**Nov.-déc. 2026**", "Vérifier clauses et relais invalidité", "Taux de l’Uncam attendu ; budget en discussion"],
        ["**01/01/2027**", "—", "Nouveau ticket modérateur (prévu)"],
        ["**2027**", "Premiers arrêts coupés (100 M€ attendus par l’État)", "Effet en année pleine"],
        ["**2028 et après**", "Effet croissant", "—"]]
table(s, 0.5, 1.35, 9.05, [1.65, 3.7, 3.7], data, size=13, rowh=0.48, center=False)
text(s, 0.45, 4.35, 9.1, 1.1, ["**Trois décrets du même jour** suivent la même logique : dispositifs médicaux (40-50 % → 50-60 %), transports (45-55 % → 50-60 %), médicaments à service faible ou modéré. Transfert cumulé annoncé, dentaire compris : **1,4 à 1,5 Md€ par an** (Unocam)."], size=13)
source(s, "Caducee.net (09/09/2026), question écrite n° 18871 (13/10/2026), Inizys (nov. 2026).")

NOTES = {
    2: "Deux messages : l'un dépend de la clause du contrat, l'autre s'applique à tous les contrats responsables.",
    3: "À valider avant diffusion sur le texte du décret (article 3).",
    6: "Trois cas possibles ; à remplacer par les clauses du client.",
    8: "Toutes les lignes remboursées à 60 %, consultations, radios et chirurgie de dentiste comprises.",
    10: "Revérifier le taux de l'Uncam le jour de la présentation.",
}
for i, sl in enumerate(prs.slides, 1):
    if i in NOTES:
        sl.notes_slide.notes_text_frame.text = NOTES[i]

# la page de fin repart en dernier
ids.remove(keep_last)
ids.append(keep_last)
prs.save(out)
