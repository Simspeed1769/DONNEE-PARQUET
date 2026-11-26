import sys
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

pics, out = sys.argv[1], sys.argv[2]
INK, DARK, RED = RGBColor(0x40, 0x40, 0x40), RGBColor(0x5B, 0x0C, 0x02), RGBColor(0xC8, 0x2A, 0x32)
d = Document()
s = d.sections[0]
s.page_width, s.page_height = Cm(21), Cm(29.7)
s.left_margin = s.right_margin = Cm(2.2)
s.top_margin = s.bottom_margin = Cm(2)
st = d.styles["Normal"]
st.font.name, st.font.size = "Calibri", Pt(11)
st.paragraph_format.space_after = Pt(5)
for name, size, color in (("Title", 20, DARK), ("Heading 1", 16, DARK), ("Heading 2", 13, RED), ("Heading 3", 11.5, DARK)):
    h = d.styles[name]
    h.font.name, h.font.size, h.font.bold, h.font.color.rgb = "Calibri", Pt(size), True, color
    h.element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:ascii"), "Calibri")
    h.element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    for attr in ("w:asciiTheme", "w:hAnsiTheme"):
        h.element.rPr.rFonts.attrib.pop(qn(attr), None)
    h.paragraph_format.space_before = Pt(0 if name == "Title" else 12)
    h.paragraph_format.space_after = Pt(4)
    h.paragraph_format.keep_with_next = True
    for e in h.element.findall('.//' + qn('w:pBdr')):
        e.getparent().remove(e)


import re


def nb(t):
    t = re.sub(r"(?<=\d) (?=\d{3}(?!\d))", "\u00a0", t)
    return re.sub(r" (?=[%€?!;:»]|M€|Md€)", "\u00a0", t).replace("« ", "«\u00a0")


def runs(p, text):
    text = nb(text)
    for i, part in enumerate(text.split("**")):
        r = p.add_run(part)
        r.bold = i % 2 == 1
    return p


def P(text, style=None):
    return runs(d.add_paragraph(style=style), text)


def B(*items):
    for t in items:
        p = P(t, "List Bullet")
        p.paragraph_format.space_after = Pt(2)


def N(*items):
    for t in items:
        p = P(t, "List Number")
        p.paragraph_format.space_after = Pt(2)


def H(text, level):
    return d.add_heading(text, level)


def shade(cell, hexa):
    e = OxmlElement("w:shd")
    e.set(qn("w:val"), "clear")
    e.set(qn("w:fill"), hexa)
    cell._tc.get_or_add_tcPr().append(e)


def T(head, body, widths, right=()):
    t = d.add_table(rows=1, cols=len(head))
    t.style, t.alignment, t.autofit = "Table Grid", WD_TABLE_ALIGNMENT.CENTER, False
    for i, h in enumerate(head):
        c = t.rows[0].cells[i]
        c.text = ""
        r = c.paragraphs[0].add_run(h)
        r.bold, r.font.color.rgb, r.font.size = True, RGBColor(255, 255, 255), Pt(10)
        shade(c, "5B0C02")
    e = OxmlElement("w:tblHeader")
    e.set(qn("w:val"), "true")
    t.rows[0]._tr.get_or_add_trPr().append(e)
    for n, row in enumerate(body):
        cells = t.add_row().cells
        t.rows[-1]._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        for i, v in enumerate(row):
            cells[i].text = ""
            runs(cells[i].paragraphs[0], v)
            if n % 2:
                shade(cells[i], "FDF0F0")
            for r in cells[i].paragraphs[0].runs:
                r.font.size = Pt(10)
            if i in right:
                cells[i].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for row in t.rows:
        for i, w in enumerate(widths):
            row.cells[i].width = Cm(w)
            for p in row.cells[i].paragraphs:
                p.paragraph_format.space_after = Pt(1)
    d.add_paragraph().paragraph_format.space_after = Pt(2)


def pic(name, w=15.5):
    p = d.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(f"{pics}/{name}.png", width=Cm(w))


