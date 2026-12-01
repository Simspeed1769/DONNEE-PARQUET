# Chantier 3 — Arrêt de travail : la réforme des ALD non exonérantes

> **Révision du 25/11/2026 (soir).** Part retenue : 75 % (Cnam, « le triple »), 68 % DAMIR en
> contrôle, 58 % minimum. Brut : 1 191 M€ par an (283 M€ en 2027, lecture large, celle que
> donnent Egora et Assurance & Sécurité). **Le net (59,3 %, 640 M€) est retiré** : circulaire,
> et il comparait des euros 2024 à des euros 2028 (45 % une fois projeté). L'écart avec l'État
> n'est pas expliqué : notre estimation ne va pas au client. L'ancienne
> `Note_ALD_non_exonerantes.docx`, antérieure à cette révision, a été retirée le
> 01/12/2026 (elle reste dans l'historique git) ; la note à jour est
> `livrables/reformes_2027/Reformes_2027_explication.docx`.

*Ouvert le 24 novembre 2026. Échéance demandée : un livrable de POC et une
quantification de l'impact fin novembre 2026.*

Ce document est la feuille de route du chantier. Il dit ce qui est demandé, ce
que la réforme change, ce qu'Open DAMIR permet de mesurer, et dans quel ordre
on avance. Les chiffres portent leur source ; ce qui n'est pas vérifié est
marqué comme tel.

## 1. La demande

Mail « Travaux DAMIR » de Charlène Fusis (export OneNote :
`docs/sources/mail.one`, hors dépôt). Trois chantiers :

| Chantier | Objet | Priorité |
|---|---|---|
| 1 — Documentation | Document de référence sur DAMIR : contenu, limites, mode d'emploi, sujets déjà instruits chez Forsides | après |
| 2 — Quantification Santé | Repartir de l'outil de tarification de Vincent Davanne ; POC sur le dentaire (prise en charge de 60 % à 50 % de la base de remboursement) | après |
| **3 — Quantification Arrêt de travail** | Dire quelles données DAMIR offre sur les arrêts de travail ; **POC sur la réforme des ALD non exonérantes** ; puis un outil qui chiffre toute évolution réglementaire | **prioritaire** |

Les pièces jointes du mail (deux rapports d'alternance, quatre mails de
Vincent) portent toutes sur l'outil de tarification santé, donc sur le
chantier 2. Aucune ne traite des indemnités journalières.

## 2. La réforme

**Décret n° 2026-866 du 16 septembre 2026**, publié au Journal officiel du
18 septembre 2026 (le décret n° 2026-867 du même jour en est le pendant pour
d'autres régimes).

- Une ALD **non exonérante** (article L. 324-1 du code de la sécurité sociale)
  ouvre droit, après six mois d'arrêt, à une indemnisation longue, sans
  exonération du ticket modérateur.
- **Avant** : jusqu'à 1 095 jours d'indemnités journalières (3 ans), contre
  360 jours dans le droit commun.
- **Après** : **1 an**, pour les arrêts prescrits à compter du
  **15 octobre 2026**, et pour les arrêts en cours qui franchissent le seuil de
  six mois à partir de cette date.
- Les assurés qui ont déjà un protocole de soins d'ALD non exonérante au
  15 octobre 2026 gardent les 3 ans. Les ALD **exonérantes** gardent 3 ans.
- Ordres de grandeur cités : environ 400 000 arrêts concernés, 33 % pour un
  trouble musculo-squelettique, 32 % pour une dépression légère, **près de
  3,2 Md€ en 2023**.

Source : Carcept Prev, actualité du 14 septembre 2026,
<https://www.carcept-prev.fr/actualites/assures-en-ald-non-exonerantes-reduction-de-la-duree-de-versement-des-indemnites>.

> **À vérifier sur Légifrance** : le numéro du décret (un site cite un décret
> n° 2026-498 du 12 juin 2026) ; la rédaction exacte de l'article R. 323-1
> modifié et celle de la mesure transitoire. Légifrance refuse la lecture
> automatique ; ce contrôle se fait à la main.

**Ce que cela change pour un assureur prévoyance** : le complément de salaire
et la garantie incapacité sont le plus souvent calculés « sous déduction des
indemnités journalières de la Sécurité sociale ». Si la Sécurité sociale cesse
de payer au bout d'un an, soit le contrat suit et s'arrête avec elle, soit
l'assureur compense, soit l'assuré bascule plus tôt en invalidité. C'est la
rédaction du contrat qui tranche. Le POC chiffre **l'enjeu côté Sécurité
sociale** — les montants qui cessent d'être versés — et pose des scénarios pour
la part reprise par la prévoyance.

## 3. Ce qu'Open DAMIR contient sur les arrêts de travail

### La variable clé

`EXO_MTF`, « Motif d'exonération du ticket modérateur », 24 modalités. La
modalité **47 = « ARTICLE L324 NON EXONERANT (SAUF TRANSPORTS) »** est l'ALD
non exonérante.

| Code | Libellé | Dans le cube actuel |
|---:|---|---|
| 41 à 46 | ALD exonérantes (liste, hors liste, polypathologie ; en rapport ou sans rapport) | regroupés dans `ald = 1` |
| **47** | **Article L324, non exonérant** | **noyé dans `ald = 0`** |
| 0, 10 à 30, 51 à 99 | Sans objet, assurance, régimes, nature de prestation, grossesse, prévention… | noyés dans `ald = 0` |

Le cube ne garde donc qu'un indicateur à deux valeurs
(`tools/build_cube_damir.py` : `CASE WHEN EXO_MTF BETWEEN 41 AND 46`). **L'ALD
non exonérante n'est pas isolable aujourd'hui.** Il faut reconstruire le cube
avec `EXO_MTF` complet.

**Mesuré le 24/11/2026 sur le flux de décembre 2024 (`A202412`, 36,2 M lignes,
test lancé sur le poste qui porte les fichiers bruts) : le code 47 est vide sur
les indemnités journalières — 0,00 M€ sur 6111 comme sur 6112.** L'hypothèse de
départ de ce document était fausse. Sur les IJ de plus de trois mois (6112,
391,4 M€ dans le mois) :

| `exo` | Libellé | Montant | Part |
|---:|---|---:|---:|
| 30 | Nature de prestation | 237,0 M€ | 60,6 % |
| 41 à 46 | ALD exonérantes | 130,6 M€ | 33,4 % |
| 0 | Sans objet | 19,0 M€ | 4,9 % |
| autres | | 4,7 M€ | 1,2 % |
| **47** | **L324 non exonérant** | **0,0 M€** | **0 %** |

Les ALD non exonérantes sont donc très probablement fondues dans « nature de
prestation » (déduction, un seul mois mesuré) avec
tous les autres arrêts longs. **Open DAMIR ne permet pas de les isoler.** Le
POC les estime : la structure vient de DAMIR, le niveau d'une source externe.

Deux acquis du même test : la région de la caisse (`ORG_CLE_REG`) n'est
inconnue que sur 1,0 % des IJ, contre 90,3 % pour la région du bénéficiaire ;
le prescripteur est connu sur 68 % du montant.

### Les prestations

| Code | Libellé | Assurance | 2023 | 2024 | 2025* |
|---:|---|---|---:|---:|---:|
| 6111 | IJ normales, moins de 3 mois | maladie | 6 264 | 6 388 | 5 885 |
| 6112 | IJ normales, plus de 3 mois | maladie | 4 075 | 4 538 | 4 760 |
| 6115 | IJ majorées, moins de 3 mois | AT-MP | 3 831 | 4 214 | 4 210 |
| 6117, 6118 | IJ partielles, perte de salaire | toutes | 1 041 | 1 183 | 1 106 |

*Montants remboursés en M€, par année de soins. \* 2025 n'est pas entièrement
liquidée. Source : `data/cube_damir_compact.parquet`.*

### Le meilleur chiffre disponible sans reconstruction

Les IJ maladie de plus de trois mois, **hors ALD exonérante** (code 6112,
`asu_nat = 10`, `ald = 0`) :

| Année de soins | Montant | Journées | IJ moyenne |
|---|---:|---:|---:|
| 2019 | 2 002 M€ | 66,8 M | 29,9 € |
| 2022 | 2 739 M€ | 86,6 M | 31,6 € |
| 2023 | 2 799 M€ | 85,4 M | 32,8 € |
| 2024 | 3 083 M€ | 91,8 M | 33,6 € |
| 2025* | 3 279 M€ | 97,2 M | 33,7 € |

C'est un **majorant de la seule part au-delà de trois mois**, pas de toute la
dépense : il mélange ALD non exonérantes et arrêts longs sans ALD, mais ne
compte pas les trois premiers mois. La Cnam chiffre l'ensemble à 3,17 Md€ et
401 000 arrêts en 2023 (repris par la presse, source primaire à retrouver) ;
ce total dépasse les 2,80 Md€ ci-dessus, les deux périmètres diffèrent donc.

### Ce que la base ne dira pas

- **L'ALD non exonérante elle-même** : code 47 vide sur les IJ (voir plus haut).
- **La durée d'un arrêt.** Open DAMIR est agrégée : on voit des journées
  indemnisées par mois de soins, pas des arrêts. La part des journées
  au-delà du 360e jour — celle que la réforme supprime — ne se lit pas ; elle
  s'estime, avec des hypothèses à écrire noir sur blanc.
- **Le nombre de personnes.** Aucune population exposée, aucun comptage
  d'assurés.
- **Le territoire.** 90,5 % des IJ sont en région « non renseignée »
  (`docs/INGESTION.md`).
- **L'effet de la réforme lui-même.** Elle s'applique au 15 octobre 2026 ; le
  dernier millésime publié est 2025. Le POC mesure l'état d'avant.
- **La part des complémentaires.** Open DAMIR ne contient que les versements de
  l'Assurance maladie.

## 3 bis. Les séries IJ d'ameli, qui donnent la durée

24 classeurs téléchargés le 24/11/2026 dans `data/source/ij_ameli/` (page
« Données (open data) », rubrique Indemnités journalières). Régime général hors
indépendants, 2009/2011 à 2024. Quatre risques : maladie, AT-MP, maternité,
temps partiel thérapeutique (plus Covid 2020-2023). Axes publiés séparément,
jamais croisés : durée, âge, sexe (maladie seulement), région, département, NAF.

| Arrêts maladie de plus de 365 jours | 2023 | 2024 |
|---|---:|---:|
| Arrêts | 266 112 | 280 062 |
| Journées payées dans l'année | 72,0 M | 76,8 M |
| Montant payé dans l'année | 2 489 M€ | 2 767 M€ |
| Part du montant total | 24,4 % | 25,4 % |

Ce montant compte toutes les journées de l'année de ces arrêts, **y compris
celles d'avant le 366e jour** pour un arrêt qui franchit le seuil en cours
d'année. Estimation des seules journées au-delà du 365e jour, en régime
permanent, depuis les arrêts terminés en 2024 (effectif × durée moyenne
au-delà de 365) : 92 141 × 151,7 + 53 336 × 576,6 = 44,7 M de journées, soit
environ **1,6 Md€ toutes ALD confondues**. C'est un plafond : il contient les
ALD exonérantes, qui gardent trois ans, et le temps partiel thérapeutique.

Calage : 10 885 M€ en 2024 contre 11 921 M€ dans DAMIR (6110 à 6118 et 6131,
assurance maladie, tous régimes), soit 91 % — 91 % aussi en 2023. Écart de
champ cohérent avec l'agricole et les indépendants, non démontré.

**Dans l'outil** : section « Arrêts de travail », trois étapes livrées le
24/11/2026 (Panorama ; Comparer, extraction, renvois croisés ; motifs et
prescripteurs). La troisième s'affiche dès que `data/cube_arrets.parquet` est
déposé, et reste à contrôler sur ce vrai cube.

Deux étiquettes d'année (2016 et 2017) sont interverties dans les classeurs
AT-MP d'ameli ; `tools/build_arrets.py` les remet et le journalise.

### Le résultat (25/11/2026)

Livrables : `livrables/chantier3_ald/Note_ALD_non_exonerantes.docx` (retirée
le 01/12/2026, périmée) et `ALD_non_exonerantes_calcul.xlsx` (fabriqué par
`tools/etude_ald_non_exonerantes.py`, formules vivantes).

Brut en régime permanent : **1,08 Md€ par an** (1,02 à 1,19), régime général,
euros 2024. Net calé sur l'étude d'impact du PLFSS 2026 (100, 400, 600 M€) :
0,64 Md€. 2027 : 25 à 256 M€ bruts, contre 100 M€ officiels (PLFSS 2027).
Part non exonérante au-delà d'un an : 68 % (64 à 75), par trois méthodes. Au-delà
d'un an il ne reste que des ALD : sans ALD, 360 IJ au plus sur 3 ans.

Reste à vérifier : le décret sur Légifrance (lecture stricte ou large), le
graphique du rapport Charges et produits 2026 (part observée), les clauses des
contrats. Choix ouvert ci-dessous : tranché, les deux sources sont utilisées.

## 4. Les fichiers bruts

Ils sont sur un autre poste (132 fichiers, 2015 à 2025, 45 Go libres). Les
scripts à y lancer sont dans `Cube/` (voir `Cube/LISEZMOI.md`).

## 5. Plan

Une phase à la fois, validation entre deux phases (méthode de `CLAUDE.md`).

**Phase 1 — Mesurer. Faite le 24/11/2026** (`Cube/tester_un_mois.bat`).

**Phase 2 — Reconstruire** avec `Cube/construire_cube.bat`, puis copier les
cubes dans `data/`.

**Phase 3 — Faire entrer la variable dans l'outil.** Dimension « Motif
d'exonération » avec ses libellés, filtrable et comparable, dans le Panorama et
le Comparateur ; la dimension « ALD » actuelle en devient un regroupement.
Mêmes fichiers que pour le secteur public/privé (commit `6cb3771`).

**Phase 4 — Le POC.** Montants et journées d'IJ de plus de trois mois hors ALD
exonérante, par âge, sexe, caisse et année ; part d'ALD non exonérante et
distribution des durées prises dans une source externe citée ; scénarios bas,
central, haut ; report vers la prévoyance. Livrable dans
`livrables/chantier3_ald/`.

### Choix ouvert

La source externe qui donne le niveau : étude d'impact du PLFSS ou rapport
« Charges et produits » de la Cnam.

La référence des libellés est le descriptif 2024 (1 570 codes de prestation) ;
le 2021 (1 080 codes) ne sert plus que d'archive.
