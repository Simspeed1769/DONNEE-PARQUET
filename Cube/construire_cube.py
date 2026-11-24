# -*- coding: utf-8 -*-
"""
===================================================================
  CUBES DAMIR : csv.gz  ->  cubes parquet              - Forsides - V5
===================================================================
A placer DANS le dossier Annee_Damir, A COTE de convertir_damir.py.

  tester_un_mois.bat   -> quelques minutes : mesure, ne construit rien
  construire_cube.bat  -> plusieurs heures : construit tous les cubes

Un seul cube avec les 55 variables serait presque aussi gros que la base.
La V5 fait donc plusieurs cubes, chacun autour d'une question :

  cube_general        base des deux suivants (reste dans ce dossier)
  cube_damir_compact  general, a l'annee de soins       -> outil
  cube_reglement      general, a l'annee de reglement   -> outil
  cube_delais         cadence de liquidation            -> outil
  cube_arrets         arrets de travail (chantier 3)
  cube_tarif          taux de remboursement (chantier 2)
  cube_praticiens     executants et prescripteurs
  cube_etablissements etablissements executants

REPRENABLE : chaque mois produit une part sur le disque ; une part deja
ecrite est sautee. Modifier les cles d'un cube change la signature de ses
parts : elles sont refaites, jamais melangees aux anciennes.

NOUVEAU PAR RAPPORT A LA V3
  exo  motif d'exoneration COMPLET (47 = ALD non exonerante, L324).
       L'ancien indicateur ald (0/1) est conserve a l'identique.
  c2s  top C2S / CMU-C (definition modifiee en avril 2021)
  nbr  denombrement (FLT_ACT_NBR), en plus de la quantite (qte)
"""
import csv
import hashlib
import os
import shutil
import sys
import time

import convertir_damir as lecture

# ------------------------------------------------------------ PARAMETRES
ANNEES = None            # None = toutes. Ne pas limiter pour l'outil : un
                         # compact partiel ferait disparaitre des annees.
PARTS = "cube_parts5"
SORTIE = "cubes_sortie"
MOIS_TEST = "A202412"
DISQUE_MINI_GO = 10
REFERENCE = "controle_reference.csv"   # totaux de l'ancien cube

# -------------------------------------------- CLES : nom -> expression SQL
EXPR = {
    "soi_ann": "CAST(SOI_ANN AS INTEGER)", "soi_moi": "CAST(SOI_MOI AS INTEGER)",
    "flx": "CAST(FLX_ANN_MOI AS INTEGER)",
    "prs_nat": "PRS_NAT", "asu_nat": "ASU_NAT", "age": "AGE_BEN_SNDS",
    "sexe": "BEN_SEX_COD", "region": "BEN_RES_REG", "env": "CPT_ENV_TYP",
    "ald": "CASE WHEN EXO_MTF BETWEEN 41 AND 46 THEN 1 ELSE 0 END",
    "exo": "EXO_MTF", "c2s": "BEN_CMU_TOP", "qlt": "BEN_QLT_COD",
    "mtm": "MTM_NAT", "sec": "PRS_PPU_SEC", "rem_typ": "PRS_REM_TYP",
    "rem_tau": "PRS_REM_TAU", "att_nat": "ATT_NAT", "cpl": "CPL_COD",
    "fjh": "PRS_FJH_TYP", "parcours": "PRS_PDS_QCP", "dest": "DRG_AFF_NAT",
    "org_reg": "ORG_CLE_REG", "top_ps5": "TOP_PS5_TRG",
    "ete_typ": "ETE_TYP_SNDS", "ete_cat": "ETE_CAT_SNDS",
    "ete_reg": "ETE_REG_COD", "ddp": "DDP_SPE_COD", "mdt": "MDT_TYP_COD",
    "mft": "MFT_COD", "taa": "ETE_IND_TAA",
    "pse_cat": "PSE_ACT_CAT", "pse_spe": "PSE_SPE_SNDS",
    "pse_act": "PSE_ACT_SNDS", "pse_stj": "PSE_STJ_SNDS",
    "exe_reg": "EXE_INS_REG",
    "psp_cat": "PSP_ACT_CAT", "psp_spe": "PSP_SPE_SNDS",
    "psp_act": "PSP_ACT_SNDS", "psp_stj": "PSP_STJ_SNDS",
    "pre_reg": "PRE_INS_REG", "etp_cat": "ETP_CAT_SNDS",
    "etp_reg": "ETP_REG_COD",
}