def link(text, url):
    p = d.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(1)
    rid = p.part.relate_to(url, RT.HYPERLINK, is_external=True)
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), rid)
    r, pr = OxmlElement("w:r"), OxmlElement("w:rPr")
    c, u = OxmlElement("w:color"), OxmlElement("w:u")
    c.set(qn("w:val"), "0563C1")
    u.set(qn("w:val"), "single")
    pr.append(c)
    pr.append(u)
    r.append(pr)
    t = OxmlElement("w:t")
    t.text = text
    r.append(t)
    h.append(r)
    p._p.append(h)


def page():
    d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


# =============================================================== couverture
d.add_paragraph("Deux réformes pour 2027 : arrêts longs et dentaire", style="Title")
P("Novembre 2026. Partie 1 : comprendre et refaire les calculs (interne). Partie 2 : ce qu’on peut donner au client.")
T(["", "Arrêts longs (ALD non exonérante)", "Dentaire (ticket modérateur)"],
  [["**Le changement**", "IJ payées 3 ans → 1 an", "Part de l’assuré 40 % → 50 % (cible, taux non trouvé publié)"],
   ["**Le texte**", "Décret n° 2026-866 du 16/09/2026", "Décret n° 2026-809 du 21/08/2026"],
   ["**La date**", "Arrêts prescrits depuis le 15/10/2026", "1er janvier 2027"],
   ["**Notre chiffre** (interne)", "environ 1,2 Md€ brut par an, à plein effet (2030)", "523 M€ par an, +10 points, volumes 2024"],
   ["**Le chiffre officiel ou cité**", "100 M€ en 2027 (annexe 5 PLFSS 2027)", "510 M€ (Mutualité française), sans hypothèse publiée"],
   ["**Solidité**", "Moyenne : la part non exonérante (75 %, Cnam) n’est pas mesurée après un an ; écart inexpliqué avec l’État", "Bonne sur le montant ; le taux et le traitement du 100 % santé restent ouverts"]],
  [3.2, 6.7, 6.7])

# =============================================================== PARTIE 1
H("Partie 1 — Comprendre et refaire les calculs", 1)
H("1. Arrêts longs : le raisonnement", 2)
P("**La question** : combien la Sécurité sociale cesserait-elle de payer ? Le code qui désigne l’ALD non exonérante existe dans DAMIR (motif 47), mais il est presque vide : 0,1 M€ en 2024. On ne peut donc pas lire la réponse, il faut l’estimer.")
P("**L’idée** : sans ALD, la Sécurité sociale paie au plus 360 jours sur 3 ans. Après un an d’arrêt continu, il ne reste donc que deux groupes, les ALD exonérantes et les non exonérantes. Une seule inconnue : la part des non exonérantes.")
H("Le calcul, étape par étape", 3)
T(["Étape", "Calcul", "Résultat", "Origine"],
  [["1. Arrêts terminés de plus d’un an", "92 141 (1 à 2 ans) + 53 336 (plus de 2 ans)", "145 477", "ameli 2024, mesuré"],
   ["2. Jours au-delà de 365", "92 141 × 151,7 j + 53 336 × 576,6 j", "44,7 M de jours", "ameli, reconstitué"],
   ["3. Montant", "14,0 M × 36,41 € + 30,8 M × 35,07 €", "**1 588 M€**", "ameli, reconstitué"],
   ["4. Part non exonérante", "3 ÷ (3 + 1) : la dépense non exonérante est le triple de l’exonérante", "**75 %**", "Cnam 2023, citée par le Sénat"],
   ["5. Brut", "1 588 × 75 %", "**1 191 M€**", "calcul"]],
  [4.0, 6.0, 3.3, 3.3])
