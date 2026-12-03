## Actes CCAM : sixième base, Panorama (03/12/2026)

- **Fait, à la demande de l'utilisateur** (« ajoute la base CCAM ») : Open CCAM
  (ATIH, PMSI MCO, 2021–2025, national et régional) avec les libellés et chapitres
  de la CCAM V85 (Cnam), téléchargés avec son accord. Nouvel écran « Actes CCAM »
  dans EXPLORER : Évolution, Territoire (dont un taux pour 1 000 habitants),
  Répartition par chapitre ou sous-chapitre, classement des Actes ; descente
  chapitre → sous-chapitre → acte par les filtres ou d'un clic sur une barre.
- **Données** : `tools/build_ccam.py` (lecteur DBF sans dépendance) produit
  `data/ccam/ccam.parquet` (293 038 lignes, 7 269 codes) et
  `ccam_actes.parquet` ; les sources brutes restent hors git
  (`data/ccam/source/`). Deux routes, `/api/ccam/meta` et `/api/ccam/overview` ;
  8 tests.
- **Décisions** : national et régions lus chacun sur sa table, jamais déduits l'un
  de l'autre (masquage < 11) ; séjours et durée moyenne pour un acte seul ; pas de
  carte (territoires ATIH regroupés) ; mention « source OpenCCAM, année, scansante »
  dans la ligne de source. Nouveau format de valeur `rate` (taux et durées écrits
  en clair, « 1 190 » plutôt que « 1,19 k »).
- **Pas fait, pour une phase suivante** : section Comparer, export dans Extraire,
  rapprochement avec DAMIR.

## Population : section Comparer et grandes tranches d'âge (03/12/2026)

- **Fait, à la demande de l'utilisateur** : l'écran Population passe à deux sections,
  Panorama et Comparer, au format « Que comparez-vous ? ». On compare selon le
  territoire, l'âge ou le sexe, en effectif ou en part du territoire, avec les vues
  du gabarit commun (Base 100, Variation, Écarts…). Exemple type : la part des
  65 ans et plus dans les régions depuis 2000.
- **Grandes tranches d'âge** côté serveur (moins de 20 ans, 20-59, 20-64, 60+, 65+,
  75+), sommes exactes de tranches quinquennales, utilisables aussi dans le
  Panorama et l'extraction. 7 tests.
- **Décisions** : aucune route nouvelle, chaque série relit `/overview` ; formes
  cumulatives retirées dès que deux séries se recouvrent ; pas de « Reste du
  périmètre » (option la plus simple) ; avertissements visibles pour la période
  ramenée (Mayotte, DROM) et la rupture de 1990 sur France entière.

## Arrêts de travail : section « Motifs et prescripteurs » débranchée (03/12/2026)

- **Fait, à la demande de l’utilisateur** (« enlève-le pour l’instant ») : l’onglet
  n’est plus offert ; un ancien lien `section=motifs` ouvre le Panorama.
- **Gardé** : le code (`MotifsSection.tsx`, `arrets_damir.py`) et la route serveur,
  pour la rouvrir d’un drapeau (`MOTIFS_ON` dans `ArretsPage.tsx`).
- **Équivalent** : l’écran DAMIR sur les indemnités journalières garde le filtre et
  l’axe « motif d’exonération ». La spécialité du prescripteur des IJ n’est plus
  lisible dans l’interface tant que la section reste débranchée.

## Retour au nom DAMIR Studio (02/12/2026)

- **Fait, à la demande de l'utilisateur** : l'outil reprend son nom d'origine,
  « DAMIR Studio », partout où « MA100 » puis « OUTILS CACA PROUT » l'avaient
  remplacé (fichiers restaurés à leur état d'avant les deux renommages).

## L'outil s'appelle OUTILS CACA PROUT (02/12/2026)

- **Fait, à la demande de l'utilisateur** : « MA100 » devient « OUTILS CACA PROUT »
  aux mêmes endroits (onglet, écran de chargement, logo, message d'erreur,
  fenêtres des `.bat`, titre de l'API, rapport d'audit, titre du LISEZMOI).
  Le logo tient sur deux lignes dans la barre latérale.


## L'outil s'appelle MA100 (02/12/2026)

- **Fait, à la demande de l'utilisateur** : « DAMIR Studio » devient « MA100 »
  partout où il se lit — onglet du navigateur, écran de chargement, logo
  (« MA100 / Forsides »), message d'erreur de démarrage, fenêtres de `DAMIR.bat`
  et `preparer.bat`, titre de l'API, rapport d'audit, titre du LISEZMOI.
- **Gardé** : l'écran « DAMIR » et les mentions « Open DAMIR » — c'est le nom
  de la base de l'Assurance Maladie, pas celui de l'outil. Les noms de fichiers
  (`DAMIR.bat`, dossier `Outil_DAMIR`) et l'audit déjà généré
  (`docs/audit/`, à ne pas retoucher à la main) ne changent pas.

## Retrait de l'accueil « Par où commencer » (02/12/2026)

- **Retiré, à la demande de l'utilisateur** (« je n'aime pas ») : la page
  d'accueil, son entrée de navigation et `pages/home.css`. Une adresse nue
  rouvre DAMIR, comme avant. Restent en place : le choix frais de soins /
  prévoyance, les libellés de grands postes, « Compter les années ».
- **Parité** : l'accueil n'apportait aucune capacité propre — ses six questions
  étaient des liens vers des écrans existants, ses réserves figurent déjà sous
  chaque graphique.

## Lecture manager — accueil, frais de soins / prévoyance, libellés (02/12/2026)

- **Fait** : page « Par où commencer » (`pages/HomePage.tsx`, `pages/home.css`),
  ouverte par une adresse nue — celle de `DAMIR.bat`. Six questions, chacune un
  lien vers un écran réglé ; trois réserves toujours visibles ; trois gestes.
  Toute adresse qui nomme une page garde sa destination.
- **Fait** : filtre `branch` (frais de soins / prévoyance), porté par
  `cube_where` et `delay_where` par sous-requête sur `transco`. Prévoyance =
  « Indemnités Journalières » + « Invalidité, Décès & Rentes ». Offert en tête de
  la liste des grands postes (barre de portée, panneau de filtres, Extraire),
  dans l'adresse, dans les titres et dans la feuille Métadonnées des exports.
- **Fait** : libellés d'affichage de trois grands postes (`GRAND_POSTE_LABELS`) :
  « HP » → « Forfaits et dotations hors actes (HP) », « Autres » →
  « Participations, franchises et divers », « Rémunérations forfaitaires des PS »
  → « … des professionnels ». La valeur du filtre, des liens et des tests ne
  change pas.
- **Fait** : « Lecture des années » devient « Compter les années », boutons
  « Selon l'année du soin / du paiement », explication derrière `InfoHint`.
- **Décision** : par défaut, la branche reste « tout » — un ancien lien sans
  `branch` redonne 147,09 Md€ en 2024 ; « Frais de soins » donne 126,1 Md€.
  Les questions de l'accueil, elles, ouvrent en frais de soins.
- **Décision** : un grand poste ou une prestation choisis l'emportent sur la
  branche (`effective_branch`) : une série « IJ » dans un écran « frais de
  soins » n'est pas vide. Les mesures à base de remboursement sont indisponibles
  en prévoyance (`lacks_base`).
- **Corrigé en route** : le cache disque des métadonnées passe à la version 11 ;
  une entrée écrite en version 10 sans les grands postes par branche faisait
  tomber la page. Le sélecteur retombe désormais sur la liste à plat.
- **Écarté pour la phase 1 (fiabilité)** : la note « transports inclus » sur
  Hospitalisation (6,2 Md€ de transports en 2024 sous ce grand poste).
- **Non vérifié** : thème sombre de l'accueil ; largeur sous 1 272 px.
- **Tests** : `test_branch.py` (6) ; 150 verts, build vert, écrans relus sur 8011.

## Cubes V5 — Les nouvelles variables entrent dans l'outil (25/11/2026)

- **Fait** : cubes V5 en place (compact, règlements, arrêts, tarif, praticiens,
  établissements). Motif d'exonération détaillé et C2S dans tout DAMIR ; secteur
  et type d'établissement valent désormais aussi en année de règlement. Section
  **Variables** de DAMIR et source **DAMIR détaillé** d'Extraire : quatre bases,
  trente-huit variables, libellés officiels 2024 (`modalites.py`).
- **Contrôlé avant remplacement** : ancien et nouveau compact, règlements et
  délais comparés par année, prestation, ALD, âge, sexe et région : 0 écart.
  Tarif + arrêts redonnent le cube principal. `cube_delais`, identique, n'a pas
  bougé. Les deux anciens cubes sont dans `data/anciens/`.
- **Contrôlé** : Motifs et prescripteurs sur le vrai cube. Il ouvrait sur 2025,
  incomplète : il ouvre sur 2024. 2014, traîne des flux de 2015, n'est plus un
  millésime de cette section.
- **Décision** : une base à la fois, jamais deux — elles n'ont pas les mêmes
  colonnes et ne se croisent pas.
- **Corrigé** : `preparer.bat` aurait réécrit le cube des règlements depuis les
  anciennes tranches, sans les nouvelles colonnes. Extraire écrivait le code du
  secteur et du type d'établissement au lieu du libellé. La région 5 s'appelait
  « DOM (ancien code) » : c'est l'outre-mer.
- **Écarté** : la nature d'accident du travail (`ATT_NAT`), toujours « sans objet »
  depuis 2017 dans les indemnités journalières.
- **À signaler** : `TOP_PS5_TRG` et `PSP_STJ_SNDS` sont vides sur 99,7 % du
  montant 2023 et 67 % de 2024. Quatre codes récents (86, 3406 à 3408) manquent au descriptif
  2024 et s'affichent par leur numéro.
- **Tests** : `test_detail.py` (9) ; 138 verts, build vert, écrans relus.

## Chantier 3 — La quantification des ALD non exonérantes (25/11/2026)

- **Fait** : note Word et classeur de calcul (`livrables/chantier3_ald/`),
  script `tools/etude_ald_non_exonerantes.py`. Sources officielles retrouvées :
  Sénat (PLFSS 2026 art. 29), annexe 5 du PLFSS 2027, Cour des comptes 2024.
- **Décision** : deux lectures de la mesure transitoire, faute d'avoir lu le
  décret ; brut et net montrés séparément ; l'impact assureur reste une
  hypothèse sans source, et c'est écrit.
- **Non réconcilié, signalé** : ALD exonérante DAMIR (2 950 M€) contre Cnam
  (environ 1 Md€) ; 160 000 arrêts longs Cnam contre 551 000 ameli ; 756 M€ de
  la Cour égal à notre valeur de 2021.
- **Reste** : l'écran « Simuler une réforme ».

## Simuler · trois ajouts ; Comparer plus lisible ; le vrai motif d'exonération (01/12/2026, suite)

- **Simuler** : la chaîne complète « pour 100 € facturés » (Sécu, ticket
  modérateur, dépassement ; dentaire 2024 : 32 / 21 / 47 € → 26 / 27 / 47 €) ;
  le portefeuille en € par assuré et par mois, effectifs collés depuis un
  tableur ; deux scénarios côte à côte avec leur écart.
- **Comparer** : « Que comparez-vous ? » en tête, en boutons par famille, la
  mesure à côté ; les séries juste dessous ; « Sur quel périmètre ? » ensuite ;
  titre du graphique en phrase. Étendu le jour même à Pathologies, CSP,
  Mortalité et Arrêts de travail (coquille `components/CompareQuestion.tsx`) :
  Simon veut ce format partout.
- **Filtre ALD** : remplacé par la variable EXO_MTF, ses 23 modalités et deux
  raccourcis (ALD exonérante = motifs 41 à 46, ou son contraire). Anciens liens
  `ald=` convertis ; cube des règlements : traduction exacte ou refus.
- **Débranché, code conservé** : Croisements, Tableau, et le mode « une variable
  selon une autre » de Comparer — demande de l'utilisateur, « on verra plus tard ».
- **Tests** : `test_motives_ald.py` (2), dépassement dentaire 2024 = 4 689 M€ ;
  144 verts, build vert.

## Simuler une réforme, et rangement (01/12/2026)

- **Fait** : un écran « Simuler une réforme » (barre latérale, rubrique SIMULER).
  Trois étapes — quels soins, quel taux, pour qui —, un chiffre, son calcul écrit
  en clair, un exemple pour 100 €, la répartition par âge, sexe, région et type de
  soin (montant ou par habitant), et l'application à un portefeuille par âge.
  Préréglage : le décret dentaire n° 2026-809 ; sinon tout grand poste.
- **Décision** : le serveur renvoie des bases, l'écran multiplie ; le curseur
  répond sans aller-retour. Le repère public est toujours comparé à son propre
  scénario (10 points).
- **Contrôlé** : le classeur dentaire retrouvé au dixième (523 / 441 / 431,5 M€) ;
  Pharmacie à 65 % → 55 % : 878 M€ ; portefeuille de 8 000 seniors : 13 € par
  assuré pour 15 points, contrats seuls.
- **Rangement** : fichiers ROC dans `livrables/etude_roc/`, descriptifs 2021 et
  2024 dans `docs/sources/`, diapo dentaire de Quynh-Le versé, ancienne note ALD
  retirée ; `CLAUDE.md` à jour.
- **Reste** : préréglages des décrets 2026-810 à 812 une fois leurs taux lus.
- **Tests** : `test_simulate.py` (3) ; 142 verts, build vert.

## Comparer · une variable selon une autre ; l'onglet Variables retiré, phase 2 (26/11/2026)

- **Fait** : Comparer a deux modes, « Des séries » (l'écran d'avant) et « Une
  variable selon une autre » (`damir/CrossSection.tsx`) : deux listes, « Variable »
  et « Détaillée selon », une carte de chaleur en parts de chaque ligne. Même
  règle que l'angle du Panorama : bases couvrant le grand poste, filtres de
  population appliqués ou nommés, modalités sous 1 % regroupées (douze lignes,
  huit colonnes au plus), tableau complet.
- **Fait** : l'onglet Variables et `DetailSection.tsx` sont retirés ; `detail.ts`
  ne garde que les types et le croisement. Un ancien lien rouvre le Panorama ou
  le croisement (`redirectVariables`).
- **Décision de l'utilisateur** : « Croiser avec » devient « Détaillée selon ».
  Camembert, carte de chaleur d'évolution et dénombrement ne restent que dans
  Extraire.
- **Tests** : 139 verts, build vert ; écran relu (ancien lien de croisement,
  ancien lien simple, IJ motif × sexe avec ALD ignorée, retour au mode séries).

## Panorama · « Plus de variables », phase 1 (26/11/2026)

- **Fait** : un septième angle du Panorama lit les cubes détaillés
  (`damir/moreVariables.ts`). Un seul sélecteur, rangé par base ; seules les
  bases qui couvrent le grand poste choisi sont offertes. Les filtres de
  population du Panorama s'appliquent quand la base porte la colonne ; ceux
  qu'elle ne porte pas (l'ALD toujours) sont nommés au-dessus du graphique.
  La mesure du Panorama est reprise ; absente de la base, le montant remboursé
  la remplace, et c'est dit.
- **Décision (graphiques minimalistes, demande de l'utilisateur)** : trois formes
  seulement — Répartition, Évolution, Carte pour les régions. Une modalité sous
  1 % du montant remboursé n'a pas de barre : elles rejoignent « Autres
  modalités », ou ne sont pas dessinées si elles pèsent ensemble moins de 1 %.
  Dix barres, six courbes au plus. Le tableau garde tout, la réserve le dit.
- **Décision** : âge, sexe, région du bénéficiaire et secteur ne sont pas
  reproposés (le Panorama a leur angle) ; ils restent des filtres.
- **Reste (phase 2)** : le croisement de deux variables passe dans Comparer, puis
  l'onglet Variables est retiré. Camembert, carte de chaleur et dénombrement n'ont
  pas d'équivalent dans l'angle : à trancher avant le retrait.
- **Tests** : 139 verts, build vert ; écran relu (Dentaire × taux, IJ × motif avec
  filtre ALD ignoré, IJ × caisse en carte, taux effectif en évolution).

## Base de remboursement et taux effectif (26/11/2026)

- **Fait** : deux mesures DAMIR, partout où le ticket modérateur existe :
  « Base de remboursement » (`bse_ref`) et « Taux de remboursement effectif »
  (`rem_ref` ÷ `bse_ref`). Même exclusion des postes sans base (`BASE_METRICS`).
  `METADATA_SCHEMA` 8 → 9. Quinze indicateurs.
- **Contrôlé à l'écran** : Variables, taux de remboursement, Dentaire 2024 :
  ligne 60 % = 4,25 Md€ de base et 60,0 % effectif ; ligne 100 % = 56,2 %, les
  forfaits C2S (base sans remboursement de référence) deviennent visibles.
- **Tests** : `test_base_and_effective_rate` ; 139 verts, build vert.

## Motifs numérotés, dentaire rechiffré (25/11/2026)

- **Fait** : le numéro précède chaque motif d'exonération (« 47 · ALD non exonérante
  (article L. 324-1) ») dans tous les écrans ; réserves mises à jour (0,10 M€ en
  2024, et non 0 € sur décembre). `METADATA_SCHEMA` 7 → 8. 138 tests verts.