MESURES = [
    ("rem", "sum(PRS_REM_MNT)"),
    ("bse", "sum(PRS_REM_BSE)"),
    ("dep", "sum(FLT_PAI_MNT)"),
    ("depas", "sum(FLT_DEP_MNT)"),
    ("qte", "sum(FLT_ACT_QTE)"),
    ("rem_ref", "sum(CASE WHEN PRS_REM_TYP = 0 THEN PRS_REM_MNT END)"),
    ("bse_ref", "sum(CASE WHEN PRS_REM_TYP = 0 THEN PRS_REM_BSE END)"),
    ("rem_neg", "sum(CASE WHEN PRS_REM_MNT < 0 THEN PRS_REM_MNT END)"),
    ("nb", "CAST(count(*) AS DOUBLE)"),
    ("nbr", "sum(FLT_ACT_NBR)"),
]

# ------------------------------------------------- FILTRE ARRETS DE TRAVAIL
# Le grand poste « Indemnites Journalieres » de la transco, plus les pensions
# d'invalidite. Toute la plage 6000-6999 est prise : un code d'IJ cree plus
# tard y tombera sans qu'on ait a toucher au script.
F_ARRETS = ("(PRS_NAT BETWEEN 6000 AND 6999 OR PRS_NAT IN "
            "(1062,1063,1064,4353,7111,7112,9115,9116,9131))")
F_SOINS = "NOT " + F_ARRETS

# ------------------------------------------------------------- LES CUBES
CUBES = {
    # Sans le mois de soins : mesure le 24/11/2026, il triplait la taille des
    # parts (102 Mo par mois) et aucun ecran ne le lit. Le mois reste dans
    # cube_delais et cube_arrets ; mdt et taa dans cube_etablissements.
    "cube_general": dict(cles=[
        "soi_ann", "prs_nat", "asu_nat", "age", "sexe", "region", "env",
        "ald", "sec", "ete_typ", "exo", "c2s"]),
    "cube_delais": dict(mesures=["rem"], cles=[
        "soi_ann", "soi_moi", "flx", "prs_nat"]),
    "cube_arrets": dict(filtre=F_ARRETS, flux=True, cles=[
        "soi_ann", "soi_moi", "prs_nat", "asu_nat", "att_nat", "exo", "ald",
        "age", "sexe", "qlt", "c2s", "region", "org_reg", "dest", "psp_cat",
        "psp_spe", "rem_typ", "mtm", "rem_tau"]),
    "cube_tarif": dict(filtre=F_SOINS, cles=[
        "soi_ann", "prs_nat", "asu_nat", "env", "rem_typ", "rem_tau", "exo",
        "c2s", "mtm", "age", "sexe", "region", "pse_spe", "cpl", "top_ps5"]),
    "cube_praticiens": dict(filtre=F_SOINS, cles=[
        "soi_ann", "prs_nat", "sec", "pse_cat", "pse_spe", "pse_act",
        "pse_stj", "exe_reg", "psp_cat", "psp_spe", "psp_act", "psp_stj",
        "pre_reg", "etp_cat", "etp_reg", "parcours"]),
    "cube_etablissements": dict(
        filtre="ETE_TYP_SNDS <> 99 AND " + F_SOINS,
        cles=["soi_ann", "prs_nat", "asu_nat", "sec", "ete_typ", "ete_cat",
              "ete_reg", "ddp", "mdt", "mft", "taa", "fjh", "exo", "age",
              "sexe"]),
}

# Derives : agreges depuis le cube general, sans relire la source.
COMPACT = ["soi_ann", "prs_nat", "asu_nat", "age", "sexe", "region", "env",
           "ald", "sec", "ete_typ", "exo", "c2s"]
REGLEMENT = [c for c in COMPACT if c != "soi_ann"]
M_OUTIL = ["rem", "bse", "dep", "depas", "qte", "rem_ref", "bse_ref",
           "rem_neg", "nbr"]

# Filtre de l'ancien cube, repris a l'identique.
F_ANNEE = "SOI_ANN BETWEEN 2014 AND 2100"
# Colonnes lues dans la source : celles que les cles et mesures citent.
TEXTE = " ".join(list(EXPR.values()) + [e for _, e in MESURES])
COLONNES = [c for c in lecture.TOUTES if c in TEXTE]