P("Pourquoi 365 : la Sécurité sociale paie encore la première année. Un arrêt de 517 jours en perd donc 152.")
H("D’où viennent les pourcentages", 3)
B("**75 % (retenu)** : publié, et il compare les deux seuls groupes qui restent après un an. Sa faiblesse : il porte sur toutes les durées.",
  "**68 % (contrôle DAMIR)** : 4 959 M€ d’IJ maladie de plus de 3 mois, dont 1 596 M€ en ALD exonérante. Le reste (3 363 M€) est « pas codé exonérant », pas « non exonérant » : il contient aussi des arrêts sans ALD, donc la part est peut-être trop haute.",
  "**58 % (minimum)** : si tout l’exonérant de la Cnam (1,06 Md€) était dans les arrêts de plus d’un an (2,49 Md€ en 2023). Environ 42 % avec l’exonérant de DAMIR.",
  "**2027** : 283 M€ bruts dans la lecture large, celle que donnent les commentaires (arrêts qui atteignent 6 mois après le 15/10/2026) ; 28 M€ dans la lecture stricte. L’État annonce 100 M€.",
  "**L’écart avec l’État** : pour une mesure proche (PLFSS 2026, supprimée), il annonçait 600 M€ la 3e année, environ la moitié de notre brut. Inexpliqué : passage en invalidité, part trop haute, adaptation, périmètre. Aucun net n’est donc calculé.")
H("Ce que chaque base apporte", 3)
T(["", "ameli (arrêts de travail)", "DAMIR"],
  [["Durée, nombre d’arrêts", "oui", "non"], ["ALD exonérante", "non", "oui"], ["ALD non exonérante", "non", "non (code 47 vide)"], ["Âge et sexe selon l’ALD, prescripteur, caisse", "non", "oui"]],
  [6.6, 5.0, 5.0])
H("L’effet pour l’assureur", 3)
P("Pour 1 € d’IJ supprimé, avec 50 d’IJ, 80 garantis et 30 de complément (illustration, **hypothèses sans source**) : le contrat qui suit la Sécu économise 0,60 € ; celui qui déduit une IJ reconstituée ne bouge pas ; celui qui garantit un total paie 1 € de plus.")

H("2. Dentaire : le raisonnement", 2)
P("**La question** : combien coûte un ticket modérateur relevé de 10 points, et retrouve-t-on les 510 M€ ?")
P("**L’idée** : 60 % est le taux de droit commun depuis octobre 2023. Toute ligne dentaire remboursée à 60 % est touchée par un relèvement. Une ligne à 100 % (ALD, maternité, prévention) ne l’est pas.")
H("Le calcul, étape par étape", 3)
T(["Étape", "Calcul", "Résultat 2024"],
  [["1. Base du grand poste Dentaire, à 60 %", "Open DAMIR, prestation de référence", "4 251 M€"],
   ["2. + consultations, radios, chirurgie de dentiste", "codes de chirurgien-dentiste, à 60 %", "+ 981 M€"],
   ["3. Base complète", "4 251 + 981", "**5 232 M€**"],
   ["4. Transfert pour +10 points", "5 232 × 10 %", "**523 M€**"],
   ["5. Pour +20 points (taux à 60 %)", "5 232 × 20 %", "1 046 M€"]],
  [7.2, 6.2, 3.2], right=(2,))
P("**Correction du premier calcul** (423 M€) : il oubliait les 981 M€ de consultations, radios et chirurgie, rangés hors du grand poste Dentaire. Il fallait alors projeter jusqu’en 2027 pour rejoindre 510 M€ ; ce n’est plus nécessaire.")
H("Est-ce crédible ?", 3)
B("**Contre 510 M€** : notre périmètre complet 2024 donne 523 M€, soit 2,6 % de plus. Le chiffre correspond à +10 points, pas à +20 (1 046 M€).",
  "**Contre la réforme de 2023** (70 → 60 %) : la même méthode donne 523 M€ aux volumes 2024, contre 500 M€ avancés à l’époque (+4,6 %). Sans les consultations, on tombe à 425 M€ (−15 %). C’est un indice, pas une preuve.",
  "**Ce qu’on ne sait pas** : l’hypothèse de la Mutualité française. Hors 100 % santé, nos 2024 tombent à 441 M€, mais projetés en 2027 ils redonnent 496 M€. Les deux lectures approchent 510.")