- **Fait** : `tools/etude_dentaire_2026_809.py` et son classeur ; note Word et diapo
  client dans `livrables/reformes_2027/`.

## v3 · Phase 1 — Transitions homogènes dans Panorama

- **Fait** : hauteur de graphique constante **par lecture** et non plus par forme
  (Territoire 520 partout, Âge 430 partout) ; `id` de série stable ajouté aux
  builders mono-série qui n'en avaient pas (classement territorial, comparaison
  par sexe, `rankOption`, `pieOption`, `waterfallOption`) ; fondu court de 130 ms
  dans `EChart` quand la transition passe par une forme non morphable (carte).
- **Diagnostic** : le remontage de composant, suspecté, a été écarté par la
  mesure — le conteneur n'enregistre aucune mutation d'enfant. Les deux vraies
  causes étaient le redimensionnement du conteneur au milieu de l'animation et
  l'absence de `seriesKey` (aucun `id`) sur les formes mono-série.
- **Écarté** : rien.

## v3 · Phase 2 — Comparer n'importe quoi, et le dire en haut

- **Fait** : le bloc « Ce que je compare » remonte sous le titre, réduit à un
  résumé d'une ligne ; son édition s'ouvre en `position: absolute` (graphique
  déplacé de 0 px, mesuré). Nom de série éditable et persisté dans l'URL
  (`series_names`), avec un nom auto tiré de **ce qui distingue** la série des
  autres et non de tous ses filtres. Les formes cumulatives (Camembert) sont
  retirées — pas grisées — dès que deux séries diffèrent de population.
- **Décision** : le mode « comparer selon une dimension » reste le défaut ; les
  séries sur mesure sont l'extension, dans le même bloc, sans changer d'écran.
- **Écarté** : rien.

## v3 · Phase 3 — Pathologies, CSP et Mortalité sur le gabarit DAMIR

- **Fait** : les trois fiches n'ont plus qu'**un seul graphique piloté** par une
  barre de lectures et une barre de formes, comme DAMIR. Chaque base déclare ses
  lectures et ses formes licites dans son modèle (`pathologies/model.ts`,
  `csp/model.ts`, `mortality/model.ts`), sur le vocabulaire commun
  `charts/reading.ts`. Lecture, forme et mesure sont persistées dans l'URL.
- **Décision** : Mortalité n'offre **pas** de lecture Territoire et le dit — le
  CépiDc est une source nationale sans population de référence ; une carte y
  serait inventée. Les prévalences et les parts n'ouvrent ni camembert ni pile :
  ce sont des rapports, ils ne composent pas un tout.
- **Correction** : le classement (`rank`) mettait en rang des **séries** sur leur
  dernière valeur. Une fiche met en rang des **modalités** d'une série unique —
  régions, tranches, causes. `buildOption` prend désormais un `rankBy` explicite,
  et le classement par modalité porte une teinte unique : il encode une
  magnitude, pas des identités.
- **Écarté** : `pathologies/charts.ts` et `mortality/charts.ts`, devenus vides de
  sens une fois les formes tirées de `buildOption` ; `csp/charts.ts` se réduit à
  la carte, seule forme sans équivalent générique.

## v3 · Phase 4 — Croisements : une seule porte d'entrée

- **Décision** : Croisements n'expose plus que le mode Guidé. Choisir entre
  « Lien », « Modèle » et « Guidé » était déjà une question de spécialiste,
  posée avant même la question de fond.
- **Fait** : l'écran avancé part entier dans `correlations/AdvancedCross.tsx`,
  compilé mais non routé — le rebrancher tient en une ligne de rendu.
  `RegressionPanel.tsx` et les endpoints de corrélation restent en place et
  servis. Preuve que rien n'est embarqué pour rien : le lot Croisements passe de
  41,5 ko à 17,5 ko.
- **Écarté** : rien n'est supprimé.

## v3 · Phase 5 — Nommer l'axe, nommer le dénominateur

- **Fait** : `buildOption` et les constructeurs de Panorama prennent un titre
  d'axe, qui suit l'axe des modalités et bascule en ordonnée sur les formes
  horizontales. Année, Région, Tranche d'âge, Sexe, Cause de décès, Groupe
  socioprofessionnel, Séries comparées, Sujets comparés.
- **Fait** : nouvel écran « Ce que compte chaque mesure » dans Données & méthode
  — numérateur et dénominateur des 31 mesures des cinq surfaces, relevés dans le
  code du serveur et non de mémoire (`methodology/denominators.ts`).
- **Corrigé — Mortalité** : le mot « part » recouvrait deux dénominateurs. Sur
  l'évolution et les causes, une part se rapporte aux décès toutes causes ; sur
  les profils d'âge et de sexe, aux décès de la seule cause affichée. L'axe et
  les réserves le disent maintenant, lecture par lecture.
- **Corrigé — Croisements, défaut de fond** : la table de la Cartographie est
  départementale **et** porte ses agrégats (`dept = '999'`, `cla_age_5 =
  'tsage'`, `sexe = '9'`). `correlations.py` sommait les agrégats avec les
  cellules qu'ils résument : l'Île-de-France pesait 25,3 millions d'habitants au
  lieu de 12,5, et les patients d'une pathologie y étaient comptés quatre fois
  (2 779 240 au lieu de 694 790 pour le diabète en 2022). Le dénominateur compte
  en outre désormais des années-personnes, faute de quoi quatre ans de dépenses
  étaient rapportés à une seule année de population. Cinq tests verrouillent ces
  nombres contre la ligne qui fait autorité
  (`tests/test_correlation_denominators.py`).
- **Vérifié sur les données, pas supposé** : `population_reference` de la CSP
  vaut exactement la somme des effectifs des six groupes d'une même cellule ; le
  `MAX(npop)` de la Cartographie sélectionne bien la population générale, les
  pathologies propres à un sexe portant celle de leur seul sexe.
- **Signalé sans le corriger** : le taux de mortalité des Croisements emprunte
  son dénominateur à la Cartographie, faute d'en trouver un au CépiDc.
  Numérateur et dénominateur ne viennent donc pas de la même source ; la table
  des dénominateurs le dit en toutes lettres plutôt que de laisser croire à un
  taux homogène.
- **Écarté** : rien.

## v3 · Phase 6 — Quatre formes de plus, chacune sous condition

- **Fait** : aires empilées (part du total, année après année), barres
  divergentes autour de zéro sur la rampe `--diverge`, carte de chaleur
  année × modalité sur la rampe séquentielle, pyramide des âges. Toutes passent
  par `buildOption`, héritent donc des transitions, du titre d'axe et de
  l'export en clair.
- **Conditions, jamais un bouton grisé** : les aires et les écarts demandent
  deux années ; la carte de chaleur, quatre séries — en dessous elle est moins
  lisible que les barres qu'elle remplacerait ; les aires demandent en outre une
  mesure additive et des séries de même population. La pyramide n'est offerte
  que sur des effectifs : sur une prévalence ou une part, ses deux ailes
  seraient des taux et leur longueur mentirait sur le nombre de personnes.
- **Décision de nommage** : « Aires 100 % » a été renommé « Aires empilées ».
  Les séries retenues ne pèsent qu'une partie du total et l'empilement ne
  remplit pas la hauteur ; le nom dit la forme, l'axe dit la part.
- **Signalé, hors périmètre** : en thème sombre, les panneaux de contenu restent
  clairs dans toute l'application — y compris sur des écrans qu'aucune phase de
  v3 n'a touchés, Repères par exemple. C'est antérieur à cette mission et la
  correction demanderait de reprendre `styles.css`.
- **Écarté** : rien.

## v4 · Phase 1 + 1 bis — Un seul format de KPI, un axe entier, des nombres français

- **Fait (1.A)** : les cartes encadrées de Pathologies, CSP et Mortalité
  disparaissent. Les repères passent au format DAMIR — une ligne, valeur en gras
  et libellé discret — sur la même bande que le choix de forme, dans
  `ChartShell`. La question descend sous la bande : à trois éléments, la ligne
  débordait sur les écrans étroits.
- **Fait (1.B)** : le nom de l'axe des valeurs est écrit par ECharts **au-dessus**
  de la grille et n'entre pas dans `containLabel`. Avec 16 px de marge haute,
  « % de la population de référence Cnam » était coupé en deux dans la hauteur.
  La marge passe à 30 px, ici et dans les constructeurs de Panorama.
- **Fait (1 bis)** : `Bn` disparaît des formateurs — au-delà du milliard on
  écrit `1 250 Md €`, une seule unité. Un **niveau** ne porte plus de signe
  (`6,6 %` et non `+6,6 %`), le signe restant aux variations. `+1.03 point(s)`
  devient `+1,03 point`, virgule française et accord au pluriel, via un
  formateur nommé côté serveur. « 0,8 femme touchée pour 1 homme » devient
  « 0,8 femme pour 1 homme ».
- **Non vérifié** : la revue aux largeurs 1400 / 1240 / 860 / 720 / 620 px
  exigée par la mission n'a pas pu être faite — l'outil de navigation de cette
  session ne réduit pas le viewport capturé, il rend toujours en 1568 px. La
  bande de KPI est construite pour se replier (`flex-wrap`), mais ce
  comportement reste à contrôler sur un vrai écran étroit.

## v4 · Phase 2 — Le choix de palette descend au niveau du graphique

- **Fait** : le contrôle rouge / bleu quitte l'en-tête de l'application pour la
  bande du graphique, en fin de rangée, après le choix de forme. Même traitement
  segmenté que les autres contrôles (`.pathology-toggle`), sur les quatre bases :
  `ChartShell` le porte pour Pathologies, CSP et Mortalité, les deux sections de
  DAMIR l'ont dans leur propre bande.
- **Fait** : l'état vit dans l'adresse (`palette=blue`), doublé d'une mémoire
  locale. Les trois fiches réécrivent leur URL de bout en bout : elles reportent
  le paramètre explicitement, sans quoi elles l'effaceraient. DAMIR fusionne
  déjà dans les paramètres existants et n'a rien demandé.
- **Piège corrigé** : le contrôle est un **enfant** de la carte-graphique, et
  React exécute les effets des enfants avant ceux de leurs parents. Poser
  l'attribut depuis un effet le posait donc après que `useChartTokens` a lu ses
  couleurs et avant qu'il ait installé son observateur : la mutation passait
  entre les deux, et le premier tracé sortait en rouge malgré un choix bleu
  mémorisé. La palette est désormais appliquée dans `main.tsx`, avant le premier
  rendu.
- **Décision** : le ratio femmes / hommes de Pathologies descend dans le tiroir
  « Valeurs ». C'est une phrase entière, et sur la bande elle poussait les
  contrôles du graphique à la ligne — le cas que la phase 1 avait prévu.
- **Écarté** : rien. Le changement de palette ne déclenche aucune requête, ne
  remonte pas l'instance ECharts, et l'export PNG le suit puisque `readLightTokens`
  ne force que le thème, jamais la palette.

## v4 · Phase 3 — Pathologies : Panorama + Comparer

- **Fait** : la page devient une coquille à deux sections, comme DAMIR. Le
  périmètre de population et la mesure vivent dans la coquille et suivent d'une
  section à l'autre ; chaque section garde ce qui n'appartient qu'à elle — la
  pathologie affichée pour Panorama, la liste comparée pour l'autre.
- **Fait** : Panorama garde ses quatre lectures et ses réserves (masquage Cnam
  affiché et chiffré, repère France, prévalence absente qui reste absente). La
  lecture « Pathologies » quitte le panorama : elle *était* la comparaison.
- **Fait** : un **seul** sélecteur (`PathologyPicker`), sur le modèle de
  `SeriesPicker` — un résumé sur une ligne, une liste qui s'ouvre dans le flux,
  une recherche, huit pathologies au plus. Les deux champs empilés disparaissent,
  la liste déroulante native avec eux ; les puces s'alignent dans leur rangée au
  lieu de flotter sur le champ ; le décompte du catalogue descend dans le
  sélecteur, où il renseigne au lieu de déboguer.
- **Fait (serveur)** : les métadonnées portent le poids de chaque « top » sur le
  dernier millésime. Proposer 118 pathologies dans l'ordre de la nomenclature
  demande de connaître la nomenclature ; classées par nombre de patients, les
  plus courantes se présentent d'elles-mêmes.
- **Décision** : à une seule pathologie retenue, la section affiche une invite
  et non un graphique intitulé comme une comparaison. Les formes cumulatives —
  empilé, camembert — n'apparaissent que sur les effectifs : une prévalence est
  un rapport, deux prévalences ne s'additionnent pas.
- **Corrigé au passage** : l'axe d'une quantité s'intitulait « M unités ».
  L'appelant sait ce qu'il compte — patients, décès, personnes — c'est son mot
  qui est repris, précédé du seul multiplicateur.
- **Non fait, à signaler** : les séries sur mesure avec leur propre périmètre de
  population, que la mission mentionne pour Comparer. Toutes les pathologies
  comparées partagent le périmètre de la coquille ; la réserve le dit. Cette
  capacité n'existait pas auparavant sur Pathologies, rien n'est donc perdu.

## v4 · Phase 4 — CSP : Composition devient Comparer

- **Fait** : même coquille à deux sections que DAMIR et Pathologies. Millésime,
  territoire, âge, sexe et mesure vivent dans la coquille ; le panorama garde le
  niveau de nomenclature et la CSP observée, la comparaison garde sa liste.
- **Décision** : « Composition » disparaît comme lecture. Elle répondait à une
  question d'une autre nature que les trois autres — une comparaison déguisée en
  lecture. La composition d'un territoire s'obtient dans Comparer sous forme de
  vue (aires empilées sur les effectifs), au lieu d'un écran à part.
- **Fait** : la carte reste cliquable et change le territoire **commun**, que la
  comparaison suit ; les encarts DROM sont conservés.
- **Fait** : les deux niveaux de nomenclature cohabitent dans le sélecteur — on
  compare un grand groupe à une catégorie fine si la question l'exige, chaque
  entrée portant son niveau.
- **Réserve tenue** : une part n'est pas additive entre régions. Sur la mesure
  « Part », les formes cumulatives — aires empilées, empilé, camembert — ne sont
  pas offertes ; elles n'apparaissent que sur les effectifs. Vérifié à l'écran.
- **Fait** : `PathologyPicker` devient `components/EntityPicker`, partagé par
  Pathologies et CSP — et par Mortalité à la phase suivante. Trois usages réels,
  le seuil que se fixe le projet pour extraire un composant.

## v6 — Ergonomie de Comparer et finitions

- **Le tiroir remplace la superposition.** « Modifier les séries » ouvre un
  panneau ancré à droite qui **pousse** la page au lieu de la recouvrir : le
  graphique reste visible et se met à jour pendant qu'on modifie. Un seul
  défilement. `SeriesDrawer` porte la coquille pour les quatre bases qui
  comparent — `Échap`, piège à focus, retour du focus, pied fixe — et la ligne
  de série est ordonnée : pastille, nom, valeur, « Filtrer » écrit en toutes
  lettres, poignée, croix toujours visible sur 44 px.
- **Plus aucun `<select>` natif dans un réglage de périmètre.** `ChoiceSelect`
  les remplace jusque dans `AdvancedFilterPanel`, ce qui règle du même coup ses
  champs blancs en thème sombre. Le sélecteur de cause de Mortalité devient un
  contrôle unique avec recherche intégrée, et les trois filtres tiennent enfin
  sur une rangée.
- **Le bug de palette n'était pas dans l'infobulle.** La transition universelle
  appariait les marques de l'ancien tracé aux nouvelles ; les données étant
  identiques, ECharts gardait les éléments existants **avec leur style**. Le
  tracé entier restait rouge après un passage au bleu. `EChart` reconnaît
  désormais un changement d'apparence et rejoue l'option sans appariement.
- **Deux boucles capables de figer le rendu, trouvées et corrigées** : un effet
  du tiroir qui dépendait d'un `onClose` refait à chaque rendu, et le
  redimensionnement du graphique appelé depuis l'observateur qui mesure ce
  qu'il redimensionne.
- **Population** : la courbe 1975-2026 garde toutes ses valeurs mais n'espace
  ses marques que tous les cinq ans — elle se lisait comme un pointillé. La
  silhouette de référence de la pyramide est retirée : une polyligne en travers
  de deux séries opposées ne se lit pas.
- **Non vérifié** : les largeurs sous 1272 px. La fenêtre du navigateur piloté
  refuse de descendre plus bas dans cet environnement, et rétrécir la coquille
  ne déclenche pas les requêtes de média, qui portent sur la fenêtre.
- **Toujours ouvert, hors périmètre** : `.panel` reste blanc en thème sombre
  (`styles.css:151`). Le contraste saute désormais aux yeux à côté du tiroir,
  correctement thémé. Une ligne à passer aux jetons, qui repeint toute
  l'application — la décision appartient à l'utilisateur.