# ------------------------------------------------------------- OUTILLAGE
def mesures_de(d):
    gardees = d.get("mesures") or [n for n, _ in MESURES]
    return [(n, e) for n, e in MESURES if n in gardees]


def requete(d, source, mois):
    cles = ["%s AS %s" % (EXPR[c], c) for c in d["cles"]]
    if d.get("flux"):
        cles.insert(0, "CAST(%s AS INTEGER) AS flx_ann" % mois[1:5])
    sel = ", ".join(cles + ["%s AS %s" % (e, n) for n, e in mesures_de(d)])
    ou = F_ANNEE + (" AND " + d["filtre"] if d.get("filtre") else "")
    return ("SELECT %s FROM read_parquet('%s') WHERE %s GROUP BY ALL"
            % (sel, lecture.chemin(source), ou))


def dossier_parts(nom):
    sig = requete(CUBES[nom], "x", "A200001")
    return os.path.join(PARTS, "%s_%s" % (
        nom, hashlib.md5(sig.encode("utf-8")).hexdigest()[:8]))


def noms_cles(nom):
    d = CUBES[nom]
    return (["flx_ann"] if d.get("flux") else []) + d["cles"]


def sortie(nom):
    return os.path.join(SORTIE, nom + ".parquet")


def ecrire(con, sql, cible):
    """Ecriture d'un bloc : une interruption ne laisse jamais de cube tronque."""
    tmp = cible + ".tmp"
    if os.path.exists(tmp):
        os.remove(tmp)
    con.execute("COPY (%s) TO '%s' (FORMAT PARQUET, COMPRESSION ZSTD, "
                "ROW_GROUP_SIZE 500000)" % (sql, lecture.chemin(tmp)))
    os.replace(tmp, cible)


def compte(con, f):
    return con.execute("SELECT count(*) FROM read_parquet('%s')"
                       % lecture.chemin(f)).fetchone()[0]


def lot(fichiers):
    return "[" + ", ".join("'%s'" % lecture.chemin(f) for f in fichiers) + "]"


def somme(mesures):
    return ", ".join("sum(%s) AS %s" % (m, m) for m in mesures)


def esp(n):
    return format(int(n), ",").replace(",", " ")


def bilan(con, cible, t0):
    print("  %-30s %14s lignes  %7.0f Mo  %4.0f s"
          % (os.path.basename(cible), esp(compte(con, cible)),
             os.path.getsize(cible) / 1e6, time.time() - t0))
    sys.stdout.flush()


def verifier_disque():
    if lecture.libre_go() < DISQUE_MINI_GO:
        raise SystemExit("ARRET : moins de %d Go libres. Liberer de la place "
                         "puis relancer, le travail fait est garde."
                         % DISQUE_MINI_GO)


def source_du_mois(con, mois, fichier):
    """Le parquet de convertir_damir.py s'il existe, sinon un temporaire."""
    archive = os.path.join(lecture.DOSSIER_SORTIE, mois + ".parquet")
    if os.path.exists(archive):
        return archive, False
    tmp = os.path.join(PARTS, "_source_%s.parquet" % mois)
    lecture.convertir_mois(con, fichier, tmp, COLONNES)
    return tmp, True


# ---------------------------------------------------- ETAPE 1 : les mois
def etape_mois(con, mois):
    print("Etape 1/3 - agregation mois par mois (%d mois)" % len(mois))
    for nom in CUBES:
        os.makedirs(dossier_parts(nom), exist_ok=True)
    for i, (m, fichier) in enumerate(mois.items(), 1):
        a_faire = [n for n in CUBES if not os.path.exists(
            os.path.join(dossier_parts(n), m + ".parquet"))]
        if not a_faire:
            continue
        verifier_disque()
        t0 = time.time()
        src, temporaire = source_du_mois(con, m, fichier)
        try:
            for n in a_faire:
                ecrire(con, requete(CUBES[n], src, m),
                       os.path.join(dossier_parts(n), m + ".parquet"))
        finally:
            if temporaire and os.path.exists(src):
                os.remove(src)
        print("  [%d/%d] %s : %.0f s - disque libre %.0f Go"
              % (i, len(mois), m, time.time() - t0, lecture.libre_go()))
        sys.stdout.flush()