H("Les variantes", 3)
T(["Périmètre, +10 points", "2024", "2025", "Projeté 2027"],
  [["Complet", "**523**", "543", "585"], ["Hors 100 % santé", "441", "461", "496"], ["Hors C2S", "449", "462", "497"], ["Hors les deux", "383", "397", "428"],
   ["Reste aux contrats (complet − C2S − Alsace-Moselle)", "**≈ 432**", "", ""]],
  [8.6, 2.6, 2.6, 2.8], right=(1, 2, 3))
P("En M€. La projection prend la croissance 2024-2025 (+3,8 % par an), sur une année 2025 encore incomplète. En 2023, le 100 % santé était passé de 70 à 60 % comme le reste.")
pic("dent", 12)
P("Répartition du transfert de 523 M€ par famille d’actes. Par habitant, le transfert est le plus élevé entre 50 et 69 ans et en Paca et Corse.")
pic("age", 9.5)
P("Transfert par habitant et par an, +10 points, soins 2024. Par habitant et non par assuré ; ces écarts décrivent des âges, jamais des personnes.")

H("3. Ce qui est solide, ce qui ne l’est pas", 2)
T(["Chiffre", "Solidité", "Pourquoi"],
  [["Arrêts longs, durées, prix", "Forte", "Données publiées par ameli"],
   ["1,59 Md€ après un an", "Assez forte", "Reconstitué : suppose les années semblables"],
   ["75 % non exonérantes", "Moyenne", "Publié par la Cnam, mais toutes durées"],
   ["1,2 Md€ brut", "**Faible**", "Environ deux fois le chiffre de l’État, écart inexpliqué"],
   ["523 M€ dentaire", "Assez forte", "Mesuré ; mais le périmètre du texte n’a pas été lu"],
   ["Effet assureur (arrêts longs)", "**Hypothèse**", "Clauses non lues"]],
  [4.8, 3.2, 8.6])

H("4. Le plan", 2)
N("**Lire les deux décrets sur Légifrance** : article 3 du 2026-866 (transition), périmètre du 2026-809 (100 % santé, chirurgie). À faire avant toute diffusion.",
  "**Trouver la part observée** des ALD non exonérantes : rapport Cnam « Charges et produits pour 2026 ». Elle remplace le 75 % et le classeur se recalcule seul.",
  "**Vérifier le taux de l’Uncam** le jour de l’envoi : il n’était pas publié dans les sources lues le 25/11/2026.",
  "**Demander à Charlène les clauses types** des contrats, et à Quynh-Le si elle veut le chiffre tout compris (523) ou hors C2S et Alsace-Moselle (≈ 432).",
  "**Ensuite seulement** : l’écran « Simuler une réforme » dans l’outil (seuil, part, contrat ; ticket modérateur).")

H("5. Ce qui est intéressant à mettre en avant", 2)
T(["À montrer", "Pourquoi ça marche", "Où"],
  [["**2 % des arrêts terminés, 25 % de la dépense**", "Le contraste qui fait comprendre la réforme", "Arrêts longs"],
   ["**Le code officiel est vide**", "0,1 M€ lu, ~3 Md€ cités par le Sénat : il faut estimer", "Arrêts longs"],
   ["**Le signe dépend de la clause**", "Même réforme : − 0,60 € ou + 1 € pour l’assureur", "Arrêts longs"],
   ["**523 M€ contre 510 M€**", "On retrouve un chiffre public avec nos données", "Dentaire"],
   ["**+10,40 € sur une dévitalisation de molaire**", "Concret pour un assuré", "Dentaire"],
   ["**50-69 ans : 9,9 € par habitant**", "Aide à cibler l’information", "Dentaire"]],
  [6.2, 7.4, 3.0])
