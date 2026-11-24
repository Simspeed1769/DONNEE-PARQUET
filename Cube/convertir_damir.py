# -*- coding: utf-8 -*-
"""
===================================================================
  CONVERTISSEUR OPEN DAMIR : .csv.gz  ->  .parquet  - Forsides - V5
===================================================================
Arborescence attendue :  Annee_Damir/2015/A201501.csv.gz ... /2025/...
Placer ce script + le .bat DANS le dossier Annee_Damir.

CETTE ETAPE EST DEVENUE FACULTATIVE : construire_cube.py lit directement
les .csv.gz. Convertir ne sert qu'a reconstruire plusieurs fois sans les
relire, au prix d'une place disque importante (a mesurer sur un mois).
Ce fichier doit RESTER a cote de construire_cube.py, qui s'en sert.

Ce que la V5 change par rapport a la V4 :
  - toutes les variables sont gardees (19 sur 55 auparavant) ;
  - un parquet par MOIS et non par annee : reprise fine apres coupure ;
  - chaque fichier est lu selon SON en-tete, car le schema d'Open DAMIR
    change en 08/2023 et en 10/2024. Une variable absente devient vide ;
  - plus de `ignore_errors` : la V4 pouvait, en dernier recours, supprimer
    des lignes fautives sans le dire. Une ligne courte est completee.
"""
import glob
import gzip
import os
import shutil
import sys
import time

import duckdb

# ------------------------------------------------------------ PARAMETRES
RACINE = "."
DOSSIER_SORTIE = "parquet_mois"
ANNEES = None            # ["2024", "2025"] pour limiter ; None = toutes
MEMOIRE = "6GB"
DISQUE_MINI_GO = 10      # arret propre en dessous

# ------------------------------------------------------------- VARIABLES
# Codes : lus comme du texte, puis convertis en entiers.
CODES = [
    # periode
    "FLX_ANN_MOI", "SOI_ANN", "SOI_MOI",
    # prestation
    "PRS_NAT", "PRS_REM_TYP", "CPT_ENV_TYP", "ASU_NAT", "ATT_NAT", "EXO_MTF",
    "CPL_COD", "PRS_PPU_SEC", "PRS_FJH_TYP", "PRS_PDS_QCP", "ETE_IND_TAA",
    "DRG_AFF_NAT", "TOP_PS5_TRG",
    # beneficiaire
    "AGE_BEN_SNDS", "BEN_SEX_COD", "BEN_RES_REG", "BEN_CMU_TOP",
    "BEN_QLT_COD", "MTM_NAT",
    # organisme qui rembourse
    "ORG_CLE_REG",
    # executant
    "PSE_ACT_CAT", "PSE_SPE_SNDS", "PSE_ACT_SNDS", "PSE_STJ_SNDS",
    "EXE_INS_REG", "ETE_REG_COD", "ETE_TYP_SNDS", "ETE_CAT_SNDS",
    "DDP_SPE_COD", "MDT_TYP_COD", "MFT_COD",
    # prescripteur
    "PSP_ACT_CAT", "PSP_SPE_SNDS", "PSP_ACT_SNDS", "PSP_STJ_SNDS",
    "PRE_INS_REG", "ETP_REG_COD", "ETP_CAT_SNDS",
]
# Montants utilises par les cubes : lus STRICTEMENT. Une valeur illisible
# arrete le script au lieu de disparaitre d'une somme.
MONTANTS = ["PRS_REM_MNT", "PRS_REM_BSE", "FLT_PAI_MNT", "FLT_DEP_MNT",
            "FLT_ACT_QTE", "FLT_ACT_NBR"]
# Autres nombres : lecture tolerante.
AUTRES_NOMBRES = ["PRS_REM_TAU", "FLT_REM_MNT", "FLT_ACT_COG", "PRS_PAI_MNT",
                  "PRS_DEP_MNT", "PRS_ACT_QTE", "PRS_ACT_NBR", "PRS_ACT_COG"]

TOUTES = CODES + MONTANTS + AUTRES_NOMBRES

# Sans elles, un cube serait faux : le script refuse le fichier.
INDISPENSABLES = ["FLX_ANN_MOI", "SOI_ANN", "SOI_MOI", "PRS_NAT", "ASU_NAT",
                  "EXO_MTF", "AGE_BEN_SNDS", "BEN_SEX_COD", "BEN_RES_REG",
                  "CPT_ENV_TYP", "PRS_REM_TYP", "PRS_PPU_SEC",
                  "ETE_TYP_SNDS", "MDT_TYP_COD", "ETE_IND_TAA"] + MONTANTS


# ------------------------------- LECTURE (partagee avec construire_cube.py)
def chemin(p):
    return os.path.abspath(p).replace("\\", "/").replace("'", "''")


def connexion():
    con = duckdb.connect()
    con.execute("SET preserve_insertion_order=false")
    con.execute("SET memory_limit='%s'" % MEMOIRE)
    con.execute("PRAGMA threads=%d" % max(2, (os.cpu_count() or 4) - 2))
    os.makedirs("tmp_duckdb", exist_ok=True)
    con.execute("SET temp_directory='%s'" % chemin("tmp_duckdb"))
    return con