# --------------------------------------------------- ETAPE 2 : la fusion
def fusionner(con, sources, cles, mesures, cible, axe):
    """Regroupe une valeur de `axe` a la fois, pour borner la memoire."""
    verifier_disque()
    t0 = time.time()
    src = lot(sources)
    valeurs = [r[0] for r in con.execute(
        "SELECT DISTINCT %s FROM read_parquet(%s) ORDER BY 1"
        % (axe, src)).fetchall()]
    bouts = []
    for v in valeurs:
        bout = "%s.%s.bout" % (cible, v)
        ecrire(con, "SELECT %s, %s FROM read_parquet(%s) WHERE %s = %s "
               "GROUP BY ALL" % (", ".join(cles), somme(mesures), src, axe, v),
               bout)
        bouts.append(bout)
    ecrire(con, "SELECT * FROM read_parquet(%s)" % lot(bouts), cible)
    for b in bouts:
        os.remove(b)
    bilan(con, cible, t0)


def etape_fusion(con, mois):
    print("\nEtape 2/3 - fusion")
    os.makedirs(SORTIE, exist_ok=True)

    def parts(nom, annee=None):
        return [os.path.join(dossier_parts(nom), m + ".parquet") for m in mois
                if annee is None or m[1:5] == annee]

    for nom, d in CUBES.items():
        fusionner(con, parts(nom), noms_cles(nom),
                  [n for n, _ in mesures_de(d)], sortie(nom),
                  "flx_ann" if d.get("flux") else "soi_ann")
    fusionner(con, [sortie("cube_general")], COMPACT, M_OUTIL,
              sortie("cube_damir_compact"), "soi_ann")

    # Reglement : l'annee de flux est celle du fichier, pas une colonne.
    t0, bouts, cible = time.time(), [], sortie("cube_reglement")
    for annee in sorted({m[1:5] for m in mois}):
        bout = "%s.%s.bout" % (cible, annee)
        ecrire(con, "SELECT CAST(%s AS INTEGER) AS flx_ann, %s, %s "
               "FROM read_parquet(%s) GROUP BY ALL"
               % (annee, ", ".join(REGLEMENT), somme(M_OUTIL),
                  lot(parts("cube_general", annee))), bout)
        bouts.append(bout)
    ecrire(con, "SELECT * FROM read_parquet(%s)" % lot(bouts), cible)
    for b in bouts:
        os.remove(b)
    bilan(con, cible, t0)


# ------------------------------------------------- ETAPE 3 : les controles
CONTROLEES = ["rem", "dep", "depas", "qte", "rem_ref", "bse_ref", "rem_neg"]


def proche(a, b):
    a, b = a or 0.0, b or 0.0
    return abs(a - b) <= max(1e-6 * abs(a), 0.01)


def totaux(con, nom):
    return con.execute("SELECT %s FROM read_parquet('%s')" % (
        ", ".join("sum(%s)" % m for m in CONTROLEES),
        lecture.chemin(sortie(nom)))).fetchone()


def comparer_reference(con, mois):
    """Nouveau cube contre ancien : annee de reglement x prestation."""
    if not os.path.exists(REFERENCE):
        print("  %s absent : pas de comparaison possible a l'ancien cube"
              % REFERENCE)
        return False
    annees = [m[1:5] for m in mois]
    complets = {a for a in set(annees) if annees.count(a) == 12}
    ref = {}
    with open(REFERENCE, newline="", encoding="utf-8") as h:
        for r in csv.DictReader(h, delimiter=";"):
            if r["flx_ann"] in complets:
                ref[(int(r["flx_ann"]), int(r["prs_nat"]))] = [
                    float(r[m]) for m in CONTROLEES]
    connus = {str(k[0]) for k in ref}
    neuf = {}
    for r in con.execute(
            "SELECT flx_ann, prs_nat, %s FROM read_parquet('%s') GROUP BY 1, 2"
            % (", ".join("sum(%s)" % m for m in CONTROLEES),
               lecture.chemin(sortie("cube_reglement")))).fetchall():
        if str(r[0]) in connus:
            neuf[(r[0], r[1])] = [x or 0.0 for x in r[2:]]
    zero = [0.0] * len(CONTROLEES)
    couples = set(ref) | set(neuf)
    ecarts = []
    for k in couples:
        for m, a, b in zip(CONTROLEES, ref.get(k, zero), neuf.get(k, zero)):
            if abs(a - b) > max(1e-6 * abs(a), 1.0):
                ecarts.append((abs(a - b), k, m, a, b))
    print("  ancien cube : %s couples annee x prestation compares, %d ecart(s)"
          % (esp(len(couples)), len(ecarts)))
    for _, k, m, a, b in sorted(ecarts, key=lambda e: -e[0])[:8]:
        print("     reglement %d, prestation %s, %s : ancien %.2f, nouveau %.2f"
              % (k[0], k[1], m, a, b))
    return not ecarts