H("À ne pas dire au client", 3)
B("« Le taux est de 50 % » : il n’était pas publié dans nos sources au 25/11/2026.", "Notre 1,2 Md€ et nos parts (75 %, 68 %) : l’écart avec l’État n’est pas expliqué.",
  "« Votre contrat gagne ou perd X » sans avoir lu la clause.", "Un pourcentage de hausse de cotisation : aucune de nos sources ne le chiffre.")

P("Calculs : livrables/chantier3_ald/ALD_non_exonerantes_calcul.xlsx et livrables/chantier2_dentaire/Dentaire_decret_2026-809_calcul.xlsx (formules vivantes). Données : ameli, Open DAMIR.")

# =============================================================== PARTIE 2
page()
H("Partie 2 — Ce qu’on peut donner au client (information)", 1)
P("État des informations au 25 novembre 2026.")

H("Fiche A. Arrêts de travail longs", 2)
P("**En une phrase** : depuis le 15 octobre 2026, les nouveaux arrêts pour une affection de longue durée non exonérante ne sont indemnisés par la Sécurité sociale qu’un an, au lieu de trois.")
T(["Question", "Réponse"],
  [["Qui ?", "Salariés arrêtés plus de 6 mois pour une maladie qui n’ouvre pas le 100 % (certains troubles anxieux, dépressifs ou du dos). Les ALD exonérantes gardent 3 ans."],
   ["Quand ?", "Arrêts prescrits dès le 15/10/2026. Les arrêts en cours basculent s’ils atteignent 6 mois après cette date. Les ALD déjà reconnues au 15/10/2026 gardent 3 ans."],
   ["Ensuite ?", "Un an de travail est nécessaire pour rouvrir des droits. Une invalidité ou une reprise peut intervenir plus tôt."],
   ["Combien ?", "L’État attend 100 M€ d’économie en 2027. Les arrêts de plus d’un an sont 2 % des arrêts et 25 % de la dépense d’IJ (2,8 Md€ en 2024)."],
   ["Effet sur le contrat ?", "Il dépend de la façon dont l’IJ de la Sécurité sociale est déduite : le contrat peut économiser, rester neutre ou payer davantage."]],
  [3.2, 13.4])
P("**Exemple** : 2 200 € brut, arrêt de 731 jours à partir du 1er novembre 2026. IJ de 36,16 € par jour. Avant : 26 433 € versés par la Sécurité sociale. Après : 13 198 €. Perte : 13 235 €.")
T(["Sur les 366 jours perdus, si le contrat…", "L’assureur paie", "Écart"],
  [["(avant la réforme, garantie de 80 %)", "7 942 €", "—"], ["suit la Sécurité sociale", "0 €", "− 7 942 €"], ["déduit une IJ théorique", "7 942 €", "0 €"], ["garantit le total", "21 177 €", "+ 13 235 €"]],
  [9.0, 3.8, 3.8], right=(1, 2))
P("**À vérifier dans votre contrat**")
B("La clause de déduction de l’IJ : versée, ou théorique (reconstituée) ?", "La durée maximale des prestations et le relais en invalidité.", "Le maintien de salaire prévu par votre accord ou votre convention collective.",
  "L’information à donner aux salariés : leur revenu peut baisser au bout d’un an d’arrêt.")

H("Fiche B. Soins dentaires", 2).paragraph_format.page_break_before = True
P("**En une phrase** : au 1er janvier 2027, la part que l’assurance maladie ne rembourse pas sur les soins dentaires passerait de 40 % à 50 % (cible annoncée ; le décret autorise 50 à 60 %, taux définitif à confirmer).")
T(["Acte", "Ticket modérateur à 40 %", "à 50 %", "Écart"],
  [["Consultation (≈ 23 €)", "9,20 €", "11,50 €", "+ 2,30 €"], ["Détartrage (28,92 €)", "11,57 €", "14,46 €", "+ 2,89 €"],
   ["Carie, une face (30,74 €)", "12,30 €", "15,37 €", "+ 3,07 €"], ["Dévitalisation d’une molaire (104 €)", "41,60 €", "52,00 €", "+ 10,40 €"]],
  [7.0, 3.6, 2.8, 3.2], right=(1, 2, 3))
