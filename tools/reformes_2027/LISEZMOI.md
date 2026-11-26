# Note et diapo « Deux réformes pour 2027 »

Génèrent `livrables/reformes_2027/`. Les chiffres y sont écrits en dur : ils
viennent des classeurs `livrables/chantier3_ald/` et `livrables/chantier2_dentaire/`.

    C:\Python39\python.exe tools/reformes_2027/graphiques.py <dossier_images>
    app/backend/.venv/Scripts/python.exe tools/reformes_2027/diapo_client.py livrables/etude_roc/Etat_Lieux.pptx livrables/reformes_2027/Reformes_2027_client.pptx
    %LOCALAPPDATA%\Programs\Python\Python313\python.exe tools/reformes_2027/note_word.py <dossier_images> livrables/reformes_2027/Reformes_2027_explication.docx

Matplotlib n'existe que dans Python 3.9, python-docx que dans 3.13, python-pptx que dans le venv.
La diapo part du gabarit Forsides de `Etat_Lieux.pptx`.
