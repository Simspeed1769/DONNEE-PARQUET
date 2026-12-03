"""Fabrique la base Actes CCAM à partir d'Open CCAM (ATIH) et de la CCAM (Cnam).

Sources, dans `data/ccam/source/` (hors git) :

- `open-ccam-national.csv` et `open-ccam-regional.csv` — ATIH, Open CCAM,
  data.gouv.fr. Activité MCO des établissements de santé, publics et privés,
  tirée du PMSI : par année et par code d'acte, le nombre de séjours ou séances
  où l'acte a été réalisé, le nombre de réalisations, la durée moyenne de ces
  séjours, et la part ambulatoire (0 nuit, séances comprises).
- `CCAM_DBF_V8500.zip` — Cnam, CCAM version 85 au format DBase III. On n'y lit
  que deux tables : `R_ACTE` (libellé de chaque acte) et `R_MENU`
  (l'arborescence des chapitres).

Ce que le script produit :

- `data/ccam/ccam.parquet` — une ligne par année × niveau × territoire × acte ×
  phase. `niveau` vaut `national` ou `regional` : les deux tables de l'ATIH
  sont gardées telles quelles, **jamais déduites l'une de l'autre**, parce que
  le masquage des petits effectifs fait que la somme des régions ne retrouve
  pas le national (l'ATIH le dit en rouge dans sa documentation).
- `data/ccam/ccam_actes.parquet` — le référentiel : code, libellé, chapitre,
  sous-chapitre.
- `data/ccam/ccam_build_manifest.json` — ce qui a été lu, et les contrôles.

Trois décisions :

1. **Une donnée masquée reste masquée.** L'ATIH vide les cases sous 11 séjours ;
   elles restent nulles, jamais remplacées par zéro.
2. **Le huitième caractère est la phase de traitement.** Open CCAM écrit
   `BFGA0040` : le code CCAM à sept caractères suivi de la phase (0 = phase
   unique). Les deux sont séparés ; les phases d'un même acte restent des
   lignes distinctes.
3. **Le libellé est celui de la version la plus récente de l'acte.** `R_ACTE`
   garde l'historique des modifications ; on retient la dernière. Un code
   d'Open CCAM absent de la CCAM V85 (acte supprimé) garde son code, avec un
   libellé qui le dit.

Le DBF est lu par le petit lecteur ci-dessous, sans dépendance nouvelle. Le
script est idempotent et ne modifie jamais les sources.
"""
from __future__ import annotations

import io
import json
import struct
import zipfile
from datetime import date
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "ccam" / "source"
OUTPUT = ROOT / "data" / "ccam"
NATIONAL = SOURCE / "open-ccam-national.csv"
REGIONAL = SOURCE / "open-ccam-regional.csv"
NOMENCLATURE = SOURCE / "CCAM_DBF_V8500.zip"
CCAM_VERSION = "V85"


def _dbf_rows(stream, wanted: set[str]):
    """Les enregistrements d'un fichier DBase III, colonnes `wanted` seulement.

    L'en-tête dit le nombre d'enregistrements, la longueur de l'en-tête et d'un
    enregistrement ; suivent les descripteurs de colonnes (32 octets chacun)
    jusqu'à l'octet 0x0D. Chaque enregistrement commence par un octet de
    suppression (« * » = supprimé). Les textes sont en code page DOS 850."""
    header = stream.read(32)
    count, header_length, record_length = struct.unpack("<IHH", header[4:12])
    fields: list[tuple[str, int]] = []
    read = 32
    while True:
        descriptor = stream.read(1)
        read += 1
        if descriptor == b"\x0d":
            break
        descriptor += stream.read(31)
        read += 31
        fields.append((descriptor[:11].split(b"\0")[0].decode("ascii"), descriptor[16]))
    stream.read(header_length - read)
    for _ in range(count):
        record = stream.read(record_length)
        if len(record) < record_length:
            break
        if record[:1] == b"*":
            continue
        position = 1
        row: dict[str, str] = {}
        for name, length in fields:
            if name in wanted:
                row[name] = record[position:position + length].decode("cp850")
            position += length
        yield row


def _nomenclature_table(name: str, wanted: set[str]):
    with zipfile.ZipFile(NOMENCLATURE) as outer:
        inner_name = next(item for item in outer.namelist() if item.endswith("/CCAM08500.zip"))
        inner = zipfile.ZipFile(io.BytesIO(outer.read(inner_name)))
        with inner.open(name) as stream:
            yield from _dbf_rows(stream, wanted)


def read_menus() -> dict[str, tuple[str, str]]:
    """L'arborescence : code de menu -> (libellé, code du parent)."""
    menus = {}
    for row in _nomenclature_table("R_MENU.dbf", {"COD_MENU", "LIBELLE", "COD_PERE"}):
        menus[row["COD_MENU"].strip()] = (row["LIBELLE"].strip(), row["COD_PERE"].strip())
    return menus


def read_acts() -> dict[str, tuple[str, str]]:
    """Code CCAM -> (libellé, code de menu), dernière modification retenue."""
    long_columns = ["NOM_LONG", *[f"NOM_LONG{suffix}" for suffix in "0123456789ABCDE"]]
    wanted = {"COD_ACTE", "DT_MODIF", "MENU_COD", "NOM_COURT", *long_columns}
    latest: dict[str, tuple[str, str, str]] = {}
    for row in _nomenclature_table("R_ACTE.dbf", wanted):
        code = row["COD_ACTE"].strip()
        if len(code) != 7:
            continue
        # Les 254 caractères de chaque morceau se recollent tels quels : un
        # morceau peut s'arrêter au milieu d'un mot.
        label = "".join(row.get(column, "") for column in long_columns).strip() or row["NOM_COURT"].strip()
        stamp = row["DT_MODIF"].strip()
        if code not in latest or stamp >= latest[code][0]:
            latest[code] = (stamp, label, row["MENU_COD"].strip())
    return {code: (label, menu) for code, (_, label, menu) in latest.items()}


