# Chantier 2 — Dentaire : le décret n° 2026-809

*Ouvert le 25 novembre 2026, demande de Quynh-Le. Document de départ, non
finalisé : `livrables/chantier2_dentaire/`.*

**Question** : DAMIR retrouve-t-il les 510 M€ de transfert vers les
complémentaires, puis leur répartition par âge, sexe et territoire ?

- Décret : fourchette du ticket modérateur de 35-45 % à 50-60 %, au 1er janvier
  2027. Le taux exact reste à fixer par l'UNCAM ; 50 % est « pressenti »
  (SPAC Actuaires, 14/09/2026). 510 M€ : Mutualité française, citée par la
  question écrite n° 18417 (29/09/2026), sans hypothèse publiée.

## Calcul retenu (cube_tarif, 25/11/2026)

Classeur `livrables/chantier2_dentaire/Dentaire_decret_2026-809_calcul.xlsx`
(`tools/etude_dentaire_2026_809.py`). Toute ligne dentaire remboursée à 60 %, y
compris consultations, radios et chirurgie de chirurgien-dentiste (981 M€ de base,
rangés hors du grand poste Dentaire et oubliés par le premier calcul) : base
5 232 M€ en 2024, **523 M€ pour +10 points**, 1 046 pour +20. Hors 100 % santé
441 ; hors C2S 449 ; reste aux contrats, borne basse, 432. Les 510 M€ correspondent
à +10 points. Même méthode sur la réforme de 2023 : 523 contre 500 M€ avancés.
Taux Uncam non trouvé publié au 25/11/2026 ; décret non lu sur Légifrance.
Note et diapo : `livrables/reformes_2027/`.

## Premier calcul, remplacé (cube compact, 25/11/2026)

Grand poste Dentaire, hors orthodontie (remboursée à 97 %) et hors forfaits
5201 à 5204, qui portent une base sans remboursement de référence et gonflent le
ticket modérateur de 692 M€. La base au taux de 60 % se déduit : ticket
modérateur ÷ 0,40, exact si les autres lignes sont à 100 %.

| | +10 points | +20 points |
|---|---:|---:|
| 2024, année de soins | 423 M€ | 847 M€ |
| 2025, année de règlement | 447 M€ | 893 M€ |
| 2027, à la croissance 2024-2025 (+5,35 %/an) | 496 M€ | 991 M€ |

Le 510 M€ est donc compatible avec **+10 points en 2027** (croissance de 7 %/an :
511 M€), pas avec +20 points. Si le panier 100 % santé sort du dispositif :
environ 340 M€ en 2024 (RAC 0 = 82,6 M€, 19,5 %).

## Ouvert

1. Le panier 100 % santé : exclu (le document et SPAC le disent) ou non ? Dans
   DAMIR il est remboursé à 63 %, pas à 100 % : seul le texte tranche.
2. C2S, consultations de dentistes et radios hors du grand poste Dentaire :
   demandent `cube_tarif` (taux, C2S, spécialité).
3. Effets de comportement et croissance à 2027 : hypothèses à écrire.