## v5 · Phase 2 — La population Insee : dénominateur et cinquième base

- **La structure annoncée a été contrôlée, pas supposée.** Les 53 onglets ont la
  même mise en page — blocs `Ensemble`/`Hommes`/`Femmes` en colonnes B, W et AR,
  21 colonnes chacun — et `tools/build_population.py` le vérifie avant de lire
  une seule valeur. Contrairement à ce qu'annonçait la feuille de route, les
  années 1990-1998 n'ont pas de mise en page différente : elles ont seulement
  trois lignes vides de plus et l'astérisque de La Réunion.
- **Le piège des 90 ans et plus était plus large que sa note.** Le classeur
  prévient que la Guadeloupe, la Guyane et la Martinique n'ont pas d'âge détaillé
  au-delà de 90 ans entre 1990 et 1998 ; **La Réunion est dans le même cas et la
  note ne le dit pas**. Le repère se lit donc dans la donnée — « 95 ans et plus »
  vide alors que « 90 à 94 ans » est renseigné — et la colonne
  `age_90_plus_agrege` marque les 144 cellules concernées. Une liste écrite à la
  main en aurait manqué un territoire sur quatre.
- **Le recalcul de l'« Ensemble » retrouve exactement le total publié** : zéro
  écart sur les 936 lignes région × année. C'est ce contrôle qui autorise à ne
  pas charger le troisième bloc.
- **Écartés et journalisés** : `France métropolitaine` (52 fois), `DOM` (37),
  `France métropolitaine et DOM` (37) — des agrégats, pas des régions. 33 480
  lignes produites, 18 régions, 1975→2026, 0,09 Mo.
- **Le dénominateur emprunté était à un seul endroit.** Le recensement demandé
  par la feuille de route donne : `analysis.py`, `explore.py` et `csp.py`
  n'emploient pas `npop` ; `pathologies.py` s'en sert pour la prévalence, qui
  *est* l'indicateur publié par la Cnam et le reste ; `correlations.py`
  l'empruntait pour tous ses taux « par habitant », avec un `MAX(npop)` par
  cellule pour éviter de le multiplier par le nombre de pathologies. C'est ce
  dernier qui bascule sur l'Insee, moyenné sur l'année.
- **L'écart, mesuré sur trois mesures témoins (2023, avant → après)** :
  dépense remboursée par habitant en Île-de-France, 1 525,80 € → 1 488,65 € ;
  prévalence du diabète en Île-de-France, 5,86 % → 5,72 % ; décès pour 100 000
  habitants au niveau national, 945,71 → 929,75. Sur les douze régions communes
  l'écart médian est de −1,8 %, et il va de −5,9 % à +2,6 % : la population
  résidente n'est pas la population protégée, et le rapport des deux n'est pas
  le même partout. Rien n'est lissé ; l'écran nomme désormais le dénominateur
  dans ses réserves, et la table de Méthodologie porte les deux.
- **Corrigé en route** : le filtre des douze régions communes s'appliquait aussi
  à l'axe national, où le numérateur couvre la France entière. Le taux de
  mortalité y était gonflé de 2 %.
- **La cinquième base** suit le gabarit des autres — filtres dans la coquille,
  quatre lectures, formes décidées par le modèle — **sans section Comparer**,
  qui n'aurait rien apporté. La pyramide des âges n'est offerte que sur la
  lecture Âge, sexe non filtré, sur des effectifs : `buildOption` gagne un
  `overlay`, deux séries en trait fin, qui porte la silhouette de la première
  année de la période.
- **Rupture de champ signalée** : la courbe France entière saute en 1990 (entrée
  des DROM) et en 2014 (Mayotte). Ce sont des changements de champ, pas des
  variations de population, et la réserve le dit.
- **Non fait, et assumé** : la prévalence de la fiche Pathologies garde le
  dénominateur de la Cnam. C'est l'indicateur que la Cartographie publie ;
  le diviser par une autre population produirait un chiffre que personne n'a
  publié. Les deux coexistent, nommés, et la table de Méthodologie donne
  l'écart. Le dénominateur Insee sert partout où l'outil construit **lui-même**
  un taux, c'est-à-dire dans les Croisements.

## v5 · Phase 1.D — Comparer, le même geste sur les quatre bases

- **Un seul gabarit, pas trois copies.** `charts/compareReading.ts` porte
  désormais le catalogue de vues et le constructeur de la comparaison ; les
  trois modèles ne font plus que déclarer ce que leur mesure autorise. Trois
  listes de vues voisines mais jamais identiques ne restent pas identiques
  longtemps, et la consigne était l'identité.
- **Les vues manquantes arrivent** : Base 100 et Variation, que seul DAMIR
  offrait, sont maintenant partout. **Écart assumé** : « Empilé » figure sur les
  trois bases et pas sur DAMIR, qui l'a écarté en v4 ; le retirer supprimerait
  une capacité, il reste.
- **Le rail de DAMIR, porté tel quel.** `components/SeriesRail.tsx` réemploie
  ses classes — `compare-rail*`, `series-*`, `scope-editor*` — plutôt que d'en
  inventer de voisines. Chaque série y porte son périmètre, son nom écrit à la
  main, ses filtres résumés en gris, et le bouton « dupliquer » remplace la
  « série libre » de DAMIR : c'est lui qui permet de comparer le diabète en
  Île-de-France au diabète en Occitanie, deux séries sur le même code.
- **La période reste commune**, contre la lettre du tableau de la mission qui
  citait le millésime parmi les filtres par série : la ligne suivante impose une
  période commune, et deux axes du temps différents ne se comparent pas.
- **Les poids descendent dans les métadonnées.** `csp_metadata` publie
  l'effectif du dernier millésime par catégorie, `mortality_metadata` les décès
  de la dernière année **et la hiérarchie « dont … »** (`detail`, `chapter`),
  qui dormait dans le cube sans être exposée. C'est ce qui donne le classement
  par poids réclamé, les sélections d'ouverture, et la seule chose qui rende un
  « reste » calculable sans mentir.
- **« Reste du périmètre » : offert là où un tout existe, absent ailleurs.**
  CSP le calcule exactement (l'endpoint d'évolution renvoie le dénominateur avec
  l'effectif), à un seul niveau de nomenclature à la fois. Mortalité le calcule
  entre chapitres, sur « Toutes causes ». **Pathologies ne l'offre pas** : la
  nomenclature Cnam s'emboîte et une même personne compte dans chacune de ses
  pathologies — le tout dont on retrancherait la sélection n'existe pas.
- **Corrigé au passage, deux mensonges de forme.** Le camembert cumulait les
  périodes : sur un stock de personnes il annonçait 247 millions d'actifs. Il
  porte maintenant la dernière période, et le dit au centre comme en réserve.
  Les étiquettes de bout de courbe, elles, débordaient du canevas et se
  recouvraient ; elles sont bornées, effacées quand elles se chevaucheraient, et
  `ChartShell` gagne la légende HTML de DAMIR pour porter l'identité des séries.
- **La sélection d'ouverture de Pathologies, corrigée.** « Maladies
  neurologiques ou dégénératives » n'existe pas sous ce nom : la Cartographie
  publie « Maladies neurologiques ». Le repli prenait la plus lourde du
  catalogue — donc les hospitalisations — au lieu de la plus proche. Il cherche
  maintenant le libellé le plus proche et **écrit la substitution en réserve**.
- **Retiré** : `EntityPicker` et `pathologies.css`, entièrement morts une fois
  le rail partagé en place.
- **Défaut de thème, hors périmètre, à trancher.** En sombre, `.panel` reste
  blanc (`styles.css:151`) et tous les champs sont forcés en blanc
  (`styles.css:2081`, `background-color: #fff !important`). C'est le « défaut de
  thème déjà signalé » : deux lignes à passer aux jetons, mais qui repeignent
  toute l'application — la décision appartient à l'utilisateur.
- **Non vérifié** : les largeurs sous 1272 px. La fenêtre du navigateur pilotée
  refuse de descendre plus bas dans cet environnement.

## v5 · Phase 1 (partielle) — 1.A, 1.B, 1.C faits ; 1.D fait depuis

- **1.B — cause commune trouvée et traitée à la source.** Sur les formes
  horizontales — classement, écarts, cascade — ECharts posait le nom de l'axe
  des **valeurs** au bout de l'axe, c'est-à-dire en haut à droite du tracé :
  exactement là où arrive l'étiquette de la plus longue barre. D'où les deux
  textes superposés. Il passe au milieu, sous l'axe, où la place est libre. Le
  titre des modalités, lui, était rogné par une marge haute de 24 px pour un
  écart de 14 px et une ligne de 12 px ; elle passe à 34.
- **1.A** : le bandeau « Ce que je compare » sort du panneau blanc et se pose
  sur le fond ivoire, entre les filtres et le graphique. Plus de surface grise :
  une rangée de puces et un filet en dessous. Les quatre bases sont alignées.
- **1.C** : Pathologies gagne la carte choroplèthe. `csp/charts.ts` devient
  `charts/mapOption.ts`, partagé. Un territoire sans valeur publiée — masquage
  Cnam — reste en `--map-void` : la carte ne reçoit que les territoires dont la
  valeur existe, une absence n'étant pas une valeur basse. Clic = ouverture de
  la région, comme sur DAMIR.
- **Fait aussi** : la comparaison de Pathologies s'ouvre sur Diabète, Cancers et
  Maladies neurologiques ou dégénératives, avec repli sur la pathologie la plus
  lourde encore libre si un libellé manque.
- **Non fait — 1.D.** Le gabarit Comparer de DAMIR n'est pas encore porté à
  l'identique : il manque les **filtres par série** (`AdvancedFilterPanel` par
  série, périmètre propre, nom éditable), le complément « Reste du périmètre »,
  et les sélections par défaut de CSP et Mortalité, qui demandent des poids que
  leurs catalogues ne portent pas encore. C'est le gros morceau de la phase.
- **Non vérifié** : la revue aux cinq largeurs dans les deux thèmes, l'outil de
  navigation de cette session capturant toujours en 1568 px.

## v4 · Phase 5 — Mortalité : Comparer les causes

- **Fait** : même coquille à deux sections. Millésime, population et mesure
  vivent dans la coquille ; le sélecteur hiérarchique de cause reste au
  panorama, la comparaison a sa propre liste.
- **Décision** : « Causes » disparaît comme lecture. Elle classait les douze
  premières les unes contre les autres — une comparaison présentée comme une
  lecture. Rien n'est perdu : le catalogue du sélecteur est classé par nombre de
  décès, retenir les premières reproduit l'ancien classement.
- **Dérogation assumée, documentée** : pas de lecture Territoire. Le CépiDc
  publie des effectifs nationaux, sans découpage régional ni population de
  référence. La réserve `SCOPE_NOTE` en donne la raison sur chaque graphique.
- **Fait** : les décès étant additifs, empilé, aires empilées et camembert sont
  licites ici sur la mesure « Nombre » — c'est la base où ils ont le plus de
  sens. Sur la « Part », déjà rapportée au total toutes causes, ils disparaissent.
- **Réserve ajoutée** : les causes de la nomenclature s'emboîtent ; additionner
  une cause et l'un de ses sous-ensembles compterait deux fois les mêmes décès.
- **Économie** : la coquille charge la fiche de la cause courante une seule fois
  et la sert deux fois — au panorama pour l'afficher, à la comparaison pour
  classer son catalogue.

## v4 · Phase 6 — Transitions homogènes sur les quatre bases

- **Diagnostic (mesuré, pas supposé)** : le piège classique — une `key` React
  sur le conteneur, qui détruit l'instance et rend toute transition impossible —
  est **absent** du dépôt. Depuis la phase 3 de v3, les quatre bases passent par
  le même `ChartShell` → `EChart` que DAMIR : le chemin de rendu était déjà
  unifié, `notMerge` + `lazyUpdate` + `withMorphing` compris.
- **Corrigé** : `prefers-reduced-motion` n'était plus respecté. Je l'avais perdu
  en retirant le fondu manuel qui bloquait le passage vers la carte. Sous ce
  réglage, l'animation ECharts et la transition universelle sont maintenant
  coupées à la source — un mouvement bref reste un mouvement.
- **Rappel de ce qui a été réglé plus tôt** : le fondu manuel autour des cartes
  passait le conteneur à l'opacité zéro *avant* le rendu du fond de carte ; le
  blanc n'était pas la transition mais l'attente. ECharts enchaîne seul, et
  `divideShape: "clone"` étend l'enchaînement au changement de **lecture**, pas
  seulement de forme.
- **Écarté** : rien. `stale` garde l'opacité réduite plutôt qu'un squelette, et
  aucun module ECharts nouveau n'était nécessaire.

## v3 · Après-coup — le périmètre par série, enfin atteignable et juste

Deux défauts signalés à l'usage sur « Ce que je compare ». Les filtres de
population existaient depuis la phase 2 mais personne ne pouvait les atteindre,
et le seul chemin qui y menait faussait la série.

- **Le tiroir était rogné.** `.scope-editor` s'ouvrait en `position: absolute`
  au-dessus d'une liste qui vit déjà dans un panneau à défilement : deux zones
  de défilement imbriquées se disputaient la molette, et la section Population —
  sexe, âge, territoire, assurance, enveloppe, motif — restait sous la coupure.
  Le tiroir revient **dans le flux**, sous sa ligne de série : il pousse la
  liste, et le seul défilement du panneau y donne accès en entier.
- **La modalité se perdait en silence.** Ouvrir le périmètre d'une série tirée
  d'une modalité l'initialisait au périmètre *commun*, sans sa propre
  restriction : régler « Pharmacie » sur les femmes en faisait *tous les postes,
  femmes*, et le montant triplait sans que rien ne l'annonce. `scopeForSeries`
  amorce désormais le périmètre avec la modalité de la série. « Pharmacie ·
  Femmes » se lit à 11–16 Md € là où la pharmacie entière pèse 25–34.
- **Réglage, pas code** : le thème sombre était resté enregistré dans le
  navigateur après les vérifications de la phase 6. Les « barres horizontales »
  vues sur les courbes en étaient la conséquence — les lignes de grille passent
  au quasi-noir en sombre et se détachent sur un panneau resté clair, ce qui est
  le défaut de thème déjà signalé ci-dessus.

## Mission « 3 blocs » · Bloc 1, point 1.1 — le thème sombre tranché

Le défaut le plus visible du produit : `theme.css` portait deux thèmes complets,
mais `styles.css` repeignait les panneaux en blanc par-dessus. Décision prise :
**garder la bascule et rendre le sombre propre**, pas la retirer.

- **Fait — la cause, pas les deux symptômes.** Les deux lignes citées par
  l'audit (`.panel { background:#fff }` et le `background-color:#fff !important`
  des champs) n'étaient que les plus voyantes d'un ensemble : **327 règles
  atteignables** portaient une couleur en dur. Toutes sont passées aux jetons.
  Vérifié par script : plus aucune couleur en dur dans une règle atteignable.
- **Fait — les jetons qui manquaient.** `theme.css` n'avait ni fond ni filet
  pour les états, ni encre d'infobulle, ni anneau de focus, ni couleur pour le
  repère « B ». Ajoutés dans les trois portées (clair, `prefers-color-scheme`,
  `[data-theme="dark"]`) : `--good-wash/-line`, `--warning-wash/-line`,
  `--info-text/-wash`, `--counterpart(-ink)`, `--tooltip-surface/-ink`,
  `--overlay`, `--focus-ring`.
- **Fait — vérifié à l'écran.** Les neuf écrans parcourus en sombre forcé, plus
  le tiroir des séries, le bandeau « Ce que je compare », les popovers, le
  tiroir de méthode et son voile, les tableaux repliés, le panneau « Plus de
  filtres ». Contrôle de non-régression en clair sur Comparer et Référentiel.