B("**Ce qui ne change pas (annoncé)** : soins liés à une ALD exonérante, rendez-vous M’T dents, panier 100 % santé sans reste à charge.",
  "**Pour un salarié couvert** : un contrat responsable prend en principe en charge le ticket modérateur, donc la facture chez le dentiste ne devrait pas bouger, hors dépassements.",
  "**Pour le contrat** : plus de prestations à payer. Le transfert total est d’environ 510 à 520 M€ par an, toutes complémentaires et C2S comprises.",
  "**À vérifier** : le niveau de la garantie dentaire (en % de la base ou en euros), le 100 % santé, l’effet sur les cotisations 2027.")
H("Questions probables", 3)
T(["Question du client", "Réponse"],
  [["Cela touche-t-il les arrêts en cours ?", "Oui s’ils atteignent 6 mois après le 15/10/2026. Non si l’ALD était déjà reconnue à cette date."],
   ["Faut-il changer nos garanties ?", "D’abord lire la clause de déduction de l’IJ et celle du dentaire. Nous pouvons le faire avec vous."],
   ["Les cotisations vont-elles monter ?", "Possible pour le dentaire, mais aucune de nos sources ne le chiffre. Pour les arrêts longs, cela dépend de la clause."],
   ["Y a-t-il d’autres mesures ?", "Trois décrets voisins : dispositifs médicaux, transports, médicaments. Transfert cumulé annoncé, dentaire compris : 1,4 à 1,5 Md€ par an (Unocam)."]],
  [5.6, 11.0])

H("Sources", 2)
for label, url in (
        ("Sénat, rapport n° 131 (2025-2026), article 29 : chiffres Cnam et mesure du PLFSS 2026", "https://www.senat.fr/rap/l25-131-22/l25-131-220.html"),
        ("Annexe 5 du PLFSS 2027 : 100 M€ en 2027", "https://www.securite-sociale.fr/files/live/sites/SSFR/files/medias/PLFSS/2027/annexe-5-PLFSS-2027-Partie-I.pdf"),
        ("Sancy Avocats : commentaire du décret ALD non exonérante", "https://www.sancy-avocats.com/academie/ald-non-exonerante"),
        ("Egora (18/09/2026) : règle de transition, chiffres Cnam", "https://www.egora.fr/actus-pro/politiques/arrets-maladie-la-duree-dindemnisation-officiellement-reduite-un-pour-les-ald"),
        ("Service-Public F3053 : calcul de l’IJ, maintien employeur", "https://www.service-public.gouv.fr/particuliers/vosdroits/F3053"),
        ("Question écrite n° 18417 (29/09/2026) : 510 M€", "https://questions.assemblee-nationale.fr/q17/17-18417QE.htm"),
        ("Question écrite n° 18871 (13/10/2026) : 1,4 à 1,5 Md€, Unocam", "https://questions.assemblee-nationale.fr/q17/17-18871QE.htm"),
        ("Question écrite n° 9527 (2023) : 500 M€ pour la réforme de 2023", "https://questions.assemblee-nationale.fr/q16/16-9527QE.htm"),
        ("Selectra (23/10/2026) : taux non publié, tarifs", "https://selectra.info/assurance/actualites/marche/dentaire-2027-taux-uncam-delai-22-octobre"),
        ("Caducee.net (09/09/2026) : les quatre décrets", "https://www.caducee.net/actualite-medicale/16954/deremboursements-en-2027-les-nouvelles-bornes-sont-fixees-les-taux-restent-a-decider.html"),
        ("PRO BTP (04/11/2026)", "https://www.probtp.com/particuliers/conseils/sante/soins-dentaires-comment-rester-bien-rembourse-en-2027.html"),
        ("Inizys : calendrier et contrats responsables", "https://www.inizys-mutuelle.fr/complementaire-sante-2027-ticket-moderateur-taxe/")):
    link(label, url)
d.save(out)
