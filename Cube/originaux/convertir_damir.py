# -*- coding: utf-8 -*-
"""
═══════════════════════════════════════════════════════════════════
  CONVERTISSEUR OPEN DAMIR : .csv.gz  →  .parquet   · Forsides · V4
═══════════════════════════════════════════════════════════════════
Arborescence attendue :  Annee_Damir/2015/A201501.csv.gz ... /2025/...
Placer ce script + le .bat DANS le dossier Annee_Damir, double-clic.

V4 : le script diagnostique lui-même le format réel des fichiers
(vrai gzip ? zip renommé ? séparateur ? encodage ?) et essaie
plusieurs configurations de lecture jusqu'à trouver la bonne.
"""
import duckdb
import glob
import gzip as gzmod
import os
import sys
import time

# ─────────────────────────────────────────────── PARAMÈTRES
RACINE = "."
DOSSIER_SORTIE = "parquet"

# Années à convertir : ["2023"] ou ["2023","2024"]… None = toutes.
ANNEES = ["2024"]

# Liste validée sur le descriptif officiel 2023 (61 variables → 19 gardées).
# Mettre COLONNES = None pour tout garder (parquet ~3x plus gros).
COLONNES = [
    "FLX_ANN_MOI",       # mois de traitement / flux (AAAAMM)
    "SOI_ANN", "SOI_MOI",  # année / mois de SOIN (préférer pour l'analyse)
    "PRS_NAT",           # nature de prestation — la variable centrale
    "PRS_REM_TYP",       # type de remboursement (référence / TM C2S / AME…)
    "CPT_ENV_TYP",       # enveloppe : soins de ville vs hospitalisation…
    "ASU_NAT",           # nature d'assurance : maladie / AT-MP / maternité / invalidité
    "EXO_MTF",           # motif d'exonération du TM (codes 41-46 = ALD)
    "PRS_PPU_SEC",       # secteur public / privé
    "AGE_BEN_SNDS",      # tranche d'âge bénéficiaire (0-19 … 80+)
    "BEN_SEX_COD",       # sexe (1 H / 2 F / 9)
    "BEN_RES_REG",       # région de résidence
    "BEN_CMU_TOP",       # top C2S (ex-CMU-C ; définition modifiée en 2021)
    "PSE_SPE_SNDS",      # spécialité médicale de l'exécutant
    "FLT_ACT_QTE",       # quantité d'actes PRÉFILTRÉE (à utiliser pour compter)
    "FLT_PAI_MNT",       # dépense PRÉFILTRÉE (à utiliser pour la dépense)
    "FLT_DEP_MNT",       # dépassement PRÉFILTRÉ
    "PRS_REM_MNT",       # montant remboursé (utilisable sans filtre)
    "PRS_REM_BSE",       # base de remboursement (utilisable sans filtre)
]

# ─────────────────────────────── DIAGNOSTIC DU FORMAT RÉEL
def diagnostiquer(fichier):
    """Regarde les premiers octets + les 2 premières lignes réelles du fichier.
    Retourne (format, séparateur, aperçu) ; format ∈ gzip/zip/rar/brut."""
    with open(fichier, "rb") as f:
        magic = f.read(4)
    if magic[:2] == b"\x1f\x8b":
        fmt = "gzip"
    elif magic[:2] == b"PK":
        return "zip", None, None
    elif magic[:3] == b"Rar":
        return "rar", None, None
    else:
        fmt = "brut"        # fichier texte non compressé malgré le .gz ?
    ouvre = gzmod.open if fmt == "gzip" else open
    with ouvre(fichier, "rt", encoding="latin-1", errors="replace") as f:
        l1 = f.readline().rstrip("\r\n")
        l2 = f.readline().rstrip("\r\n")
    sep = max([";", ",", "\t", "|"], key=lambda s: l1.count(s))
    return fmt, sep, (l1, l2)


def choisir_options(con, fichier, sep):
    """Essaie plusieurs configurations read_csv, renvoie la première qui marche."""
    candidats = [
        f"delim='{sep}', header=true, encoding='latin-1'",
        f"delim='{sep}', header=true, encoding='latin-1', quote='\"', "
        f"strict_mode=false, null_padding=true, max_line_size=20000000",
        f"delim='{sep}', header=true",
        f"delim='{sep}', header=true, strict_mode=false, null_padding=true, "
        f"ignore_errors=true, max_line_size=20000000",
        "header=true",     # tout en auto-détection
    ]
    for opts in candidats:
        try:
            con.execute(f"DESCRIBE SELECT * FROM read_csv('{fichier}', {opts}, "
                        f"sample_size=2000)")
            return opts
        except Exception:
            continue
    return None

# ─────────────────────────────────────────────── CONVERSION
def convertir_annee(con, annee, fichiers, sortie, opts):
    liste = "[" + ", ".join(f"'{f}'" for f in fichiers) + "]"
    colonnes = "*" if not COLONNES else ", ".join(COLONNES)
    debut = time.time()
    con.execute(f"""
        COPY (
            SELECT {colonnes}
            FROM read_csv({liste}, {opts},
                          union_by_name=true, sample_size=200000)
        ) TO '{sortie}'
        (FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 500000)
    """)
    duree = time.time() - debut
    n = con.execute(f"SELECT count(*) FROM read_parquet('{sortie}')").fetchone()[0]
    taille = os.path.getsize(sortie) / 1e6
    print(f"   ✔ {annee} : {n:,} lignes → {taille:,.0f} Mo en {duree:,.0f} s"
          .replace(",", " "))


