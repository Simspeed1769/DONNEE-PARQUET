# -*- coding: utf-8 -*-
"""
Telecharge Open DAMIR un mois a la fois, l'agrege, l'efface, passe au suivant.

Pour un poste qui n'a PAS les .csv.gz. Sur celui qui les a, construire_cube.bat
suffit et va bien plus vite.

Le serveur de l'Assurance maladie n'accepte qu'un telechargement a la fois et
refuse au-dela (constate le 24/11/2026) : le script est strictement sequentiel,
et attend quand il est refuse. Les fichiers partent du plus recent au plus
ancien. Reprenable : un mois dont toutes les parts existent est saute.

    python telecharger_et_construire.py [dossier_de_travail] [annee_mini]
"""
import gzip
import os
import re
import subprocess
import sys
import time

BASE = "https://open-data-assurance-maladie.ameli.fr/depenses/"
ANNEES = range(2025, 2014, -1)
ATTENTES = [60, 180, 300, 600, 900, 1800, 1800, 1800]   # secondes, si refus


def curl(*args):
    # schannel + --ssl-no-revoke : Avast intercepte le TLS sur ce poste.
    return subprocess.run(["curl", "-s", "-S", "-L", "--ssl-no-revoke",
                           "--connect-timeout", "30"] + list(args),
                          capture_output=True)


def jeton(annee):
    html = curl("-m", "60", BASE + "download.php?Dir_Rep=Open_DAMIR&Annee=%d"
                % annee).stdout.decode("utf-8", "replace")
    t = re.search(r"token=([a-f0-9]+)", html)
    if not t:
        raise IOError("page de l'annee %d illisible" % annee)
    return t.group(1)


def entier(fichier):
    """Lit le gzip jusqu'au bout : un fichier coupe echoue sur son CRC."""
    with gzip.open(fichier, "rb") as f:
        while f.read(16 * 1024 * 1024):
            pass


def telecharger(mois, cible):
    annee, tmp = int(mois[1:5]), cible + ".part"
    for essai, attente in enumerate(ATTENTES, 1):
        motif = ""
        try:
            t0 = time.time()
            r = curl("--speed-limit", "10000", "--speed-time", "120", "-o", tmp,
                     BASE + "download_file.php?token=%s&file=Open_DAMIR/%s.csv.gz"
                     % (jeton(annee), mois))
            taille = os.path.getsize(tmp) if os.path.exists(tmp) else 0
            if taille < 1000000:
                motif = "refus du serveur"
            elif r.returncode:
                motif = "coupure (curl %d) a %.0f Mo" % (r.returncode, taille / 1e6)
            else:
                entier(tmp)
                os.replace(tmp, cible)
                print("  %s recu : %.0f Mo en %.0f min"
                      % (mois, taille / 1e6, (time.time() - t0) / 60), flush=True)
                return
        except (IOError, EOFError, subprocess.SubprocessError) as e:
            motif = str(e)[:120]
        if os.path.exists(tmp):
            os.remove(tmp)
        print("  %s : %s, nouvel essai dans %d s (%d/%d)"
              % (mois, motif, attente, essai, len(ATTENTES)), flush=True)
        time.sleep(attente)
    raise SystemExit("ARRET : %s refuse %d fois. Relancer plus tard, le "
                     "travail fait est garde." % (mois, len(ATTENTES)))


def main():
    ici = os.path.dirname(os.path.abspath(__file__))
    travail = sys.argv[1] if len(sys.argv) > 1 else "."
    mini = int(sys.argv[2]) if len(sys.argv) > 2 else 2015
    os.makedirs(travail, exist_ok=True)
    os.chdir(travail)
    sys.path.insert(0, ici)
    import construire_cube as cube
    cube.REFERENCE = os.path.join(ici, "controle_reference.csv")
    con = cube.lecture.connexion()
    os.makedirs(cube.PARTS, exist_ok=True)
    tous = {"A%d%02d" % (a, m): os.path.join(str(a), "A%d%02d.csv.gz" % (a, m))
            for a in ANNEES if a >= mini for m in range(12, 0, -1)}

    def fait(mois):
        return all(os.path.exists(os.path.join(
            cube.dossier_parts(n), mois + ".parquet")) for n in cube.CUBES)

    print("%d mois, dont %d deja faits - disque libre %.0f Go"
          % (len(tous), sum(map(fait, tous)), cube.lecture.libre_go()), flush=True)
    for mois, f in tous.items():
        if fait(mois):
            continue
        cube.verifier_disque()
        os.makedirs(os.path.dirname(f), exist_ok=True)
        if not os.path.exists(f):
            telecharger(mois, f)
        cube.etape_mois(con, {mois: f})
        os.remove(f)
    dans_l_ordre = dict(sorted(tous.items()))
    cube.etape_fusion(con, dans_l_ordre)
    cube.etape_controle(con, dans_l_ordre)


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")
    main()
