# Construire les cubes DAMIR (V5)

Ces scripts tournent **là où sont les `.csv.gz`** (dossier `Annee_Damir`, hors
de ce dépôt), pas ici. `originaux/` garde les versions d'avant.

## Procédure

1. Copier dans `Annee_Damir` : `construire_cube.py`, `construire_cube.bat`,
   `convertir_damir.py`, `convertir_damir.bat`, `tester_un_mois.bat`,
   `controle_reference.csv`.
2. Lancer **`tester_un_mois.bat`** et garder l'écran : il dit si le code 47 est
   renseigné sur les indemnités journalières et ce que pèse chaque cube.
3. Si la taille convient, lancer **`construire_cube.bat`**. Une coupure ne coûte
   que le mois en cours : relancer reprend où ça s'est arrêté.
4. Attendre la ligne **« TOUT EST BON »**. Sinon, ne rien remplacer.
5. Copier de `cubes_sortie\` vers `Outil_DAMIR\data\` tous les cubes sauf
   `cube_general.parquet`, que l'outil ne lit pas.

Construits le 25/11/2026 : 9 770 comparaisons, 0 écart. En place dans l'outil
depuis le même jour.

`convertir_damir` est facultatif : la construction lit les `.csv.gz` elle-même.
Il doit toutefois rester à côté, car `construire_cube.py` s'en sert.

## Les cubes

| Cube | Pour quoi | Variables ajoutées |
|---|---|---|
| `cube_damir_compact`, `cube_reglement` | l'outil | `exo` (motif d'exonération complet), `c2s` ; `sec` et `ete_typ` entrent dans le règlement |
| `cube_delais` | cadence | inchangé |
| `cube_arrets` | chantier 3 | motif, nature de l'accident du travail, caisse qui paie, destinataire du règlement, prescripteur, taux |
| `cube_tarif` | chantier 2 | taux et type de remboursement, spécialité, C2S |
| `cube_praticiens` | exécutants, prescripteurs | spécialité, statut, région, parcours de soins |
| `cube_etablissements` | établissements | catégorie, discipline, mode de traitement, tarification |

Les colonnes des cubes lus par l'outil gardent nom et type ; les nouvelles
s'ajoutent. `nbr` (dénombrement) est une mesure nouvelle partout, sauf dans les
délais.

## Contrôles intégrés

- Chaque cube dérivé doit retrouver le cube général.
- Arrêts + soins doivent se partager exactement le cube général.
- L'ancien cube (`controle_reference.csv`, année de règlement × prestation)
  doit être retrouvé à l'euro près.
- Un montant illisible arrête le script ; une ligne n'est jamais supprimée.