def lineage(menu: str, menus: dict[str, tuple[str, str]]) -> list[str]:
    """Les libellés du chapitre le plus haut jusqu'au menu de l'acte."""
    chain: list[str] = []
    seen: set[str] = set()
    while menu in menus and menu not in seen:
        seen.add(menu)
        label, parent = menus[menu]
        chain.append(label)
        menu = parent
    # La racine (« ARBORESCENCE CCAM ») n'est pas un chapitre. Les chapitres
    # sont écrits en capitales dans la nomenclature : on les remet en casse de
    # phrase pour l'écran.
    levels = [label for label in reversed(chain) if label.upper() != "ARBORESCENCE CCAM"]
    # « capitalize » baisse tout : le sigle de la nomenclature reprend ses capitales.
    return [label.capitalize().replace("ccam", "CCAM") if label.isupper() else label for label in levels]


def main() -> None:
    for path in (NATIONAL, REGIONAL, NOMENCLATURE):
        if not path.exists():
            raise SystemExit(f"Source absente : {path}")
    OUTPUT.mkdir(parents=True, exist_ok=True)

    menus = read_menus()
    acts = read_acts()

    con = duckdb.connect()
    columns = "annee::INTEGER AS annee, acte, nb_sejsea::BIGINT AS nb_sejsea, nb_actes::BIGINT AS nb_actes, " \
              "dms_globale::DOUBLE AS dms, nb_sej_0_nuit::BIGINT AS nb_sej_0_nuit, nb_acte_ambu::BIGINT AS nb_acte_ambu"
    con.execute(f"""
        CREATE TABLE raw AS
        SELECT 'national' AS niveau, '00' AS reg, {columns}
        FROM read_csv(?, delim=';', header=true, all_varchar=true)
        UNION ALL
        SELECT 'regional' AS niveau, lpad(reg, 2, '0') AS reg, {columns}
        FROM read_csv(?, delim=';', header=true, all_varchar=true)
    """, [NATIONAL.as_posix(), REGIONAL.as_posix()])
    con.execute("""
        CREATE TABLE ccam AS
        SELECT annee, niveau, reg, substr(acte, 1, 7) AS code, substr(acte, 8, 1) AS phase,
               nb_sejsea, nb_actes, dms, nb_sej_0_nuit, nb_acte_ambu
        FROM raw
    """)

    codes = [row[0] for row in con.execute("SELECT DISTINCT code FROM ccam ORDER BY 1").fetchall()]
    reference = []
    missing = []
    for code in codes:
        if code in acts:
            label, menu = acts[code]
            chain = lineage(menu, menus)
        else:
            label, chain = f"Acte {code} (absent de la CCAM {CCAM_VERSION})", []
            missing.append(code)
        reference.append({
            "code": code,
            "libelle": label,
            "chapitre": chain[0] if chain else "Hors nomenclature en vigueur",
            "sous_chapitre": chain[1] if len(chain) > 1 else (chain[0] if chain else "Hors nomenclature en vigueur"),
        })
    con.execute("CREATE TABLE actes (code VARCHAR, libelle VARCHAR, chapitre VARCHAR, sous_chapitre VARCHAR)")
    con.executemany("INSERT INTO actes VALUES (?, ?, ?, ?)",
                    [[row["code"], row["libelle"], row["chapitre"], row["sous_chapitre"]] for row in reference])

    ccam_path = OUTPUT / "ccam.parquet"
    actes_path = OUTPUT / "ccam_actes.parquet"
    con.execute(f"COPY (SELECT * FROM ccam ORDER BY annee, niveau, reg, code, phase) TO '{ccam_path.as_posix()}' (FORMAT PARQUET)")
    con.execute(f"COPY (SELECT * FROM actes ORDER BY code) TO '{actes_path.as_posix()}' (FORMAT PARQUET)")

    # Contrôles : ce que chaque niveau compte, et l'écart que le masquage crée.
    checks = con.execute("""
        SELECT annee,
               SUM(nb_actes) FILTER (WHERE niveau = 'national') AS national,
               SUM(nb_actes) FILTER (WHERE niveau = 'regional') AS regional
        FROM ccam GROUP BY 1 ORDER BY 1
    """).fetchall()
    manifest = {
        "built_on": date.today().isoformat(),
        "sources": {
            "open_ccam": "ATIH, Open CCAM national et régional (data.gouv.fr)",
            "nomenclature": f"Cnam, CCAM {CCAM_VERSION} (CCAM_DBF_V8500.zip, data.gouv.fr)",
        },
        "rows": con.execute("SELECT COUNT(*) FROM ccam").fetchone()[0],
        "codes": len(codes),
        "codes_absents_nomenclature": missing,
        "actes_par_annee": [
            {"annee": year, "national": national, "somme_regions": regional,
             "ecart_masquage": (national or 0) - (regional or 0)}
            for year, national, regional in checks
        ],
    }
    (OUTPUT / "ccam_build_manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in manifest.items() if key != "codes_absents_nomenclature"},
                     ensure_ascii=False, indent=2))
    print(f"{len(missing)} codes absents de la CCAM {CCAM_VERSION}")


if __name__ == "__main__":
    main()