- **Écarté — la barre latérale.** Elle est sombre dans les deux thèmes
  (`--sidebar` passe d'un brun très foncé à un noir) : ses encres claires sont
  justes des deux côtés, et les passer aux jetons d'encre les rendrait *fausses*
  en clair. Ses couleurs en dur restent, délibérément, et c'est écrit en tête de
  `styles.css`.
- **Écarté — les règles mortes.** 251 des 434 classes de `styles.css` ne sont
  citées nulle part dans le code ; elles portent encore ~490 couleurs en dur.
  Elles ne peignent rien. Les toucher aurait gonflé le diff sans rien changer à
  l'écran, et `styles.css` ne doit pas être réécrit en une passe : elles
  partiront avec leurs sélecteurs au point 2.4.
- **Conséquence assumée en thème clair.** Consolider vers les jetons déplace
  légèrement deux teintes : le bandeau « masqué » du catalogue passe d'un ocre
  `#d28a37` au `--warning` du thème, et le bandeau « pondéré » d'un vert-de-gris
  `#4d8b7a` au `--good`. Même rôle, teinte du système plutôt que teinte locale.
- **Non vérifié** : le rendu sous 1272 px, dans les deux thèmes — c'est
  l'objet du point 1.2, pas de celui-ci.

## Bloc 1, points 1.3 · 1.4 · 1.6 · 1.9 — les listes, les chaînes, le code mort

- **1.3 fait.** `logical_names` est dérivée des fichiers présents plutôt que
  tenue à la main : la reprise d'asset périmé couvre désormais tous les écrans,
  y compris ceux qui n'existent pas encore. Cinq tests neufs, dont le cas d'une
  empreinte Vite contenant elle-même un tiret et celui de `vendor-react` qui ne
  doit jamais se rabattre sur `vendor`.
- **1.4 fait.** `lifespan` remplace `on_event` (plus aucun warning) ; le compte
  des sources vient du catalogue ; `DESIGN.md` décrit deux sections DAMIR et le
  tiroir des séries à la place de `.free-series` et `.scope-editor`, disparus.
- **1.6 fait.** `AdvancedCross.tsx` supprimé (673 l.), avec `runCorrelation` et
  `POST /api/correlations`, devenus sans appelant.
- **1.6 écarté, volontairement.** `correlate()` reste dans `correlations.py`
  sans appelant : elle est seule à employer `statistics.py`, et c'est le point
  2.2 qui décide du sort de ce module — il prévoit explicitement ce nettoyage
  « après 1.6 ».
- **1.9 fait.** `docs/ETAT_DES_LIEUX.md` supprimé : deux photos du code se
  contredisaient. `app/LISEZMOI.md` est nommé référence unique dans `CLAUDE.md`,
  et ses propres renvois au fichier supprimé sont retirés. `MISSION_V6.md`,
  achevée, rejoint `docs/missions/`.

## Bloc 1.5 — les réserves dans l'image : tranché

`CLAUDE.md` disait qu'elles voyagent en entier ; `exportSlide.ts` les avait
retirées en entier. **Ni l'un ni l'autre.**

- **Décidé.** L'image porte le **nombre** de réserves et **où les lire**, pas
  leur texte : « 1 réserve méthodologique accompagne cette lecture — “Ce que ce
  graphique ne montre pas”, dans l'outil. » Une ligne, dans la teinte d'accent,
  au-dessus de la source. Raison : un pavé sous un graphique de présentation
  fait perdre le graphique, mais une image muette laisse croire qu'il n'y avait
  rien à dire. La règle qui reste : *une image ne donne jamais moins
  d'avertissement que l'écran, elle peut en donner une forme plus courte.*
- **Fait.** `caveatCount` traverse `ExportPngButton` depuis les quatre points
  d'appel (ChartShell, Panorama, Comparer, Croisements). Aucune ligne écrite
  quand il n'y a pas de réserve : annoncer « 0 réserve » serait une affirmation
  plus forte que le silence, et fausse.
- **Trouvé au passage.** `GuidedPanel` déclarait `guidedCaveats` avec un
  commentaire disant que la garde écologique « doit voyager avec l'image » — et
  la liste n'était lue nulle part. L'intention était écrite, pas branchée ; elle
  l'est maintenant.
- **Aligné.** Le principe de `CLAUDE.md` est réécrit pour dire la décision.
- **Vérifié** sur une image réellement produite : mention au singulier, teinte
  d'accent, pied non chevauché.

## Bloc 1.8 — le rouge n'est plus la couleur par défaut d'un tracé

- **Décidé : graphite d'encre**, pas bleu profond. Le bleu serait entré en
  collision avec `--series-2` et avec la rampe bleue ; le graphite ne collide
  avec rien. Une série seule n'encode aucune catégorie : elle ne doit porter
  aucune teinte. Nouveau jeton `--plot-solo` (#4a463d clair, #d7d3c8 sombre),
  lu par `soloColor()`. Contrastes mesurés : 9,4:1 sur blanc, 12,1:1 sur la
  surface sombre.
- **Le graphite ne suit pas la bascule de palette.** Celle-ci gouverne ce qui
  code une grandeur — la rampe — et l'ordre des teintes catégorielles, pas
  l'absence de teinte. Le bouton reste, en réglage secondaire, comme demandé.
- **Palette hiérarchisée.** Rangs 1-3 inchangés, à pleine saturation ; rangs
  4-8 en récession, chroma de 0,135 à 0,108 et clarté étalée.
- **Les six contrôles, rejoués dans les deux modes** (tableau complet en tête de
  `theme.css`). Le progrès porte exactement sur le défaut constaté — la
  confusion à six séries en vision normale, toutes paires : **7,1 → 15,9 en
  clair** (l'échec devient un succès), **7,1 → 9,9 en sombre**. Les cinq
  contrôles « adjacent », ceux qui valent pour les courbes et les barres,
  restent au vert dans les deux modes, contraste 3:1 compris en sombre.
- **Non résolu, et non résoluble : la séparation daltonienne toutes paires.**
  Le plafond est atteint dès le trio de tête — rouge et vert tombent à ΔE 6,9
  en deutéranopie — et aucun choix sur les rangs suivants ne le relève. Huit
  teintes catégorielles simultanément distinguables n'existent pas. La réponse
  n'est pas une meilleure teinte : c'est de ne pas faire porter à la couleur
  seule ce qu'elle ne peut pas porter — étiquettes directes, vue tableau,
  légende, repli en « Reste du périmètre », tous déjà présents.
- **Écarté.** Retoucher les rangs 1-3 : cela aurait repeint tous les graphiques
  existants pour un gain nul sur le plafond, qui vient de la paire rouge/vert
  elle-même.
- **Écart de méthode assumé.** La bande de clarté du mode sombre (0,48–0,67
  contre 0,43–0,77) laisse deux fois moins de place pour étaler la clarté :
  c'est la raison du reste de l'écart entre les deux modes, et elle n'est pas
  contournable sans sortir de la bande ou perdre le contraste 3:1.

## Bloc 1.7 — faire respirer le haut de page

Sur Comparer, six bandes s'empilaient avant le tracé. Trois sont parties.

- **Fait — l'axe de comparaison descend dans la barre de filtres.** Choisir de
  comparer des postes plutôt que des régions est un choix de *sujet*, au même
  titre qu'un filtre. La rangée de huit onglets qui vivait sur la bande du
  graphique devient un `ChoiceSelect` « Comparer selon », en tête de la seconde
  ligne — l'emplacement que le commentaire de `ScopeBar` prévoyait déjà. Son
  panneau s'ouvre **au-dessus** du contenu : la barre ne change pas de hauteur.
- **Fait — cinq vues d'accès direct, le reste replié.** Nouveau composant
  partagé `ViewSwitch` : Courbes, Barres, Classement, Base 100, Variation
  restent à un clic ; Empilé, Camembert, Aires empilées, Écarts et Carte de
  chaleur passent sous « Autres vues », avec leur nombre. Quand la vue active
  est repliée, le bouton porte son nom — sinon rien ne dirait pourquoi l'écran
  affiche un camembert. **Le repli est cosmétique** : `offeredViews()` continue
  de retirer les formes qui mentiraient, elles n'arrivent pas jusqu'au
  composant. Vérifié : sur Pathologies, où la prévalence n'est pas additive, il
  ne reste qu'une vue repliée au lieu de cinq.
- **Fait — une seule amorce par écran.** Sur Comparer, « Comparer selon · grands
  postes » répétait l'axe désormais lu dans la barre, et le titre, lui, ne le
  portait pas : le titre devient « Montant remboursé par grands postes —
  5 séries ». Sur les quatre bases, les amorces `X · comparaison` sont du pur
  bruit et disparaissent ; celles de Panorama gardent le *sujet* et perdent le
  nom de la base, déjà porté par l'en-tête de page et la barre latérale.
- **Écarté.** Réécrire les titres des modèles pour y fondre le sujet : cela
  aurait touché les noms de fichiers d'export et les titres pré-remplis du PNG,
  pour un gain que le dédoublonnage des amorces obtient déjà.
- **Rien de fonctionnel n'a disparu** : les huit axes de comparaison et les dix
  vues restent tous atteignables, seule la densité change.

## Bloc 1.2 — la revue responsive, enfin faite

Signalée deux fois comme « non vérifiée ». Faite aux sept largeurs (1400 · 1272
· 1240 · 1024 · 860 · 720 · 620), sur les neuf écrans, dans les deux thèmes.

**Méthode.** La fenêtre Chrome étant maximisée, elle refuse de rétrécir sous la
largeur de l'écran (1272 px CSS ici) : les redimensionnements réussissaient en
apparence sans rien changer. L'application est donc chargée dans une **iframe**
dont on fixe la largeur — les media queries s'y évaluent sur la largeur de
l'iframe, ce qui donne un contrôle exact **et** l'accès aux largeurs supérieures
à celle de l'écran. Une sonde mesure ensuite trois choses : la page qui déborde,
un élément qui sort de son conteneur, un texte rogné sans ellipse ni défilement.
Regarder neuf écrans à sept largeurs à l'œil aurait laissé passer les 2 px.

**Trois défauts trouvés et corrigés :**

1. **Le panneau des listes multiples sortait de l'écran** dès 1240 px. Il était
   tendu `left: 0; right: 0` avec 240 px de largeur minimale : un champ plus
   étroit le faisait grandir vers la droite, et sur Territoire / Âge / Sexe il
   passait le bord. Il est désormais ancré à droite — tous les sélecteurs
   multiples de la barre vivent dans sa moitié droite.
2. **Régression que le point 1.7 venait d'introduire** : la grille à sept
   colonnes de la barre de Comparer a une spécificité supérieure aux paliers
   existants, qui ne la rattrapaient donc plus. La page défilait
   horizontalement de 59 px à 1024 et de 223 px à 860. Les paliers citent
   maintenant la variante.
3. **Le double de mesure du bandeau « Ce que je compare »** était en
   `position: absolute` : invisible, mais il **compte dans le débordement
   défilable de son ancêtre**, et large de `max-content` il faisait défiler la
   page entière. Passé en `fixed`, il n'entre plus dans cette zone et mesure
   toujours aussi juste.
4. **Les boutons d'export d'Extraire** sortaient de 138 px sous 790 px :
   `.hero` était en `nowrap`. Il passe à la ligne — c'est la cause, partagée par
   tous les écrans, pas l'instance.

- **Aucune police n'a été réduite** : les quatre correctifs portent sur
  l'ancrage, la spécificité, le mode de positionnement et le retour à la ligne.
- **Résiduel accepté** : 2 px de débordement sur Extraire à 860 px, dans le
  bruit d'arrondi d'un affichage à dpr 1,5. Invisible, sans barre de défilement.
- **Faux positif consigné** : la sonde signale le `✕` des puces de comparaison
  comme rogné de 11 px. C'est sa cible tactile de 44 px, volontairement plus
  large que le bouton de 22 px — à ne pas « corriger » au prochain passage.

## Bloc 2.1 — Repères devient un tableau croisé

L'écran choisissait une source, puis un calcul parmi six, et produisait **un
chiffre** que Panorama affichait déjà. Il devient un croisé dynamique : l'objet
que tout le monde a manipulé dans un tableur, donc zéro apprentissage.

- **Serveur — `pivot.py` (213 l.) et `POST /api/pivot`.** Le contrat central est
  tenu : composantes brutes par cellule + `formula_spec`, jamais un indicateur
  calculé. `cube_where` et les helpers d'`explore.py` sont réutilisés — pas de
  second chemin d'agrégation. Plafond de 2 000 cellules, `ValueError` en
  français au-delà.
- **Trois paquets par cellule, et pas un de plus** : période, première année,
  dernière année. C'est le strict nécessaire pour dériver les six agrégations
  sans une charge utile proportionnelle au nombre d'années.
- **Une forme qui mentirait n'est pas offerte.** Variation et TCAM comparent la
  première à la dernière année, cellule par cellule : quand l'année *est* l'un
  des axes, chaque cellule se comparerait à elle-même. Les deux agrégations sont
  alors **absentes**, avec la raison écrite — pas grisées. Trouvé à l'écran, pas
  en relisant le code : le premier essai rendait un tableau vide sans rien dire.
- **Client** : `pivot/model.ts` (agrégations, teinte, tri), `PivotPage.tsx`,
  `pivot.css`. Totaux de ligne/colonne/général, tri sur n'importe quelle
  colonne, rampe séquentielle — totaux exclus de l'échelle, sinon tout paraît
  pâle. Bascule graphique. **Méthode dépliée conservée.**
- **Exports** : CSV côté client, PNG par le chemin commun, Excel en passant le
  croisement à Extraire — une seule fabrique de classeur dans le produit.
- **Nommage** : l'entrée devient **Tableau**. `?page=benchmarks` redirige vers
  `pivot` plutôt que de tomber sur l'écran par défaut.
- **Retiré** : `BenchmarksPage.tsx` (1 137 l.), `benchmarks/charts.ts`,
  `/api/workbench`, et le moteur de `studio.py` — **1 089 → 320 lignes**.
  `reliability_metadata` est conservée, comme demandé.
- **Tests** : 8 neufs sur le pivot (contrat, totaux = somme des cellules,
  plafond, ordre du temps, recoupement avec le cube). Les 11 tests du workbench
  partent avec lui. 55 tests verts, au-dessus du plancher de 54.
- **Écart signalé** : la « dispersion » de l'ancien écran n'est pas reprise
  comme agrégation. Elle se lit directement dans le tableau — l'étendue des
  cellules d'une ligne est ce que la teinte montre — et un chiffre de plus
  n'aurait rien ajouté.
- **Dérive documentaire corrigée au passage** : `DESIGN.md` affirmait encore que
  la série seule prend `--accent` (faux depuis 1.8) et que les réserves partent
  entières dans l'image (faux depuis 1.5).

## Bloc 2.2 — Croisements : plus simple à comprendre

L'écran était déjà bon — porte unique, unité fixée, encart écologique
permanent. Trois simplifications, et rien touché à ce qui protège la lecture.

- **Une variable par défaut** : c'était déjà le cas. Ce qui ne l'était pas :
  les trois sources d'une deuxième variable étaient trois boutons permanents,
  qui donnaient à un écran simple l'air d'un formulaire. Elles vivent derrière
  un seul « + Ajouter une variable ».
- **Le graphique des effets n'apparaît qu'à partir de deux variables.** À une
  seule, il redisait la phrase sous la forme d'un segment unique sur un axe.
- **La phrase coupée en deux.** Verdict en français simple, en corps de texte ;
  effet et intervalle à 95 % en dessous, en plus petit et en chiffres tabulaires.
  Les deux tenaient dans une seule phrase, parenthèse comprise : celui qui vient
  savoir *s'il y a un lien* devait traverser « effet : +2,4 % ; IC à 95 % :
  0,8 à 4,1 » pour l'apprendre.
- **Inchangés, délibérément** : le langage écologique, le gabarit qui nomme les
  cellules région × âge × sexe, et l'encart permanent « Comment lire ces
  résultats ». Vérifié à l'écran.
- **Nettoyage** : `correlate()`, ses avertissements typés et le retrait de
  tendance quittent `correlations.py` (1 200 → 1 025 l.) — plus aucun appelant
  depuis 1.6.
- **Gardé, et pourquoi** : `statistics.py`, bien qu'aucun code applicatif ne
  l'appelle plus. Ce n'est pas le cas d'`AdvancedCross` : c'est une
  bibliothèque de fonctions pures, sans couplage à l'API, testée contre des
  valeurs publiées. Elle ne coûte rien à garder, et le point **3.6** en a besoin
  nommément — la bande d'incertitude d'une prolongation vient des résidus, donc
  d'une loi de Student.
- **Signalé, hors périmètre** : rien n'empêche d'expliquer une mesure par
  elle-même (effet 0 %, intervalle nul). C'est une forme qui ne ment pas mais
  qui n'apprend rien ; à traiter si l'usage le remonte.

## Bloc 2.3 — un seul module d'export

Le motif CSV + Excel était recopié **cinq fois** dans `main.py`, pour plus de
400 lignes quasi identiques.

- **Fait.** `app/exports.py` : une `ExportSpec` par source — nom de fichier,
  colonnes, lignes, largeurs, métadonnées — et deux fonctions, `csv_response`
  et `xlsx_response`. `main.py` passe de **1 189 à 986 lignes**, et chaque
  source tient désormais en une trentaine de lignes déclaratives.
- **Rien perdu, et même gagné.** DAMIR, CSP et Pathologies n'avaient ni
  en-têtes figées, ni largeurs de colonne, ni bandeau coloré : ils les ont
  maintenant. Le dictionnaire des mesures DAMIR et l'état de consolidation sont
  portés par `extra_blocks`, un mécanisme général plutôt qu'un cas particulier.
- **Ce qui reste réglable par source, parce que c'en est vraiment un choix** :
  le format des pourcentages — une décimale pour DAMIR et Pathologies, deux
  pour les trois autres. Unifier aurait été un appauvrissement déguisé en
  cohérence.
- **Non déplacé, volontairement** : la limite de 250 000 lignes et les règles de
  cohérence par source (« conservez la dimension Cause… ») restent dans les
  `*_extraction_rows`, où elles protègent la requête et pas seulement le
  fichier. Elles se sont d'ailleurs manifestées en écrivant les tests, ce qui
  est la preuve qu'elles tiennent toujours.
- **Tests** : `test_exports.py`, 6 tests qui parcourent **les cinq sources** —
  point-virgule et nomenclature d'octets, deux feuilles, en-têtes figées,
  source et date, dictionnaire DAMIR, largeurs et formats, et une valeur
  absente qui reste vide. 61 tests verts.
- **Trouvé en écrivant les tests** : sur une colonne unique, le module `csv`
  écrit `""` pour distinguer un champ vide d'une ligne vide. Artefact du
  format, pas du produit — le test porte donc sur deux colonnes, comme la
  réalité.

## Bloc 2.4 — découper les fichiers volumineux

Un fichier par commit, sans changer de comportement. Six découpages.

| Fichier | Avant | Après | Nouveau fichier |
|---|---:|---:|---|
| `correlations.py` | 1 200 | 706 | `regression.py` (360) |
| `main.py` | 1 189 | 680 | `repository.py` (342) + `exports.py` (2.3) |
| `studio.py` | 1 089 | 320 | *(vidé au point 2.1)* |
| `buildOption.ts` | 887 | 280 | `chartBase.ts` (171) + `chartForms.ts` (512) |
| `explore.css` | 891 | 587 | `seriesPicker.css` (314) |
| `damir/CompareSection.tsx` | 797 | 724 | `compareModel.ts` (100) |
| `panorama/charts.ts` | 730 | 363 | `territoryCharts.ts` (376) |
| `styles.css` | 2 228 | 1 597 | *(page « Repères » retirée)* |

- **Deux fichiers restent au-dessus de 700**, à 1 % et 3 % du seuil :
  `correlations.py` (706) et `CompareSection.tsx` (724). Pour le second, ce qui
  reste sont des fermetures sur l'état du composant — construction du tableau,
  export CSV, fabrique d'option — et les extraire demanderait des helpers à six
  paramètres. Le dépôt préfère une duplication lisible à une abstraction
  prématurée ; le fichier est désormais organisé, ce qui était le but.
- **`styles.css` n'a pas été réécrit en une passe**, comme demandé. Une seule
  page a été migrée : celle de « Repères », que le point 2.1 venait de rendre
  morte — 629 lignes et 166 couleurs en dur, parties avec l'écran. Les
  suivantes le seront de la même façon.
- **Vérifié à l'écran, pas seulement au compilateur.** Un découpage de
  graphiques peut casser un rendu en silence : le classement, la carte de
  chaleur, la carte de France et la lecture Âge ont été comparés avant/après
  sur la même adresse. Une alerte au passage — la carte de chaleur a semblé
  bloquer après le découpage ; en remisant les modifications et en rechargeant,
  elle bloquait aussi *sans* elles. Incident d'onglet, pas régression.

## Bloc 2 · après-coup — un liseré, un import perdu, un chiffre à regarder

Trois choses trouvées **après** les commits du bloc, dont deux par l'exécution
et non par les tests.

- **Corrigé — le liseré sur le flanc.** Le « Point de vigilance » du Tableau
  portait un `border-left: 3px` recopié de la feuille de « Repères » que je
  venais de supprimer. `explore.css` porte pourtant la convention écrite :
  « une pastille en tête de ligne, **jamais un liseré coloré sur le flanc** …
  deux grammaires pour un même rôle se verraient ». Le bloc prend la pastille.
- **Corrigé — un import perdu au découpage.** `DELAYS_PATH` et `TRANSCO_PATH`
  n'ont pas suivi la couche d'accès dans `repository.py`. Conséquence :
  `metadata()` levait une `NameError` **dans le préchauffage, qui avale toute
  exception**. L'application démarrait, répondait, passait les 61 tests, et
  imprimait discrètement `préchauffage interrompu` dans une console que
  personne ne lit. Trouvé en relisant le journal du serveur, pas autrement.
  - **Le trou est fermé** : `tests/test_startup.py` appelle directement les
    trois gestes du préchauffage — métadonnées, première vue, classement des
    prestations. 64 tests verts.
- **Signalé, non corrigé — le taux de prise en charge sur les prestations en
  espèces.** Le Tableau rend visible ce qui l'était moins ailleurs : sur
  « Indemnités Journalières », le taux affiche **16 714 %**. Ce n'est pas un
  défaut du Tableau — la même formule donne le même nombre sur Panorama, et le
  cube le confirme (rem = 13,4 Md €, dep = 80 M € en 2015 : une prestation en
  espèces n'a pas de dépense présentée). Trois grands postes sont concernés :
  Indemnités Journalières, Autres, Transports — ces deux derniers parce que
  leurs composantes sont négatives.
  - **Ce que ça vaut** : arithmétiquement juste, sémantiquement vide. Décider
    quand `coverage` a un sens par grand poste est un choix méthodologique, pas
    un refactor : à trancher avec l'utilisateur, pas dans un commit de dette.

## Bloc 3.1 — Motion sur le chrome

Seule dépendance ajoutée au produit, autorisation explicite. Elle ne touche que
le chrome ; **aucun `m.*` n'enveloppe un conteneur de graphique** — ECharts a
son propre moteur de transition, et deux systèmes sur le même élément se
contrarient.

- **Surfaces animées** : tiroir des séries, tiroir de méthode et son voile,
  popover « Autres vues », popover de réglage d'une série. Fondu-glissé de 6 px
  pour les panneaux, glissé de 24 px pour les tiroirs.
- **Le motif `LazyMotion` + `m`, vraiment appliqué.** Premier essai :
  `domAnimation` importé statiquement, `index` passe de 7,5 à **32 Ko gzip** —
  le motif ne servait à rien. `motionFeatures.ts` crée le point de découpe et
  le moteur part dans un morceau différé.

| | avant | après |
|---|---:|---:|
| `index` (chemin critique) | 7 478 o gzip | **18 010 o gzip** |
| `motionFeatures` (différé) | — | 14 069 o gzip |
| total JS brut | 1 198 121 o | 1 281 256 o |

  Coût réel sur le chemin critique : **+10,5 Ko gzip**. Le moteur (14 Ko) ne
  charge qu'après le premier rendu.

- **`prefers-reduced-motion` : deux gardes, dont une vérifiable en la lisant.**
  `reducedMotion="user"` est celle de Motion ; une **durée nulle** est la nôtre.
  Une durée de zéro n'est pas une subtilité de bibliothèque, c'est de
  l'arithmétique. La transition est posée **uniquement** dans le fournisseur :
  aucun composant ne fournit la sienne, faute de quoi il court-circuiterait la
  garde en silence. Les `transition={SPRING_WIDE}` locaux ont été retirés pour
  cette raison.
- **Écrit avec `x`, `y`, `scale`** plutôt qu'avec des chaînes `transform:` —
  ce sont les valeurs que Motion sait composer et que sa neutralisation
  inspecte.
- **Ce que je n'ai pas pu vérifier, et pourquoi.** L'onglet d'automatisation
  reste `visibilityState: "hidden"` **même pendant une capture** : l'horloge
  d'animation y est gelée (mesuré — 0 ms d'avancement pour 660 ms réelles).
  Toute observation de position y est donc mensongère, et mes premières mesures
  du mouvement réduit l'étaient. Ce qui est vérifié : les animations sont bien
  appliquées aux bonnes surfaces, et les valeurs convergent quand l'horloge
  tourne (opacité 0,90 → 1, translation 2,4 px → 0). Ce qui ne l'est pas par
  machine : la coupure sous `prefers-reduced-motion`, d'où la seconde garde,
  écrite pour être vraie par construction plutôt que par confiance.

## v6 · Bloc 3 point 3.2 — La couverture réelle des sources

- **`tools/inventaire_sources.py` + `docs/SOURCES.md`.** Le script relit les
  Parquet par la couche DuckDB du produit ; chaque chiffre du document sort
  d'une commande. Il mesure aussi deux choses qu'aucun décompte de lignes ne
  donne : le poids de chaque année DAMIR — critère par lequel le serveur décide
  des années offertes — et la complétude de la dernière année de soins, estimée
  par le profil de liquidation.
- **Aucune série n'a de trou** sur les six vues. En revanche les bornes ne se
  recouvrent pas : la CSP s'arrête en 2023, qui est donc la dernière année où
  les cinq bases coexistent. L'interface ne le dit nulle part.
- **La trouvaille du point : 2025 est offerte au choix et complète à 91,4 %.**
  Elle passe le seuil de 1 % (97,3 % de 2024) ; seule la période *par défaut*
  s'arrête à 2024. À l'écran, 2025 est en **baisse** de 2,7 % ; à maturité elle
  est en **hausse** d'environ 6 %. La courbe n'atténue pas, elle inverse le
  signe. C'est la justification directe du point 3.4.
- **Diagnostic annexe : 2014 est écarté par un plancher en dur** (`soi_ann >=
  2015`), pas par le seuil de 1 % — à 5,4 % il l'aurait passé. Les deux règles
  ne sont pas redondantes, et c'est la date écrite en dur qui travaille.
- **Deux bases sont révisées rétrospectivement** (population, mortalité) :
  remplacer leur fichier change des dénominateurs d'années anciennes, donc des
  taux déjà exportés. Consigné, car ce n'est pas un ajout mais une
  reconstruction.
- **Écarté** : ce que publie le producteur ne peut pas être relevé depuis le
  poste — aucun appel réseau. Le document sépare donc explicitement les bornes
  mesurées de la colonne « à vérifier chez le producteur », plutôt que de
  présenter une mémoire comme un constat.

## v6 · Bloc 3 point 3.3 — Les trois pièges, audités ; l'ingestion, bloquée

- **Ingestion impossible, et ce n'est pas un renoncement de méthode.**
  `data/source/` ne contient que le classeur Insee de population, déjà ingéré
  (1975–2026). Il n'y a aucune donnée DAMIR supplémentaire à ajouter. Ce qui
  est livré est donc l'audit que le point demande de faire **avant** toute
  ingestion : `tools/audit_pieges.py` et `docs/INGESTION.md`.
- **Piège 1, réforme régionale de 2016 : inexistant dans ce fichier.** Le cube
  emploie les mêmes 14 codes de 2014 à 2025, ceux d'après la réforme. Un jeu de
  codes identique ne prouvant rien, le contrôle porte sur la continuité des
  parts : plus grand écart au passage 2015 → 2016, **0,370 pt**, et il est sur
  « Non renseignée », pas sur une région. Un reclassement raté déplacerait des
  points entiers.
- **Trouvé à la place : la région « Non renseignée » pèse 17,7 % en 2024**, avec
  une dérive de 14,5 % en 2015. Ce n'est pas une corruption — 73 % en sont des
  Indemnités Journalières, dont 90,5 % n'ont pas de région, une prestation en
  espèces n'ayant pas de lieu de soins. Mais le **classement l'affiche** (en
  tête, devant l'Île-de-France, vérifié) là où **la carte ne le peut pas** :
  une carte DAMIR représente 82 % du total sans le dire.
- **Piège 2, nomenclature `prs_nat` : couverture intégrale.** Zéro code
  orphelin sur douze ans, le repli `COALESCE(…, 'Autres')` ne se déclenche
  jamais (0,0000 % chaque année). Mais il est **dormant, pas mort** : la
  nomenclature gagne **36 à 90 codes par an**. Une année ingérée sans extension
  préalable de la transco en enverrait autant vers « Autres », sans erreur.
- **Piège 3, révisions CIM : sans objet sur la période, mais le contrôle usuel
  est le mauvais.** 86 causes strictement identiques sur dix millésimes. Or les
  identifiants ne sont pas des codes CIM mais des **rangs** (`cause_001`…) : si
  un millésime insère une ligne, le rang 42 change de maladie, le jeu de codes
  reste d'apparence identique, et rien ne le détecte. Consigne : apparier sur
  les **libellés**.
- **Quatrième piège, non prévu, trouvé en vérifiant les autres.** Les
  Pathologies portent leurs marges **dans** leurs dimensions (`tous sexes` à
  côté de `hommes`/`femmes` — ratio mesuré 1,000 —, `tsage`, `dept 999`,
  `region 99`). Une somme naïve y compte double. Vérifié que le produit ne s'y
  trompe pas : il sélectionne la marge et emploie `MAX(ntop)`, jamais `SUM`.
  Un millésime livré sans ses marges rendrait des totaux vides sans lever
  d'erreur — d'où un contrôle dédié dans le script.
- **Écarté** : une table de passage 22 → 13 régions (mesurée inutile, elle
  serait du code non exercé) · un correctif au poids du 99 (ce serait inventer
  un territoire) · une table CIM-9 → CIM-10 (sans objet à partir de 2015) ·
  l'avertissement de carte sur le 99, réel mais relevant de l'interface et non
  d'un point d'ingestion — consigné en reste à faire.

## v6 · Bloc 3 point 3.4 — Le taux de liquidation, à l'écran

- **Le chiffre qui manquait.** `reliability_metadata` calculait la courbe de
  liquidation et ses seuils, mais jamais la part déjà liquidée d'un exercice.
  `_completeness` la dérive mois par mois — au sein d'un même exercice, janvier
  a été observé onze mois de plus que décembre — en **réutilisant la courbe
  déjà là** comme profil de redressement. Deux mesures de la même cadence
  auraient divergé.
- **Ce que ça donne : 2025 est liquidé à 91,3 %**, 2024 à 99,6 %. La puce de la
  page DAMIR affiche désormais « 2025 · liquidé à 91 % » au lieu de
  « en consolidation » : le premier libellé mesure, le second se contente de
  prévenir. Et la formulation est plus courte que celle qu'elle remplace.
- **La réserve est chiffrée, et sur les quatre lectures**, pas seulement
  l'Évolution : Territoire, Âge et Sexe agrègent sur la période et héritent donc
  de la même sous-estimation. Elle est écrite une seule fois
  (`consolidationCaveat`) — deux lectures qui l'énonceraient différemment
  laisseraient croire à deux faits.
- **Le dernier point est atténué**, teinte de la série conservée : atténuer
  n'est pas recolorer, un point qui changerait de couleur se lirait comme un
  autre sujet. Encodage secondaire — la zone ombrée et la réserve portent le
  sens.
- **Défaut trouvé au passage : la zone « en consolidation » ne s'affichait
  jamais.** Bornée sur les libellés d'année, elle allait de 2025 à 2025 : une
  largeur nulle. Elle est désormais bornée sur les rangs de l'axe, décalés d'un
  demi-pas. Vérifié à l'écran.
- **Défaut plus grave, trouvé avant de le publier : le cache disque des
  métadonnées est indexé sur l'empreinte des seuls fichiers de données.** Un
  champ ajouté à la charge utile n'invalide rien. Constaté sur ce poste :
  l'entrée en cache ne contenait pas `completeness` et aurait été servie telle
  quelle — serveur à jour, front à jour, et un fichier JSON décidant que la
  fonctionnalité n'existe pas. Corrigé par un `METADATA_SCHEMA` qui entre dans
  la clé, et **verrouillé par deux tests** : l'un vérifie que le champ traverse
  le cache, l'autre que la version est bien dans la clé.
- **Sept tests** (`test_completeness.py`), dont celui qui mord : une année
  consolidée doit ressortir à 100 %. Le redressement est calibré sur les années
  mûres, s'il les gonfle il gonfle aussi la dernière. **71 tests verts.**
- **Écarté** : le libellé texte *dans* la zone ombrée. Ni un `formatter` ni un
  `name` sur la borne n'ont réussi à le faire rendre (vérifié à l'écran).
  Plutôt qu'un `label: { show: true }` qui n'affiche rien, la zone reste muette
  et le constat est écrit dans le code. Le signal textuel existe ailleurs — la
  réserve nomme l'exercice et chiffre son taux — et c'est lui qui voyage dans
  le PNG.

## v6 · Bloc 3 point 3.5 — D'où vient l'écart : volume et coût moyen

- **Une cinquième lecture au Panorama**, la seule qui ne décrive pas un état
  mais une **cause**. Un montant qui progresse de 4 % peut recouvrir deux
  histoires opposées — davantage d'actes au même prix, ou autant d'actes plus
  chers — et la décision n'est pas la même.
- **L'identité employée est la forme symétrique**, `Δq·(c₀+c₁)/2` et
  `Δc·(q₀+q₁)/2`, et non la forme naïve. La naïve laisse un terme croisé
  `Δq·Δc` qui n'appartient à personne ; la symétrique somme exactement à
  `q₁c₁ − q₀c₀`. Ce n'est pas une élégance : une cascade dont les marches ne
  rejoignent pas l'arrivée est une cascade fausse.
- **Ce que ça donne, 2015 → 2024** : 107,01 Md € · effet volume **+22,12 Md €**
  · effet coût moyen **+18,15 Md €** · 147,09 Md €. Par poste : Pharmacie
  +9,42 Md €, Radios +7,58, Indemnités Journalières +7,51.
- **Aucune requête supplémentaire.** `grand_post` rejoint les facettes de la
  requête panorama existante ; le serveur balaie déjà toutes les facettes en une
  passe (`_facet_rows`), précisément pour ne pas relire le cube plusieurs fois.
- **Une donnée absente reste absente.** Trois postes ne sont pas décomposables —
  Autres et Transports (montant négatif : un coût moyen négatif n'est pas un
  coût), Codes réservés (aucune quantité). Ils sont **nommés en réserve** et
  leur écart porté par une marche distincte, jamais réparti sur les autres ni
  mis à zéro.
- **La lecture n'est pas offerte sur une mesure qui n'est pas un montant.** Un
  taux n'est pas un `q × c` : la lecture affiche pourquoi, elle n'est pas
  proposée grisée.
- **Défaut trouvé à l'écran : `LegendComponent` n'est pas enregistré** dans
  `EChart.tsx` — tout le produit emploie des légendes HTML, que le panorama ne
  dessine pas. Ma première version « Par poste » posait deux barres par poste et
  une clé `legend` qui était une configuration morte ; les étiquettes directes
  de repli se chevauchaient à quatorze pixels d'écart. La forme est devenue
  **une barre nette par poste**, où la couleur porte un signe et non une
  identité : plus de légende nécessaire. Le partage volume/coût est au survol et
  dans le tableau, là où on le cherche une fois le poste repéré.
- **Écarté** : l'effet de structure, hors périmètre par la mission — un report
  vers des prestations plus chères au sein d'un poste s'y lit comme un effet
  coût. C'est la limite principale, énoncée en première réserve.

## v6 · Bloc 3 point 3.6 — Prolongation de tendance

- **Une forme de plus sur l'Évolution**, offerte au seul sujet unique :
  prolonger huit trajectoires produirait huit bandes superposées dont on ne
  lirait plus laquelle appartient à qui.
- **Ajustement log-linéaire**, donc à **taux constant** et non à montant
  constant ajouté — sur des dépenses de santé, la seconde hypothèse serait la
  plus fausse des deux. Le taux annuel implicite est **affiché** : c'est
  l'hypothèse elle-même.
- **Les trois conditions, vérifiées à l'écran.** ① 2025 est écarté de
  l'ajustement parce que non consolidé — **exclu plutôt que redressé** : le
  redressement du point 3.4 est déjà une estimation, en nourrir une seconde
  empilerait deux incertitudes sans que rien ne le dise. ② 2020-2021 exclus par
  défaut, **case décochable** : mesuré, 8 exercices et +3,8 % en excluant, 10
  exercices et +3,9 % en incluant. ③ Les six hypothèses sont énoncées sous le
  graphique, donc dans le PNG.
- **Le mot est tenu.** « Prolongation de tendance » partout ; « prévision »
  n'apparaît qu'en dénégation explicite dans la première réserve, et dans deux
  commentaires qui posent la règle. Aucun libellé ne l'emploie.
- **La bande vient des résidus**, par l'intervalle de prédiction à 95 % :
  `s·√(1 + 1/n + (t−t̄)²/Σ(tᵢ−t̄)²)`. Le troisième terme la fait s'évaser avec la
  distance — une bande d'épaisseur constante suggérerait que la seconde année
  prolongée vaut la première.
- **Trois encodages distincts, dont deux non colorés** : observé en trait plein
  avec points, prolongation en **tireté** — la forme dit « construit » même à
  l'impression et pour qui ne distingue pas les teintes —, bande en aire pâle
  sans contour.
- **Défaut trouvé à l'écran : la tendance était détachée de la courbe.** 2025
  étant écarté de l'ajustement, l'année laissait un trou entre le dernier point
  ajusté et le premier point prolongé. La tendance **traverse** désormais les
  années écartées : un trait interrompu ferait croire à une donnée manquante là
  où il n'y a qu'une année retirée du calcul. Effet secondaire heureux — on voit
  le point 2025 observé passer **sous** la tendance, ce qui est exactement le
  défaut de liquidation du point 3.4, rendu visible.
- **Français corrigé après lecture** : `toFixed` rendait « +3.8 % » avec un
  point décimal, et la phrase disait « appliqué à montant remboursé » sans
  article.
- **Écarté** : le choix de l'horizon. Deux ans, non négociable dans le code — au
  delà, la bande devient plus large que le signal et la forme cesse d'informer.

## v6 · Correctif — Croisements répondait 500

- **Symptôme** : « Le catalogue des indicateurs n'a pas pu être chargé ».
  `/api/correlations/meta` renvoyait 500, et la régression avec.
- **Cause** : au point 2.2 — une simplification de l'**écran** Croisements —
  quatre constantes du backend ont été supprimées alors que leurs **sept usages
  subsistaient** : `RESPONSE_METRICS`, `MAX_PREDICTORS`, `FACTORS`,
  `FAMILY_LABELS`. Le point 2.4 a ensuite réparti ces usages entre
  `correlations.py` et `regression.py`, rendant le manque encore moins visible.
  Un `import math` manquait aussi.
- **Pourquoi la suite restait verte** : aucun test ne touchait ces deux chemins.
  Un `NameError` de ce genre ne casse pas l'import du module et n'apparaît qu'à
  l'ouverture de l'écran. C'est la **deuxième fois** — `DELAYS_PATH` au point
  2.4 avait la même forme.
- **Correction** : les constantes partagées reviennent dans `correlations.py`,
  qui porte le vocabulaire commun et dont `regression.py` dépend déjà — jamais
  l'inverse. `FAMILY_LABELS`, que seule la régression emploie, reste chez elle.
- **Garde-fou, sur la classe et pas sur le cas.**
  `test_croisements.py::test_no_undefined_globals` relit chaque module du
  backend et vérifie qu'aucun nom n'y est employé sans y être défini ni importé.
  Vérifié en remisant le correctif : les six tests tombent, et repassent une
  fois le code restauré. Le balayage est propre sur l'ensemble du backend.
- **77 tests verts** (71 avant).

## v6 · Allègement des écrans de base — KPI, texte, couleur

Demande de l'utilisateur, portant sur Population, Mortalité et Pathologies —
étendue à la CSP, quatrième écran du même gabarit : en laisser un dépareillé
aurait coûté plus qu'il n'aurait préservé.

- **Les graphiques repassent au rouge.** `--plot-solo` était un graphite, sur
  l'argument qu'une courbe seule n'encode rien par sa couleur et que le rouge,
  en santé, signifie alerte. L'argument tient, **l'utilisateur a tranché
  autrement** : un outil dont tous les graphiques sont gris n'a plus de
  dominante. Le jeton pointe désormais `--accent-chart`, déjà défini comme « la
  teinte d'une série seule au graphique » et déjà sensible à la bascule de
  palette — donc rouge par défaut, bleu si l'utilisateur choisit le bleu. Les
  deux surcharges sombres en dur ont été retirées : elles masquaient le renvoi.
- **Les repères chiffrés sortent de la carte du graphique.** Ils partageaient
  une rangée avec le choix de forme et le sélecteur de palette — un résultat
  qu'on lit, à côté de deux réglages qu'on manipule. Ils ont désormais leur
  bande à eux, au-dessus. `KpiStrip`, qui existait déjà pour ce rôle et n'était
  plus importé que pour son type, est ranimé plutôt que remplacé : aucun
  composant nouveau.
- **Une bande, pas des cartes.** Quatre panneaux encadrés au-dessus d'un
  cinquième ne faisaient plus de hiérarchie. Un seul fond, un filet vertical
  entre les repères, le nombre en grand : c'est lui qu'on vient chercher.
  Styles dans `kpi.css`, fichier dédié adossé aux jetons — rien n'entre dans
  `styles.css`.
- **La question au-dessus du graphique disparaît** (« Comment cela évolue-t-il
  dans le temps ? »). Le titre, deux lignes plus haut, dit déjà ce qu'on
  regarde. Retirée de `ChartShell`, de ses sept points d'appel et des quatre
  modèles de lecture ; `question` devient facultatif dans le type partagé, où
  seul le Comparer de DAMIR le renseigne encore.
- **L'amorce de la carte disparaît aussi.** « DIABÈTE » s'affichait une
  troisième fois, après l'amorce de section et le titre h2. `ChartShell`
  énonçait déjà la règle — l'amorce est à laisser vide dès qu'elle répète ;
  elle répétait.
- **Défaut trouvé à l'écran : la CSP écrivait son ratio deux fois**, « 0,76
  femme pour 1 homme » en gros puis en petit. Sa valeur **est** son détail ; le
  drapeau `sentence` supprime le second.
- **`.pathology-kpis` retiré de `styles.css`** : huit règles mortes et trois
  sélecteurs dans des groupes partagés.
- **`docs/captures/`** : les douze écrans, avec un LISEZMOI qui donne les URL
  pour les refaire — une capture non reproductible ne vaut que le jour où on la
  prend.

## v7 · Mission « Alléger » point 1 — Diagnostic des mesures unitaires

- **Aucun code modifié**, c'était la consigne. Rapport dans
  `docs/DIAGNOSTIC_MESURES_UNITAIRES.md`.
- **La donnée est intacte** : `qte` totalise 133 320 833 455 dans le cube source
  comme dans le compact, zéro NULL des deux côtés, écart 0,000000 %. Le cube
  n'est pas à reconstruire.
- **La règle du Panorama est juste** — une prestation unique, parce qu'on
  n'additionne pas des boîtes et des journées — mais sa restitution ne l'est
  pas : trois options grisées portant « · indisponible » sans la raison que le
  serveur envoie pourtant, et un repli automatique vers « Montant remboursé »
  qui réécrit l'adresse sans un mot.
- **Défaut miroir non repéré par la mission** : `requires_homogeneous_unit`
  n'est posé sur aucune des douze mesures, donc la branche qui s'appuie dessus
  est morte. Comparer, le Tableau et Extraire n'appliquent aucune restriction et
  offrent un volume « tous postes confondus » — un nombre qui ne veut rien dire.
  `LISEZMOI.md` l. 1323 documente un garde-fou d'Extraire qui n'existe pas.

## v7 · Mission « Motion » point 0 — Audit : la fondation existe déjà

- **Le défaut que la mission juge le plus probable et le plus coûteux — un
  import `motion.*` qui réintègre tout le moteur — n'existe pas.** Zéro
  occurrence dans le dépôt, et `LazyMotion` est monté en mode `strict`, qui rend
  la faute impossible par construction plutôt que par vigilance.
- **Six fichiers importent `motion/react`** : cinq n'en tirent
  qu'`AnimatePresence`, qui doit rester au premier plan et non dans le morceau
  différé ; `components/motion.tsx` tient le reste.
- **La fondation du point 1 est déjà posée** (bloc 3, point 3.1) : `LazyMotion`
  + `domAnimation` via un fichier de découpe, monté une seule fois dans
  `App.tsx:213` ; `MotionConfig reducedMotion="user"` doublé d'une durée nulle
  vérifiable à la lecture ; vocabulaire commun (`SPRING`, `POPOVER`, `CHIP`,
  `REVEAL`, `DRAWER`) dans un fichier unique.
- **Poids** : `motionFeatures` 37,37 Ko bruts, **14,06 Ko gzippés** — exactement
  le repère de la mission. Le moteur ne charge qu'après le premier rendu.
- **Ce qui reste du point 2** : les puces du bandeau (entrée/sortie et `layout`),
  la bascule Panorama ↔ Comparer, les blocs repliés. Le tiroir et les deux
  popovers sont animés.

## v7 · Mission « Alléger » point 2 — Les repères, discrets

- **Ni cadre ni surface.** La bande avait encore un fond et une bordure : deux
  cadres empilés avec celui du graphique ne font pas de hiérarchie, ils font
  deux boîtes. Les repères vivent maintenant sur le fond de la page, tenus par
  leur seul alignement.
- **Trois niveaux enfin distincts.** Libellé `--text-2xs` en capitales grises,
  valeur `--text-xl` en graisse **600** — elle était en 700 et écrasait le titre
  du graphique posé juste dessous —, précision `--text-2xs` sans capitales ni
  graisse.
- **Le plafond de quatre repères est déjà tenu** : Pathologies 4, CSP 4,
  Mortalité 4, Population 3. Rien à replier, et aucun découpage ajouté — il
  aurait supprimé une capacité pour un cas qui n'existe pas.
- **Écart assumé avec la mission, sur consigne postérieure de l'utilisateur.**
  Le point 2 demande de remettre les repères dans la carte, sur la rangée des
  choix de forme (`.damir-strip`). L'utilisateur avait demandé l'inverse la
  veille — une zone dédiée au-dessus de la carte. La zone dédiée est conservée ;
  tout le reste du point (poids typographique, cadres, plafond) est appliqué.

## v7 · Mission « Alléger » point 3 — « Autres vues » n'appartient qu'à Comparer

- **Le repli était décidé par le composant**, sur une liste écrite en dur
  (`PRIMARY_VIEWS`). Un Panorama qui n'offre que trois formes héritait donc d'un
  bouton qui ne repliait rien, tout en ajoutant un contrôle.
- **Il devient une propriété de l'appelant** : `ViewSwitch` reçoit `folded`, et
  sans elle ne replie rien — le bouton n'existe alors pas du tout, plutôt que
  d'exister vide.
- **Seul le Comparer de DAMIR replie**, parce que lui seul offre dix formes.
  Vérifié à l'écran : Panorama Pathologies n'affiche plus que « Courbe / Barres »,
  Comparer conserve « Autres vues 4 ».
- `PRIMARY_VIEWS` reste exporté mais n'a plus qu'un appelant, ce que son
  commentaire dit désormais.

## v7 · Mission « Alléger » point 5 — Les explications passent derrière une icône

- **`InfoHint`** : vrai `<button>` focusable, panneau lié par `aria-describedby`,
  `Échap` qui ferme **et rend le focus immédiatement** — aucune animation ne le
  retarde. Le survol ouvre, le clic **épingle**. Styles dans `infoHint.css`,
  adossés aux jetons.
- **Défaut corrigé à l'écran** : le clic basculait au lieu d'épingler. À la
  souris, `onMouseEnter` avait déjà ouvert le panneau ; le clic le refermait
  donc aussitôt, et il était impossible de le fixer.
- **Tableau** : les deux paragraphes permanents — le mode d'agrégation, et
  pourquoi Variation et CAGR manquent quand l'année est en axe — passent dans
  une icône contre l'étiquette « Agrégation ». L'en-tête tient en deux lignes.
- **Extraire** : cinq encarts permanents retirés, dont quatre disaient la même
  chose d'une source à l'autre. Une seule icône, sur le bouton qui produit le
  fichier.
- **Arbitrage : ce qui reste visible.** Les quatre `.damir-note` de DAMIR, CSP
  et Mortalité sont des **avertissements de comparabilité** — « ces séries ne
  décrivent pas la même population », « 12 prestations sélectionnées, 8
  comparées ». Ils ne bougent pas. La mesure indisponible du Tableau non plus :
  c'est un avertissement, pas une explication.
- **La règle est écrite dans `CLAUDE.md`**, avec ses deux exceptions, à côté de
  celle qui impose l'import de Motion via `m`.

## v7 · Mission « Alléger » points 6.1 et 6.4 — La teinte du Tableau, et la ligne négative

- **L'échelle se lit sur les rangs, plus sur l'étendue brute.** Un poste à
  22 Md € poussait quinze postes plus petits dans la même marche : la couleur
  ne distinguait plus rien. Chaque marche reçoit maintenant la même part de
  cellules (`tintStep`, recherche dichotomique du premier rang égal — deux
  cellules de même valeur reçoivent la même teinte).
- **Un lavis, plus un aplat.** Cinq marches en `color-mix` sur la rampe
  séquentielle, de 6 % à 46 %. L'encre reste `--ink` partout : **l'inversion de
  couleur de texte disparaît**, et avec elle les cellules fortes pénibles à
  lire. Huit marches ont été ramenées à cinq — au-delà, deux voisines ne se
  distinguent plus.
- **La teinte suit la palette** et vient du thème ; la cellule vide garde
  `--map-void`, jamais un bas de rampe. Vérifié à l'écran sur « Codes réservés ».
- **6.4 tranché : la ligne AUTRES est légitime.** En 2015, ses −639,81 M€ se
  décomposent en **−677,20 M€ de régularisations** (`rem_neg`) pour
  **+37,39 M€ de remboursements** — 46 codes, tous dans le poste « Divers ».
  Ce n'est pas un défaut d'agrégation. Un `InfoHint` le dit, **sur les seules
  lignes à total négatif**.
- **Aucun réglage de teinte ajouté** : le tableau lavé se lit mieux que nu, et
  un interrupteur aurait été un élément visible de plus.

## v7 · Mission « Alléger » point 4 — Le popover de série, dévoilé par degrés

- **Trois filtres visibles, le reste replié.** Sexe, Tranche d'âge, Territoire
  restent ; la hiérarchie de prestations et les trois champs avancés passent
  derrière « Plus de filtres », fermé par défaut. Le **compteur de filtres
  actifs** est écrit sur le bouton : un réglage posé puis refermé ne s'oublie
  pas.
- **Le pli est générique.** Chaque champ est rendu par sa clé (`fieldNode`), la
  section le pose s'il est visible, le pli s'il est replié — jamais deux fois.
  L'appelant nomme les clés ; Extraire, qui les veut toutes à plat, ne nomme
  rien et ne voit aucun pli.
- **La hauteur du pli est animée par Motion** (`height: auto`), la seule chose
  que le CSS ne sait pas faire et le seul endroit du produit où ça vaut la peine.
- **Défaut corrigé : le popover portait deux moteurs d'animation.** Une keyframe
  CSS `chip-popover-in` **et** la variante Motion `POPOVER` sur le même élément.
  La keyframe rejouait le fondu à chaque re-rendu et se battait avec la
  transformation de Motion. Elle est retirée ; Motion garde l'entrée **et la
  sortie**, que le CSS ne pouvait pas animer.
- **`transform-origin: top left`** : le panneau naît de sa puce au lieu
  d'apparaître par-dessus. `scroll-behavior: smooth` sur le défilement unique.
- **Composant unique déjà en place** : `CompareRail` sert DAMIR directement et
  les trois autres bases via `SeriesRail`. Rien à unifier — vérifié, pas
  supposé.

## v7 · Mission « Motion » point 2 — Ce qui devait être animé, et ce qui ne le sera pas

- **Les puces du bandeau, avec `layout`.** Ajouter et retirer une série sont les
  deux gestes de cet écran : leurs voisines glissent maintenant vers leur
  nouvelle place au lieu de s'y téléporter. C'est le cas où Motion apporte ce
  que le CSS ne sait pas faire. La mesure de largeur se fait sur la rangée
  fantôme, que rien n'anime — les deux ne se gênent pas.
- **La bascule Panorama ↔ Comparer : animée, puis retirée.** Le fondu partait
  d'`opacity: 0`, si bien que la section n'apparaissait qu'une fois l'animation
  jouée. Constaté à l'écran : sur un onglet dont l'horloge d'animation est
  ralentie, la page est restée **blanche plus de huit secondes**, contenu monté
  mais invisible. Un popover qui rate son fondu reste un popover ; une section
  qui rate le sien devient une page vide. Retiré, et la raison est écrite dans
  le code.
- **Les blocs repliés restent des `<details>` natifs.** Les animer en hauteur
  demanderait de les remplacer par un pli scripté, ce qui coûterait l'expansion
  automatique à la recherche dans la page — une capacité réelle contre 200 ms
  de cosmétique. `InfoHint`, lui, est animé, et le pli « Plus de filtres » du
  popover aussi.
- **Bundle inchangé** : `motionFeatures` 37,37 Ko / **14,06 Ko gzip**, identique
  au repère. `index` passe de 53,86 à 54,01 Ko — soixante octets gzip de code
  nouveau, pas un import mixte.

## v7 · Recette des deux missions — largeurs, thèmes, contraste

- **Six largeurs, aucun débordement.** 1400 / 1272 / 1024 / 860 / 720 / 620 px
  sur CSP, Pathologies, Population et le Tableau : `scrollWidth` toujours
  inférieur à la largeur, zéro élément dont le texte dépasse sa boîte. Mesuré au
  banc d'essai en iframe — la fenêtre est maximisée et ne se redimensionne pas,
  mais les media queries d'une iframe s'évaluent sur *sa* largeur.
- **Contraste du lavis du Tableau, composé sur le fond réel** (le lavis est
  translucide, le lire dans la feuille de style ne dirait rien) :

  | Marche | Thème clair | Thème sombre |
  |---|---:|---:|
  | 1 (la plus pâle) | 16,24 : 1 | 17,20 : 1 |
  | 5 (la plus forte) | **10,51 : 1** | **10,32 : 1** |

  Le pire cas dépasse AAA. C'est ce qu'achète l'encre constante : l'ancienne
  rampe pleine exigeait d'inverser la couleur du texte précisément parce
  qu'elle passait sous le seuil.
- **Reste à faire : le point 6.3**, le Tableau ouvert aux cinq sources. Il
  demande de porter dans le Tableau la machinerie par source qu'`Extraire`
  possède déjà — cinq barres de portée distinctes, quatre chemins de requête, et
  une table de licences d'agrégation (une prévalence ne se somme pas, une part
  n'est pas additive entre régions, la Mortalité n'a pas de dimension
  territoriale). Non entamé plutôt que bâclé : sur un produit dont la première
  règle est qu'une forme qui mentirait n'est pas offerte, un croisé à moitié
  gardé produirait des nombres faux.

## v8 · Mission « Finition » point 1 — Une seule structure d'écran

- **Les quatre en-têtes hors panneau ont disparu.** Le sujet est monté dans
  l'amorce du panneau, le périmètre est descendu en ligne grise sous le titre.
  Un seul titre par écran là où il y en avait deux pour la même chose.
- **Les repères sont revenus dans le panneau**, sur la seconde rangée, à gauche
  des formes — exactement le vide qu'elles laissaient. `KpiStrip` et `kpi.css`,
  devenus morts, sont supprimés ; le type `KpiItem` emménage dans `ChartShell`.
  **C'est un revirement assumé** : la bande séparée au-dessus du panneau avait
  été demandée à l'oral trois jours plus tôt ; cette mission tranche l'inverse,
  avec son argument, et la structure de DAMIR devient la seule.
- **Aucune capacité perdue.** Les pastilles des en-têtes supprimés — « Effectifs
  bruts · sans taux », « Millésime », « Pondéré Insee » — sont du périmètre :
  elles rejoignent la ligne grise. Le bouton « Extraire les données → » en
  double disparaît, les quatre bases passaient déjà `onExtract` au pied.
- **Deux répétitions corrigées en chemin**, vues à l'écran : « Diabète » en
  amorce **et** en tête de la ligne grise (la famille n'est reprise que si elle
  diffère du sujet) ; « millésime 2023 · millésime 2023 » sur CSP (`scopeLabel`
  le portait déjà).
- **Aucun espace mort sous le graphique** : mesuré, le canevas remplit son
  conteneur au pixel (430/430) et il reste 14 px avant le pied. Le vide que la
  mission voyait venait des deux en-têtes empilés, pas d'une hauteur réservée.
- **21 règles CSS mortes retirées** de `styles.css`, plus 7 sélecteurs dans des
  groupes partagés. Recette : six largeurs, deux thèmes, aucun débordement,
  aucun texte coupé, aucun chevauchement entre repères et commandes.

## v8 · Trois défauts d'écran, et le volume ouvert à tout poste

- **L'infobulle du Tableau était illisible.** Cause trouvée avant correction :
  le panneau était en `position: absolute` dans un conteneur portant
  `overflow: auto` (`pivot.css:76`) — rogné, emporté par le défilement, et
  posé sur des cellules teintées dans la paire sombre d'infobulle. Il passe en
  **portail** vers `document.body`, en position fixe mesurée sur l'icône,
  corrigée s'il sort de la fenêtre, fond `--surface` **opaque** et encre
  `--ink`. `Échap`, clic extérieur et focus inchangés.
- **Le chevauchement du popover** venait de la phrase « La période reste
  commune… », qui recouvrait le replieur. Elle est supprimée — le point 7 la
  listait comme superflue —, avec ses **quatre** occurrences.
- **La « pastille rouge parasite » n'existait pas** : c'était le graphique qui
  transparaissait à travers le popover pendant son fondu d'ouverture. Rien à
  corriger, et c'est dit plutôt que patché.
- **Le popover tient enfin sans défilement** : débordement mesuré à 0 px, contre
  52 px. « Grand poste » descend dans le pli — sur une série comparée par grand
  poste, le champ est désactivé et ne fait qu'écho au nom de la puce. Le
  compteur du pli affiche « 1 », de sorte qu'un filtre replié ne s'oublie pas.
- **Le sous-titre du Tableau est supprimé** : le titre et les deux menus d'axe
  disent déjà ce que fait l'écran.
- **Volume et montants moyens s'ouvrent à tout niveau de la hiérarchie**, à la
  demande de l'utilisateur : grand poste, poste, sous-poste ou prestation. La
  règle unique vit dans `analysis.unit_scope` ; seul « tous les grands postes »
  reste refusé, parce qu'on y additionnerait des boîtes, des journées et des
  kilomètres. **Le prix est dit, pas payé en silence** : au-dessus de la
  prestation, une réserve nommant le niveau accompagne la mesure jusqu'au bloc
  « Ce que ce graphique ne montre pas » et jusqu'au PNG — « un ordre de grandeur
  et une tendance, jamais un tarif ». **8 tests** (`test_unit_scope.py`), 85 au
  total.

## v8 · Le bandeau « Ce que je compare » repose sur une surface

- **Il flottait sur le fond ivoire, collé au panneau de filtres** : l'ensemble se
  lisait comme une zone unique, et les puces semblaient posées sur du gris. Il
  repose maintenant sur une tablette `--surface`, au rayon des panneaux, **sans
  bordure ni ombre** — elle le pose sans en faire un troisième panneau entre les
  deux qui l'encadrent.
- **Les puces passent en `--surface-sunken`** : blanches sur une tablette
  blanche, un filet seul ne leur donnait plus de corps.
- **Aligné et respiré** : retrait horizontal de 22 px, celui de `.damir-stage`,
  si bien que « Ce que je compare » tombe sur le titre du panneau suivant —
  mesuré à 274 contre 275 px. Douze pixels au-dessus, seize en dessous, les
  écarts standards entre panneaux.
- **Écart assumé avec la mission**, qui demandait au point 3 « sans surface ni
  bordure ». L'utilisateur a demandé l'inverse en voyant l'écran : une surface,
  esprit minimaliste. La surface est là, la bordure et l'ombre ne le sont pas.
- Vérifié aux deux thèmes — en sombre, page `#0e0d0c`, tablette `#171614`, puce
  `#121110`, trois niveaux distincts — et à 1400 / 1024 / 720 px sans
  débordement.

## v8 · État des lieux — Croisements et Tableau

- **Note écrite pour la prochaine session**, `docs/ETAT_CROISEMENTS_ET_TABLEAU.md`.
  Aucun code modifié.
- **Correction de périmètre** : la demande visait trois écrans, mais « Repères »
  n'existe plus — remplacé par le Tableau, ses six calculs devenus le menu
  d'agrégation, l'ancienne adresse redirigée.
- **Un défaut réel trouvé** : `pivot.py:219` émet l'avertissement « ticket
  modérateur » dès qu'aucun grand poste n'est choisi, **quelle que soit la
  mesure** — le serveur ne la connaît pas, elle est choisie côté client. Il
  s'affiche donc sur « Montant remboursé », qu'il ne concerne pas. Signalé, non
  corrigé.
- **Une fausse piste écartée avant de l'écrire** : les axes du nuage semblaient
  anonymes sur capture ; ils sont nommés dans le code et à l'écran, la capture
  les avait rognés.
- **Cinq questions posées à l'arbitrage**, dont celle qui touche à la justesse
  des nombres : aligner ou non le Tableau, Comparer et Extraire sur la règle
  d'unité du Panorama.

## v9 · Croisements point 1 — Dire ce qu'est un point

- **Une ligne permanente en tête** : « Chaque point compare une région, une
  tranche d'âge et un sexe. 191 points au total. » Les deux cases de l'étape 3
  se lisaient comme un choix entre croiser par région **ou** par âge et sexe ;
  la maille est toujours le triplet, et le dire à la source coûte une ligne.
  C'est un avertissement de comparabilité : il reste visible.
- **La cellule manquante est identifiée, pas devinée.** 191 sur 192 : c'est
  `11:0:2` — Île-de-France, moins de 20 ans, femmes. DAMIR la porte, la CSP non,
  parce que le recensement n'y compte **aucun** « Agriculteur exploitant »
  (cinq groupes sur six présents dans cette cellule).
- **Le serveur renvoie désormais `coverage`** — retenues, écartées, et **le nom
  de la variable qui les perd**. L'intersection les écartait en silence : une
  grille qui rétrécit sans le dire se lit comme une grille pleine. La ligne de
  bilan affiche « 191 cellules (1 écartée — non renseignée dans « Part dans la
  population active ») ».
- **Le sous-titre est supprimé** : il répétait les trois intitulés numérotés
  qu'il précédait de trois lignes.
- **Trois tests** verrouillent le calcul, dont celui qui vérifie que le décompte
  affiché et le `n` du modèle sont le même nombre — deux comptes divergents
  seraient pires que pas de compte. **88 tests verts.**

## v9 · Croisements — le contrôle expliqué, le nuage à trois dimensions

- **« À âge et sexe comparables » dit enfin ce qu'il fait**, derrière un « ? ».
  La question méritait une mesure : sur sept variables testées, le contrôle
  **change le signe une fois** (part des agriculteurs : +13,4 → −2,0) et
  **rétrécit l'effet à chaque fois** (Covid : 482 → 92). Sans lui, on attribue à
  la variable ce qui n'est que la structure d'âge des régions.
- **Le nuage se lit sur ses trois dimensions.** Un sélecteur *Région / Âge /
  Sexe* surmonte les pastilles ; l'ordre des modalités vient du **code** de la
  clé et non du libellé — « Moins de 20 ans » se rangerait en dernier dans
  l'ordre alphabétique. Surlignage plutôt que couleur par modalité : douze
  régions ou huit tranches d'âge dépassent le nombre de teintes qu'un œil sépare
  simultanément.
- **L'encart rose « Comment lire ces résultats » est supprimé.** La règle
  écologique reste permanente sur la ligne d'unité (« — jamais une personne ») ;
  l'exemple, plus long, passe derrière le « ? ». L'avertissement n'est pas caché,
  il est raccourci.
- `docs/ETAT_CROISEMENTS_ET_TABLEAU.md` corrigé : il affirmait le contraire sur
  trois points. **88 tests verts**, build vert.

## v9 · Extraire — la charpente des cinq bases

- **Même dynamique que les cinq bases** : `PageHero`, puis les cinq sources en
  onglets `damir-sections`, puis **le périmètre en rangée** dans
  `.extraction-context`. L'écran se lit de haut en bas — quelle source, quel
  périmètre, quelles colonnes, ce que ça donne — au lieu d'un titre porteur de
  boutons et d'une colonne de filtres à gauche.
- **Les exports rejoignent l'en-tête de l'aperçu** : ils agissent sur ce tableau,
  ils ne doivent pas le précéder. « Données & méthode → » apparaît, comme
  ailleurs.
- **Cinq blocs de constructeur fondus en un** (`builder`) : ils étaient
  identiques au libellé près ; leurs vraies différences — unité homogène,
  dimension requise — passent par un rappel `note`.
- **Défaut antérieur trouvé et réparé** : le commit 3604991 (« un seul module
  d'export », message « rien n'est perdu ») avait supprimé **trois routes
  d'aperçu** — DAMIR, Pathologies, CSP. Trois sources sur cinq répondaient
  **405 Method Not Allowed** depuis le 17 août. Les fonctions n'avaient jamais
  cessé d'être importées : seules les déclarations manquaient.
- **Second défaut** : recliquer l'onglet déjà actif vidait l'aperçu sans rien
  relancer. Un garde d'une ligne.
- **`test_extraction_routes.py`** : les cinq aperçus déclarés et fonctionnels, et
  surtout un contrôle structurel qui relit `api.ts` et vérifie que **tout chemin
  appelé par le client est déclaré par le serveur**. Vérifié en remettant
  `main.py` dans son état cassé : le test nomme la route absente.
- Nouveau `extraction.css` adossé aux jetons ; `styles.css` intact. **95 tests
  verts**, build vert.

## v9 · Audit des chiffres — Phase 1 exécutée

- **Harnais `tools/audit/`**, une commande : `python -m tools.audit.lancer`.
  `reference.py` **n'importe rien de `app/`** — la règle anti-circularité rendue
  mécanique. Aucune dépendance nouvelle, `data/` jamais modifié (vérifié).
- **12 contrôles : 7 conformes, 5 écarts expliqués, 0 défaut.**
- **I-06, le plus important, est conforme.** Le cube compact est fidèle au brut,
  cellule par cellule sur les 5 762 787 clés : zéro clé manquante ou en trop,
  pire écart absolu **3,6e-07 €**, pire écart relatif **4,2e-13**, `qte` exact au
  bit près.
- **Trois découvertes qui ne sont pas des défauts mais changent la lecture :**
  la région « Non renseignée » pèse **16,7 %** du remboursé (234,8 Md€) ;
  « Autres » n'est **pas** le repli du `COALESCE` mais un grand poste **nommé**
  de la nomenclature, le repli ne se déclenchant jamais — avec un risque latent
  de collision d'étiquettes ; les montants négatifs viennent bien des
  régularisations, décomposition exacte sur 12 années.
- **Un amendement de critère, déclaré dans le rapport** : la comparaison relative
  seule classait I-06c en défaut sur des cellules valant 4,4e-16 €. Métrique
  corrigée par un plancher absolu de 1e-6 €, tolérance relative inchangée.

## v9 · Audit — rendu PDF, et deux contrôles corrigés par l'audit lui-même

- **Rapport PDF de 8 pages**, `docs/audit/AUDIT_CHIFFRES.pdf`, engendré par la
  même commande. Rendu par le navigateur déjà installé (Edge, mode sans
  interface) : **aucune bibliothèque PDF ajoutée**.
- **Le résumé ne recopie plus aucun chiffre** : les quatre valeurs qu'il citait
  étaient codées en dur et auraient menti au prochain millésime, pendant que le
  tableau aurait dit vrai. Elles dérivent maintenant des contrôles.
- **I-10 était faux, et l'audit l'a attrapé.** La décomposition `SUM(rem −
  rem_neg)` concluait à 68,75 M€ d'incohérence — parce que `rem_neg` vaut `NULL`
  sur les deux tiers des lignes et que `rem − NULL` vaut `NULL`. Corrigé en
  somme à somme, qui est ce que fait le produit. Les 12 années négatives sont
  toutes expliquées par les régularisations.
- **I-11, nouveau contrôle né de cette erreur** : `rem_neg` absent sur 67,5 % des
  lignes, `rem_ref` et `bse_ref` sur 50,9 %. Absence normale — pas de base de
  remboursement, pas de régularisation — mais toute décomposition doit se faire
  somme à somme et jamais ligne à ligne.
- Typographie française appliquée au rapport lui-même (virgule décimale, espace
  fine insécable) : la Phase 5 l'exigera de l'application. **13 contrôles.**

## v9 · Le référentiel — à plat, en tableaux, adressable

- **Plus de tiroir modal.** Le dictionnaire des mesures DAMIR — la seule page
  qu'on vient vraiment consulter — était à trois gestes, dans une modale qui ne
  s'adresse pas par une URL, ne s'imprime pas et se referme dès qu'on regarde
  ailleurs. Tout est désormais à plat, sous les **mêmes onglets que les cinq
  bases** : Sources · Mesures DAMIR · Dimensions DAMIR · Dénominateurs ·
  Garde-fous.
- **L'onglet vit dans l'URL** : `?page=methodology&section=mesures` se partage.
  Et chaque écran ouvre le référentiel **au bon endroit** — un écran DAMIR mène
  aux mesures, une autre base aux sources.
- **Les onze dimensions DAMIR sont enfin expliquées.** Elles n'étaient qu'une
  liste de onze noms. Chacune porte maintenant ce qu'elle découpe, d'où elle
  vient, son nombre réel de modalités et sa précaution — dont celles que
  l'audit a établies : la région « Non renseignée » pèse 16,7 % du remboursé.
  Nouveau `app/dimension_notes.py`.
- **Défaut trouvé et corrigé pendant la refonte** : `additive` n'était pas servi
  par `/api/methodology`. La colonne l'affichait « non » pour les douze mesures,
  soit le contraire du vrai pour les huit additives. Le champ est servi ; et
  l'écran affiche « — » plutôt que « non » si jamais il manquait.
- `methodology.css` réécrit, adossé aux jetons. **95 tests verts**, build vert.

## v9 · Datation AMO — soins et règlements

- Ajout d'une bascule Panorama « Année de soins / Année de remboursement AMO / Comparer les deux ».
- La nouvelle vue utilise le cube des délais sans modifier les Parquet ; elle affiche les montants AMO et un tableau vérifiable.
- Les graphiques dédiés restent sobres : titre, axes, légende, courbes ou barres, et une réserve courte sur la lecture.
- L'effet ROC n'est pas déduit : la vue documente deux calendriers AMO, pas la comptabilité de la complémentaire.

## v9 · Hospitalisation — sous-postes lisibles, recherche de prestation, part des dépassements

- **La rééducation devient un poste à part, « Hospitalisation Reeducation »**,
  somme de deux sous-postes : Rééducation SMR (codes 2024 : 2110, 3145–3156) et
  Séjours au prix de journée (SSR, psy, ancien mode : 2211, 2339). Le poste donne
  le bloc du diapo d'un clic (reste après AMO 523, 546, 593, 633 M€), chaque
  sous-poste montre la bascule de codes de 2024, et l'encart « Liquidation du
  périmètre » répond sur le poste (89,0 % → 84,4 %). Le poste « Hospitalisation
  Sejour » ne contient plus que les séjours ordinaires (MCO et HAD, dialyse,
  autres) : ses totaux d'avant le 21/09 (15 998 M€ en 2023) se retrouvent en
  additionnant les deux postes. L'anesthésie (1323, 95 % du poste « Honoraires »)
  a son sous-poste. Reclassement dans `prs_nat_transco.csv` seul.
- **Une recherche dans le sélecteur de prestations** (`MultiSelect`, prop
  `searchable`, CSS dédié `multiSelect.css`) : code ou mot du libellé, sans
  accent ni casse, chaque mot tapé devant se retrouver ; décompte « n sur N »,
  sélection hors liste signalée, message quand rien ne correspond dans le
  périmètre. Activée sur les trois sélecteurs de prestations (barre DAMIR,
  panneau de filtres, Extraire).
- **Nouvelle mesure « Part des dépassements dans la dépense »** (`excess_share`),
  famille Prise en charge : une formule dans `FORMULAS`, dérivée côté client.
  `METADATA_SCHEMA` 3 → 4, faute de quoi le cache disque servait douze mesures.
- Étude livrée : `docs/ETUDE_HOSPITALISATION_PAR_POSTE.md` et le prompt de
  refonte du diapo `docs/PROMPT_CODEX_DIAPO.md`. **103 tests verts**, build vert.

## 20 septembre 2026 · Diaporama hospitalisation ROC v2

- Refonte Forsides livrée dans `Question Client Hospitalisation ROC v2.pptx` : 9 slides, titre compris, plus la page de fin ; original conservé.
- Neuf tableaux et quatre graphiques natifs : séries 2022–2025, lecture par poste, rééducation répartie sur deux slides, réserves et hypothèses de maturité visibles.
- Définitions DAMIR/ROC, ruptures réglementaires, correction de la lecture de part AMO globale et protocole Groupama intégrés ; réforme 2026 et chiffrage ROC restent à préciser.
- Contrôles : réouverture python-pptx, intégrité OOXML et classeurs embarqués, polices et masques conservés, dix slides rendues dans PowerPoint sans débordement détecté ; build vert, **103 tests verts**.

## Secteur public / privé — mesure, cubes, interface (23/09/2026)

- **Étape A — mesuré avant de reconstruire.** `tools/mesure_secteur.py`, en
  lecture seule sur un mois de flux (juin 2024, 37,4 M lignes, 30 s). Réponse à
  la question du client : **92,5 % des séjours facturés dans DAMIR viennent
  d'établissements privés, 7,1 % du public**, et ces 7,1 % ne sont pas des
  séjours mais du ticket modérateur, du forfait journalier, du régime local
  d'Alsace-Moselle et du SSR. L'affirmation de
  `ETUDE_HOSPITALISATION_PAR_POSTE.md` est confirmée, avec un chiffre à la
  place d'une déduction. Détail : `docs/MESURE_SECTEUR_PUBLIC_PRIVE.md`.
- **Étape B — cubes reconstruits.** `tools/build_cube_damir.py` lit les 132
  `.csv.gz` **directement**, sans les parquets annuels intermédiaires (46 Go
  économisés). Cube brut 45,2 → 94,2 M lignes (2,02 Go), compact 5,8 → 9,8 M
  (226 Mo), `bse` de nouveau conservée. Contrôlé par
  `tools/verifier_cube_v2.py` : totaux identiques année par année et grand
  poste par grand poste sur les neuf mesures, 1 342 prestations et 2014-2025
  intactes.
- **Étape C — exposé dans l'application.** Dimensions `sector` et `facility`,
  filtres correspondants dans le panneau avancé et le tiroir de la barre de
  portée, état dans l'URL. `METADATA_SCHEMA` 4 → 5.
- **Décisions** : les quatre variables entrent dans le cube brut, **deux
  seulement dans le compact**. `MDT_TYP_COD` est « sans objet » sur 82 % des
  séjours et `ETE_IND_TAA` ne cible pas les ACE comme le descriptif l'annonce —
  trop peu renseignées pour qu'un écran s'y appuie. Le prompt de mission
  proposait `PRS_PPU_SEC` + `MDT_TYP_COD` ; la mesure impose
  `PRS_PPU_SEC` + `ETE_TYP_SNDS`.
- **Corrigé au passage** : la correspondance des colonnes du cube, fausse sur
  cinq lignes dans le prompt (`dep` vient de `FLT_PAI_MNT` et non
  `PRS_PAI_MNT`, `nb` est un `count(*)`, `rem_ref`/`bse_ref` sont filtrés sur
  `PRS_REM_TYP = 0`). Les scripts d'ingestion existaient, hors dépôt, dans
  `..\Annee_Damir\`.
- **Trouvé** : le schéma d'Open DAMIR change d'une année sur l'autre — trois
  schémas sur 11 ans (56, 55 puis 57 colonnes), et `A202301.csv.gz` porte des
  lignes plus courtes que son en-tête. D'où `null_padding=true` et un contrôle
  des en-têtes avant tout calcul.
- **Écarté** : le cube des règlements ne reçoit pas les deux dimensions — son
  script ne sait pas les produire et le fichier est absent du poste. Les deux
  appels en année de règlement passent `ignore_facility=True`.
- **Non fait** : une mesure « part du secteur » dédiée. Ce n'est pas une
  formule sur les composantes d'une ligne mais un rapport au total du
  périmètre, que `explore.py` ne sait pas évaluer. Le découpage par `sector`
  donne les modalités côte à côte et suffit.

## Panorama « Secteur », et le poste allégé (23/09/2026)

Suite immédiate de la phase précédente : la comparaison public / privé demandée
à l'écran du panorama, et le ménage dans `data/`.

- **Lecture « Secteur » dans le panorama** (`panorama/slides.ts`,
  `damir/PanoramaSection.tsx`). Même facture que la lecture « Sexe » : courbe,
  barres, camembert à sujet unique, classement sur la part du public dès que
  plusieurs sujets sont comparés. Le privé porte la teinte principale.
- **Une réserve qui ne se cache jamais.** La lecture affiche toujours, sous
  « Ce que ce graphique ne montre pas » : les séjours des hôpitaux publics ne
  sont pas dans Open DAMIR, parce que financés par dotation ils ne sont pas
  facturés ; le public visible est fait d'actes externes, de pharmacie
  hospitalière et de forfaits. Un camembert à deux parts dirait le contraire si
  on le laissait seul.
- **`sector` et `facility` dans le Comparateur** (`compareModel.ts`) et dans la
  barre de portée (`seriesScope.ts`), avec leurs deux jetons.
- **Libellés corrigés.** `_mapped_label` ne connaissait pas les deux nouvelles
  dimensions : l'écran affichait « 1 » et « 2 » au lieu de « Public » et
  « Privé ».
- **Recherche dans les listes à choix multiples** (`MultiSelect.tsx`) : filtre
  insensible aux accents, compteur « n sur N ». Les 1 342 prestations
  n'étaient pas parcourables autrement.
- **Le cube brut retiré du poste.** 2,02 Go que plus aucune requête ne lit ;
  `data/` passe de 1,8 Go à 413 Mo. Trois endroits de `repository.py`
  l'exigeaient encore alors que seul le compact est lu — le contrôle de
  démarrage, la résolution du cube, et `cube_size_bytes` qui mesurait un
  fichier absent. Corrigés, avec un test
  (`test_cube_resolution_without_raw_cube`).
- **`METADATA_SCHEMA` 5 → 6.** `cube_size_bytes` change de sens : il mesure le
  cube réellement lu. Sans ce passage, le cache disque continuait d'annoncer
  1 091 Mo — le piège que la constante documente, et qui a resservi.
- **Ordre à ne pas refaire** : le cube brut a été supprimé avant que le code
  sache vivre sans lui. Onze tests sont tombés et le serveur n'a plus démarré.
  Le contrôle d'abord, la suppression ensuite.
- Vérifié : 105 tests verts, `npm run build` vert, lecture « Secteur » relue à
  l'écran sur `Hospitalisation Sejour` — privé 95,7 % → 95,8 % de part AMO,
  public 56,5 % → 64,6 %.

## Comparateur : le classement du périmètre (28/09/2026)

- **Volet « Classement du périmètre : ce qui pèse le plus, et où c'est
  facturé »**, premier des volets repliables sous le graphique du Comparateur.
  Postes, sous-postes ou prestations du périmètre filtré, classés selon la
  mesure affichée, avec part, cumul, et une barre de répartition par type
  d'établissement. Répond à « quelles prestations sont facturées dans le
  secteur public » sans passer par une requête SQL.
- **Route `POST /api/ranking`** (`ranking.py`) : toutes les lignes du niveau,
  en composantes brutes, et leur découpage par `ETE_TYP_SNDS`. Le contrat
  central tient — le classement se fait côté client avec les formules de
  `explore.py`. Pas de plafond de cellules : un classement se lit par le haut.
- **Mesures non additives classées par dépense présentée**, affichée en
  colonne : classer par un taux mettait en tête des codes minuscules aux taux
  extrêmes.
- Calcul à l'ouverture du volet seulement.
- **Tests** : `test_ranking.py` — composantes et non valeurs, somme des lignes
  égale au total du Tableau aux trois niveaux, répartition par établissement
  égale à chaque ligne, légende limitée aux types présents, niveau inconnu
  refusé. 110 tests verts, build vert, volet relu à l'écran (secteur public :
  64 prestations, 1 760 M€, trois types d'établissement).

## Rangement du dépôt (28/09/2026)

- **Prompts de mission archivés** dans `docs/missions/` : `MISSION_3_BLOCS.md`,
  qui n'était plus en cours, `PROMPT_CODEX_DIAPO.md`,
  `PROMPT_VARIABLES_ETABLISSEMENT.md`. `CLAUDE.md` et `AGENTS.md` le disent.
- **`livrables/`** : le diapo client et la note de sources, déplacés avec leur
  historique git.
- **`docs/sources/`** : le descriptif des variables Open DAMIR.
- **`old/`**, hors git : les anciennes versions du diapo (ex-`old_ppt/`), le
  dossier de travail `.tmp_roc_v17/`.
- **`cube_parts3/` → `data/cube_parts3/`** : ce sont des données d'entrée.
  `preparer.bat`, `tools/build_cube_reglement.py`,
  `tools/etude_roc_hospitalisation.py`, `.gitignore` et deux notes suivent.
- **Resté en place** : l'Excel de rapprochement DAMIR / DREES, périmé, était
  ouvert dans Excel et n'a pas pu être déplacé vers `old/`.

## Arrêts de travail · étape 1 — Données et Panorama (24/11/2026)

- **Fait** : sixième base, depuis 22 classeurs ameli (IJ, 2009-2024) —
  `tools/build_arrets.py`, `app/backend/app/arrets.py`, deux routes, la page
  `ArretsPage` et son modèle, la source au référentiel. Six lectures, sept
  mesures, quatre risques.
- **Décision** : une section à part, pas DAMIR. Autre champ (régime général
  hors indépendants), autres mesures (arrêts, personnes, durée). Les IJ de DAMIR
  restent : motifs, tous régimes, 2025, croisements. Parité fonctionnelle.
- **Décision** : pas de courbe sur la durée (tranches inégales), pas de
  camembert de personnes hors âge ; l'additivité est dite par le serveur.
- **Trouvé à la source** : en AT-MP, deux en-têtes portent « 2015, 2017, 2016,
  2018 ». Étiquettes remises, journalisées, validées par les totaux des autres
  classeurs et par les moyennes publiées. Jusqu'en 2016, le sexe manque sur au
  plus 0,24 % des arrêts maladie.
- **Écarté** : les deux séries Covid, closes ; la carte par département, faute
  de fond de carte.
- **Reste** : étape 2 (Comparer, extraction, renvois croisés avec DAMIR), étape 3
  (motifs et prescripteurs, depuis `cube_arrets`).
- **Tests** : `test_arrets.py`, 7 tests ; 117 verts au total, build vert, écran
  relu en clair et en sombre.

## Arrêts de travail · étapes 2 et 3 — Comparer, extraire, motifs (24/11/2026)

- **Fait** : Comparer (six axes, huit séries, risque et sexe par série, reste du
  périmètre), source Arrêts de travail dans Extraire (CSV et Excel), renvois
  croisés avec DAMIR sur les indemnités journalières. Section Motifs et
  prescripteurs, offerte seulement si `data/cube_arrets.parquet` est là.
- **Décision** : les deux étapes enchaînées à la demande de l'utilisateur.
- **Décision** : dans Extraire, les dimensions sont fixes — la source ne croise
  pas ses axes, en ôter une n'aurait pas de sens — et la ligne de total publié
  est gardée, les personnes ne s'additionnant pas.
- **À contrôler** : l'étape 3 sur le vrai cube (libellés rencontrés, part
  d'inconnu, temps de réponse). Testée sur un cube factice.
- **Tests** : `test_arrets.py` (12), `test_arrets_damir.py` (7).
