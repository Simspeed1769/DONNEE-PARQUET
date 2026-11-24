# -*- coding: utf-8 -*-
"""
═══════════════════════════════════════════════════════════════════
  CUBES DAMIR : parquet brut  →  cube_damir + cube_delais  · V3
═══════════════════════════════════════════════════════════════════
À placer DANS le dossier Annee_Damir (a cote du dossier parquet).
À relancer après chaque nouvelle année convertie.

V3 — deux cubes sont construits :
  1. cube_damir.parquet  : le cube principal des graphiques.
     Nouvelles DIMENSIONS : env (soins de ville / hôpital), ald (0/1).
     Nouvelles MESURES    : rem_ref & bse_ref (périmètre « part de
     référence » PRS_REM_TYP = 0 → ticket modérateur enfin propre),
     rem_neg (régularisations négatives), nb (nombre de lignes).
  2. cube_delais.parquet : mois de soins × mois de flux × prestation
     → mesure la CADENCE DE LIQUIDATION (délai soins → remboursement).

Toujours année par année (mémoire maîtrisée) et REPRENABLE.
Les anciens dossiers cube_parts (V2) peuvent être supprimés :
la V3 utilise cube_parts3.
"""
import duckdb
import glob
import os
import time

ENTREE = os.path.join("parquet", "damir_*.parquet")
PARTS = "cube_parts3"
SORTIE = "cube_damir.parquet"
SORTIE_DELAIS = "cube_delais.parquet"

AGREGAT_PRINCIPAL = """
    SELECT TRY_CAST(SOI_ANN AS INT)  AS soi_ann,
           TRY_CAST(SOI_MOI AS INT)  AS soi_moi,
           PRS_NAT                   AS prs_nat,
           ASU_NAT                   AS asu_nat,
           AGE_BEN_SNDS              AS age,
           BEN_SEX_COD               AS sexe,
           BEN_RES_REG               AS region,
           CPT_ENV_TYP               AS env,
           CASE WHEN EXO_MTF BETWEEN 41 AND 46 THEN 1 ELSE 0 END AS ald,
           sum(PRS_REM_MNT)          AS rem,
           sum(PRS_REM_BSE)          AS bse,
           sum(FLT_PAI_MNT)          AS dep,
           sum(FLT_DEP_MNT)          AS depas,
           sum(FLT_ACT_QTE)          AS qte,
           sum(CASE WHEN PRS_REM_TYP = 0 THEN PRS_REM_MNT END) AS rem_ref,
           sum(CASE WHEN PRS_REM_TYP = 0 THEN PRS_REM_BSE END) AS bse_ref,
           sum(CASE WHEN PRS_REM_MNT < 0 THEN PRS_REM_MNT END) AS rem_neg,
           count(*)                  AS nb
    FROM read_parquet('{src}')
    WHERE TRY_CAST(SOI_ANN AS INT) BETWEEN 2014 AND 2100
    GROUP BY ALL
"""

AGREGAT_DELAIS = """
    SELECT TRY_CAST(SOI_ANN AS INT)  AS soi_ann,
           TRY_CAST(SOI_MOI AS INT)  AS soi_moi,
           TRY_CAST(FLX_ANN_MOI AS INT) AS flx,
           PRS_NAT                   AS prs_nat,
           sum(PRS_REM_MNT)          AS rem
    FROM read_parquet('{src}')
    WHERE TRY_CAST(SOI_ANN AS INT) BETWEEN 2014 AND 2100
    GROUP BY ALL
"""

def passe(con, requete, prefixe, fichiers):
    for f in fichiers:
        nom = os.path.basename(f).replace("damir_", "").replace(".parquet", "")
        part = os.path.join(PARTS, f"{prefixe}_{nom}.parquet")
        if os.path.exists(part):
            print(f"   ↷ {prefixe} {nom} : déjà agrégé — sauté.")
            continue
        debut = time.time()
        try:
            con.execute(f"COPY ({requete.format(src=f)}) TO '{part}' "
                        f"(FORMAT PARQUET, COMPRESSION ZSTD)")
            n = con.execute(f"SELECT count(*) FROM read_parquet('{part}')"
                            ).fetchone()[0]
            print(f"   ✔ {prefixe} {nom} : {n:,} lignes en "
                  f"{time.time()-debut:,.0f} s".replace(",", " "))
        except Exception as e:
            if os.path.exists(part):
                os.remove(part)
            print(f"   ✖ {prefixe} {nom} : échec — {str(e)[:300]}")
            print("     → relancer : les années réussies seront sautées.")
            raise SystemExit


def fusion(con, motif, colonnes_dim, colonnes_mes, sortie):
    if os.path.exists(sortie):
        os.remove(sortie)
    dims = ", ".join(colonnes_dim)
    mes = ", ".join(f"sum({m}) AS {m}" for m in colonnes_mes)
    con.execute(f"""
        COPY (SELECT {dims}, {mes}
              FROM read_parquet('{PARTS}/{motif}_*.parquet')
              GROUP BY ALL)
        TO '{sortie}' (FORMAT PARQUET, COMPRESSION ZSTD)
    """)
    n = con.execute(f"SELECT count(*) FROM read_parquet('{sortie}')").fetchone()[0]
    taille = os.path.getsize(sortie) / 1e6
    print(f"  ✔ {sortie} : {n:,} lignes · {taille:,.0f} Mo".replace(",", " "))


def main():
    fichiers = sorted(glob.glob(ENTREE))
    if not fichiers:
        print("Aucun parquet trouvé dans parquet\\ — lancer d'abord la conversion.")
        return
    os.makedirs(PARTS, exist_ok=True)
    con = duckdb.connect()
    con.execute(f"PRAGMA threads={max(2, os.cpu_count() - 2)}")
    con.execute("SET preserve_insertion_order=false")

    print(f"{len(fichiers)} parquet(s) bruts — passe 1 : cube principal")
    passe(con, AGREGAT_PRINCIPAL, "main", fichiers)
    print("Passe 2 : cube des délais de liquidation")
    passe(con, AGREGAT_DELAIS, "delai", fichiers)

    print("Fusion des mini-cubes…")
    fusion(con, "main",
           ["soi_ann", "soi_moi", "prs_nat", "asu_nat", "age", "sexe",
            "region", "env", "ald"],
           ["rem", "bse", "dep", "depas", "qte", "rem_ref", "bse_ref",
            "rem_neg", "nb"], SORTIE)
    fusion(con, "delai", ["soi_ann", "soi_moi", "flx", "prs_nat"],
           ["rem"], SORTIE_DELAIS)
    print("=" * 60)
    print("  → Copier cube_damir.parquet ET cube_delais.parquet dans")
    print("    Outil_damir\\ puis lancer l'outil.")
    print("  (L'ancien dossier cube_parts de la V2 peut être supprimé.)")


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        pass
    except Exception:
        import traceback
        print("\n✖✖✖ ERREUR — copiez le message ci-dessous : ✖✖✖")
        traceback.print_exc()
    finally:
        input("\nAppuyez sur Entrée pour fermer.")