def libre_go():
    return shutil.disk_usage(os.path.abspath(RACINE)).free / 1e9


def fichiers_mois(annees=None):
    """{'A202412': chemin} pour tous les mois presents, dans l'ordre."""
    trouves = {}
    for motif in ("A*.csv", "A*.csv.gz"):        # le .gz l'emporte
        for f in glob.glob(os.path.join(RACINE, "20*", motif)):
            mois = os.path.basename(f).split(".")[0]
            if len(mois) == 7 and mois[1:].isdigit():
                trouves[mois] = f
    if annees:
        trouves = {m: f for m, f in trouves.items() if m[1:5] in annees}
    return dict(sorted(trouves.items()))


def lire_entete(fichier):
    """Noms de colonnes reels. Verifie au passage que c'est un vrai gzip."""
    with open(fichier, "rb") as f:
        magie = f.read(4)
    if magie[:2] == b"PK" or magie[:3] == b"Rar":
        raise ValueError("%s est une archive zip/rar renommee : "
                         "la retelecharger" % fichier)
    ouvre = gzip.open if magie[:2] == b"\x1f\x8b" else open
    with ouvre(fichier, "rt", encoding="utf-8-sig", errors="replace") as f:
        ligne = f.readline().rstrip("\r\n")
    if ";" not in ligne:
        raise ValueError("%s : separateur inattendu (%s)" % (fichier, ligne[:80]))
    return [c.strip().strip('"') for c in ligne.split(";")]


def verifier_entete(fichier, entete):
    manque = [c for c in INDISPENSABLES if c not in entete]
    if manque:
        raise ValueError("%s : colonnes indispensables absentes : %s"
                         % (fichier, ", ".join(manque)))


def lecture_csv(fichier, entete):
    # Le dialecte est dicte, jamais devine. null_padding complete les lignes
    # courtes (il y en a dans A202301) ; SURTOUT PAS ignore_errors, qui les
    # supprimerait en silence.
    types = ", ".join("'%s': '%s'" % (c, "DOUBLE" if c in MONTANTS else "VARCHAR")
                      for c in entete if c)
    with open(fichier, "rb") as f:
        gz = f.read(2) == b"\x1f\x8b"
    return ("read_csv('%s', delim=';', header=true, types={%s}, "
            "null_padding=true, ignore_errors=false, compression='%s')"
            % (chemin(fichier), types, "gzip" if gz else "none"))


def projection(entete, colonnes):
    morceaux = []
    for c in colonnes:
        t = "DOUBLE" if c in MONTANTS or c in AUTRES_NOMBRES else "BIGINT"
        if c not in entete:
            morceaux.append("CAST(NULL AS %s) AS %s" % (t, c))
        elif c in MONTANTS:
            morceaux.append(c)
        else:
            morceaux.append("TRY_CAST(trim(%s) AS %s) AS %s" % (c, t, c))
    return ", ".join(morceaux)


def convertir_mois(con, fichier, sortie, colonnes=None):
    """Un fichier mensuel -> un parquet, ecrit d'un bloc (jamais tronque)."""
    entete = lire_entete(fichier)
    verifier_entete(fichier, entete)
    tmp = sortie + ".tmp"
    if os.path.exists(tmp):
        os.remove(tmp)
    con.execute("COPY (SELECT %s FROM %s) TO '%s' "
                "(FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 500000)"
                % (projection(entete, colonnes or TOUTES),
                   lecture_csv(fichier, entete), chemin(tmp)))
    os.replace(tmp, sortie)


# ------------------------------------------------------------ PROGRAMME
def main():
    mois = fichiers_mois(ANNEES)
    if not mois:
        print("Aucun fichier A*.csv.gz dans les dossiers d'annees.")
        return
    os.makedirs(DOSSIER_SORTIE, exist_ok=True)
    con = connexion()
    print("%d mois a convertir - disque libre %.0f Go" % (len(mois), libre_go()))
    for i, (nom, fichier) in enumerate(mois.items(), 1):
        sortie = os.path.join(DOSSIER_SORTIE, nom + ".parquet")
        if os.path.exists(sortie):
            print("  [%d/%d] %s : deja converti" % (i, len(mois), nom))
            continue
        if libre_go() < DISQUE_MINI_GO:
            print("ARRET : moins de %d Go libres. Les mois deja convertis "
                  "restent utilisables." % DISQUE_MINI_GO)
            return
        t0 = time.time()
        convertir_mois(con, fichier, sortie)
        print("  [%d/%d] %s : %.0f Mo en %.0f s"
              % (i, len(mois), nom, os.path.getsize(sortie) / 1e6,
                 time.time() - t0))
        sys.stdout.flush()
    print("Termine. construire_cube.py lira ces parquets a la place des csv.gz.")


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(errors="replace")
        main()
    except Exception:
        import traceback
        print("\nERREUR - copier le message ci-dessous :")
        traceback.print_exc()
        sys.exit(1)