def etape_controle(con, mois):
    print("\nEtape 3/3 - controles")
    general = totaux(con, "cube_general")
    resultats = []
    for n in ("cube_damir_compact", "cube_reglement"):
        resultats.append((n, all(
            proche(a, b) for a, b in zip(general, totaux(con, n)))))
    delais = con.execute("SELECT sum(rem) FROM read_parquet('%s')"
                         % lecture.chemin(sortie("cube_delais"))).fetchone()[0]
    resultats.append(("cube_delais", proche(general[0], delais)))
    # Arrets et soins doivent se partager exactement le cube general.
    for n in ("cube_tarif", "cube_praticiens"):
        s = [(a or 0) + (b or 0) for a, b in zip(
            totaux(con, "cube_arrets"), totaux(con, n))]
        resultats.append(("cube_arrets + " + n, all(
            proche(a, b) for a, b in zip(general, s))))
    for n, bon in resultats:
        print("  %-32s = cube general : %s" % (n, "OK" if bon else "ECART"))
    ok = all(bon for _, bon in resultats)
    ok = comparer_reference(con, mois) and ok

    print("  ALD non exonerante (exo = 47), IJ maladie, par annee de soins :")
    lignes = con.execute(
        "SELECT soi_ann, sum(rem)/1e6, sum(qte)/1e6 FROM read_parquet('%s') "
        "WHERE exo = 47 AND asu_nat = 10 GROUP BY 1 ORDER BY 1"
        % lecture.chemin(sortie("cube_arrets"))).fetchall()
    for r in lignes:
        print("     %d : %9.1f M EUR  %7.2f M journees"
              % (r[0], r[1] or 0, r[2] or 0))
    if not lignes:
        print("     AUCUNE LIGNE : le code 47 n'est pas porte par les IJ")
    print("\n" + ("TOUT EST BON." if ok else
                  "ATTENTION : au moins un ecart. NE PAS remplacer les cubes "
                  "de l'outil, envoyer cet ecran."))


# ------------------------------------------------------------ TEST 1 MOIS
def tester_entetes(mois):
    print("\n1. En-tetes des %d fichiers" % len(mois))
    schemas = {}
    for nom, f in mois.items():
        cols = tuple(c for c in lecture.lire_entete(f) if c)
        schemas.setdefault(cols, []).append(nom)
    for cols, noms in schemas.items():
        print("   %d colonnes : %d fichiers (%s a %s)"
              % (len(cols), len(noms), noms[0], noms[-1]))
        for titre, l in (
                ("attendues mais absentes", [c for c in lecture.TOUTES if c not in cols]),
                ("presentes, non lues", [c for c in cols if c not in lecture.TOUTES]),
                ("BLOQUANT", [c for c in lecture.INDISPENSABLES if c not in cols])):
            if l:
                print("      %-24s: %s" % (titre, ", ".join(l)))


def tester_arrets(con, part):
    a = lecture.chemin(part)
    print("\n4. Arrets de travail, assurance maladie : motif d'exoneration")
    print("   exo          IJ < 3 mois (6111)    IJ > 3 mois (6112)     journees")
    for x in con.execute(
            "SELECT exo, sum(CASE WHEN prs_nat=6111 THEN rem END)/1e6, "
            "sum(CASE WHEN prs_nat=6112 THEN rem END)/1e6, sum(qte)/1e6 "
            "FROM read_parquet('%s') WHERE prs_nat IN (6111, 6112) "
            "AND asu_nat = 10 GROUP BY 1 ORDER BY 1" % a).fetchall():
        print("   %-6s %17.2f M EUR %17.2f M EUR %9.3f M"
              % (x[0], x[1] or 0, x[2] or 0, x[3] or 0))
    print("   Part du montant des IJ en modalite inconnue ou sans objet :")
    for v, vides in (("region", "0,9,99"), ("org_reg", "0,9,99"),
                     ("psp_cat", "0,9,99"), ("psp_spe", "0,99"),
                     ("dest", "0,99"), ("qlt", "0,9")):
        x = con.execute(
            "SELECT 100*sum(CASE WHEN %s IS NULL OR %s IN (%s) THEN rem END)"
            "/nullif(sum(rem),0) FROM read_parquet('%s')"
            % (v, v, vides, a)).fetchone()[0]
        print("      %-10s %5.1f %%" % (v, x or 0))