def main():
    dossiers = sorted(d for d in glob.glob(os.path.join(RACINE, "20*"))
                      if os.path.isdir(d))
    if ANNEES:
        dossiers = [d for d in dossiers if os.path.basename(d) in ANNEES]
    if not dossiers:
        print("Aucun dossier d'année trouvé (vérifier ANNEES et l'emplacement).")
        return

    tous = []
    for d in dossiers:
        tous += sorted(glob.glob(os.path.join(d, "*.csv.gz"))) \
              + sorted(glob.glob(os.path.join(d, "*.csv")))
    if not tous:
        print("Aucun fichier .csv.gz trouvé dans les dossiers d'années.")
        return

    con = duckdb.connect()
    con.execute(f"PRAGMA threads={os.cpu_count()}")
    print(f"DuckDB version {duckdb.__version__} · {os.cpu_count()} cœurs")
    print("=" * 62)

    # ── DIAGNOSTIC sur le premier fichier
    premier = tous[0]
    print(f"Diagnostic du format sur : {premier}")
    fmt, sep, apercu = diagnostiquer(premier)
    if fmt in ("zip", "rar"):
        print(f"   ✖ Ce fichier est en réalité un {fmt.upper()}, pas un gzip !")
        print("   → L'extraire d'abord (clic droit > Extraire) ou re-télécharger")
        print("     les fichiers .csv.gz d'origine depuis le site de l'Assurance")
        print("     Maladie, puis relancer.")
        return
    print(f"   Format réel : {fmt} · séparateur détecté : « {sep} »")
    print(f"   Ligne 1 (en-tête) : {apercu[0][:180]}")
    print(f"   Ligne 2 (données) : {apercu[1][:180]}")

    opts = choisir_options(con, premier, sep)
    if opts is None:
        print("   ✖ Aucune configuration de lecture n'a fonctionné.")
        print("   → Envoyer la capture de ce diagnostic pour analyse.")
        return
    print(f"   Configuration retenue : {opts}")
    print("=" * 62)

    # ── Rapport de cohérence des colonnes par année
    print("Vérification des colonnes année par année…")
    reference, ref_annee = None, None
    for dossier in dossiers:
        annee = os.path.basename(dossier)
        premiers = sorted(glob.glob(os.path.join(dossier, "*.csv.gz")))
        if not premiers:
            continue
        try:
            cols = set(r[0] for r in con.execute(
                f"DESCRIBE SELECT * FROM read_csv('{premiers[0]}', {opts}, "
                f"sample_size=2000)").fetchall())
        except Exception as e:
            print(f"   ⚠ {annee} : en-tête illisible — {str(e)[:120]}")
            continue
        if reference is None:
            reference, ref_annee = cols, annee
            print(f"   {annee} : {len(cols)} colonnes (référence)")
        else:
            plus, moins = cols - reference, reference - cols
            if not plus and not moins:
                print(f"   {annee} : identiques ✔")
            else:
                if plus:
                    print(f"   {annee} : EN PLUS vs {ref_annee} : " + ", ".join(sorted(plus)))
                if moins:
                    print(f"   {annee} : MANQUANTES vs {ref_annee} : " + ", ".join(sorted(moins)))
    if COLONNES and reference:
        absentes = [c for c in COLONNES if c not in reference]
        if absentes:
            print(f"   ⚠ Colonnes demandées absentes de {ref_annee} : " + ", ".join(absentes))
            print("     → conversion annulée : corriger COLONNES puis relancer.")
            return
    print("=" * 62)

    # ── Conversion
    os.makedirs(DOSSIER_SORTIE, exist_ok=True)
    for dossier in dossiers:
        annee = os.path.basename(dossier)
        sortie = os.path.join(DOSSIER_SORTIE, f"damir_{annee}.parquet")
        if os.path.exists(sortie):
            print(f"   ↷ {annee} : déjà converti — sauté.")
            continue
        fichiers = sorted(glob.glob(os.path.join(dossier, "*.csv.gz")))
        if not fichiers:
            print(f"   ⚠ {annee} : aucun .csv.gz — sauté.")
            continue
        total_mo = sum(os.path.getsize(f) for f in fichiers) / 1e6
        print(f"   … {annee} : {len(fichiers)} fichier(s), {total_mo:,.0f} Mo "
              f"compressés — conversion en cours…".replace(",", " "))
        try:
            convertir_annee(con, annee, fichiers, sortie, opts)
        except Exception as e:
            if os.path.exists(sortie):
                os.remove(sortie)
            print(f"   ✖ {annee} : échec — {str(e)[:400]}")

    print("=" * 62)
    faits = sorted(glob.glob(os.path.join(DOSSIER_SORTIE, "damir_*.parquet")))
    total = sum(os.path.getsize(f) for f in faits) / 1e9
    print(f"  Terminé : {len(faits)} parquet(s) · {total:,.1f} Go au total"
          .replace(",", " "))
    if faits:
        print("  Colonnes du parquet :")
        for c in con.execute(f"DESCRIBE SELECT * FROM read_parquet('{faits[-1]}')"
                             ).fetchall():
            print(f"     {c[0]:<16} {c[1]}")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        import traceback
        print()
        print("✖✖✖ ERREUR — copiez le message ci-dessous : ✖✖✖")
        traceback.print_exc()
    finally:
        input("\nAppuyez sur Entrée pour fermer.")