def test(con):
    mois = lecture.fichiers_mois()
    if not mois:
        raise SystemExit("Aucun fichier A*.csv.gz dans les dossiers d'annees.")
    m = MOIS_TEST if MOIS_TEST in mois else list(mois)[-1]
    fichier = mois[m]
    os.makedirs(PARTS, exist_ok=True)
    print("TEST sur %s (%.0f Mo) - aucun cube n'est construit"
          % (m, os.path.getsize(fichier) / 1e6))
    tester_entetes(mois)

    print("\n2. Lecture du mois")
    entete = lecture.lire_entete(fichier)
    lecture.verifier_entete(fichier, entete)
    codes = [c for c in COLONNES if c in entete and c not in lecture.MONTANTS]
    r = con.execute("SELECT count(*), %s FROM %s" % (", ".join(
        "count(*) FILTER (WHERE trim(%s) <> '' AND "
        "TRY_CAST(trim(%s) AS DOUBLE) IS NULL)" % (c, c) for c in codes),
        lecture.lecture_csv(fichier, entete))).fetchone()
    pertes = ["%s (%s)" % (c, esp(n)) for c, n in zip(codes, r[1:]) if n]
    print("   %s lignes ; valeurs non numeriques : %s"
          % (esp(r[0]), ", ".join(pertes) or "aucune"))
    t0 = time.time()
    src, temporaire = source_du_mois(con, m, fichier)
    print("   parquet de travail : %.0f Mo en %.0f s"
          % (os.path.getsize(src) / 1e6, time.time() - t0))
    arrets = None
    try:
        print("\n3. Taille de chaque cube, pour ce seul mois")
        for n in CUBES:
            t0 = time.time()
            part = os.path.join(PARTS, "_test_%s.parquet" % n)
            ecrire(con, requete(CUBES[n], src, m), part)
            bilan(con, part, t0)
            if n == "cube_general":
                avant = [c for c in COMPACT if c not in ("exo", "c2s")]
                for titre, cles in (("compact actuel", avant),
                                    ("compact + exo", avant + ["exo"]),
                                    ("compact + exo + c2s", COMPACT)):
                    nb = con.execute(
                        "SELECT count(*) FROM (SELECT DISTINCT %s FROM "
                        "read_parquet('%s'))" % (", ".join(cles),
                                                 lecture.chemin(part))).fetchone()[0]
                    print("      %-26s %14s lignes" % (titre, esp(nb)))
            if n == "cube_arrets":
                arrets = part
            else:
                os.remove(part)
        tester_arrets(con, arrets)
    finally:
        for f in (arrets, src if temporaire else None):
            if f and os.path.exists(f):
                os.remove(f)
    print("\nDisque libre : %.0f Go. Envoyer tout cet ecran." % lecture.libre_go())


# ------------------------------------------------------------ PROGRAMME
def main():
    con = lecture.connexion()
    if "--test" in sys.argv:
        test(con)
        return
    mois = lecture.fichiers_mois(ANNEES)
    if not mois:
        raise SystemExit("Aucun fichier A*.csv.gz dans les dossiers d'annees.")
    t0 = time.time()
    print("%d mois (%s a %s) - disque libre %.0f Go"
          % (len(mois), list(mois)[0], list(mois)[-1], lecture.libre_go()))
    # Echouer ici coute une minute ; au 97e mois, des heures.
    for f in mois.values():
        lecture.verifier_entete(f, lecture.lire_entete(f))
    print("En-tetes verifies.\n")
    os.makedirs(PARTS, exist_ok=True)
    etape_mois(con, mois)
    etape_fusion(con, mois)
    etape_controle(con, mois)
    con.close()
    shutil.rmtree("tmp_duckdb", ignore_errors=True)
    print("Termine en %.0f min. Les cubes sont dans %s."
          % ((time.time() - t0) / 60, SORTIE))


if __name__ == "__main__":
    code = 0
    try:
        sys.stdout.reconfigure(errors="replace")
        main()
    except SystemExit as e:
        if e.code:
            print(e.code)
            code = 1
    except Exception:
        import traceback
        print("\nERREUR - copier le message ci-dessous :")
        traceback.print_exc()
        code = 1
    sys.exit(code)
