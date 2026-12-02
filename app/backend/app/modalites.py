"""Les libellés des codes d'Open DAMIR, écrits une fois.

Source : descriptif des variables Open DAMIR 2024
(`docs/sources/2024_descriptif-variables_open-damir-base-complete.xlsx`, feuille
« MOD OPEN DAMIR »), remis en casse et en français courants. Quand le descriptif
donne deux libellés pour un même code, les deux sont réunis. Un code sans libellé
s'affiche avec son numéro : il n'est jamais tu.
"""
from __future__ import annotations

MOTIVES = {
    0: "Sans objet", 10: "Assurance", 20: "Régimes", 21: "Pension militaire d’invalidité",
    30: "Nature de prestation", 41: "ALD liste, sans rapport", 42: "ALD liste, en rapport",
    43: "ALD hors liste, sans rapport", 44: "ALD hors liste, en rapport",
    45: "Polypathologie, sans rapport", 46: "Polypathologie, en rapport",
    47: "ALD non exonérante (article L. 324-1)", 51: "Coefficient et acte en rapport",
    54: "Stérilité, diagnostic et traitement", 55: "6e mois de grossesse",
    56: "Éducation spécialisée, sans rapport", 57: "Éducation spécialisée, en rapport",
    62: "Autre cas d’exonération", 63: "Hospitalisation de plus de 30 jours", 81: "Prévention",
    82: "Prévention, soins bucco-dentaires", 91: "Actes exonérants",
    92: "Soins en rapport avec un acte exonérant", 99: "Inconnu",
}
#: Le numéro devant : c'est lui que citent le descriptif et les études, et c'est lui qu'on cherche.
MOTIVES = {code: f"{code} · {label}" for code, label in MOTIVES.items()}
C2S = {0: "Non bénéficiaire de la C2S", 1: "Bénéficiaire de la C2S", 2: "Sans objet", 9: "Inconnu"}
SPECIALTIES = {
    0: "Non renseignée", 1: "Médecine générale", 2: "Anesthésie-réanimation", 3: "Cardiologie",
    4: "Chirurgie", 5: "Dermatologie", 6: "Radiologie", 7: "Gynécologie-obstétrique",
    8: "Gastro-entérologie", 9: "Médecine interne", 11: "ORL", 12: "Pédiatrie", 13: "Pneumologie",
    14: "Rhumatologie", 15: "Ophtalmologie", 18: "Stomatologie",
    31: "Médecine physique et de réadaptation", 32: "Neurologie", 33: "Psychiatrie", 34: "Gériatrie",
    35: "Néphrologie", 36: "Chirurgie dentaire (ODF)", 37: "Anatomie pathologique",
    38: "Laboratoire (médecin directeur)", 42: "Endocrinologie",
    80: "Santé publique et médecine sociale", 99: "Inconnue",
}
PRESCRIBERS = {
    0: "Établissement", 1: "Médecin", 2: "Fournisseur", 3: "Laboratoire", 4: "Dentiste",
    5: "Sage-femme", 6: "Infirmier", 7: "Masseur-kinésithérapeute", 8: "Pédicure-podologue",
    9: "Orthophoniste, orthoptiste, psychologue…", 99: "Sans objet",
}
EXECUTANTS = {**PRESCRIBERS, 9: "Orthophoniste, orthoptiste"}
ACTIVITIES = {
    0: "Non renseignée", 19: "Chirurgie dentaire", 21: "Sage-femme",
    23: "Orthoptiste ou orthophoniste", 24: "Infirmier", 26: "Masseur-kinésithérapeute",
    27: "Pédicure-podologue", 28: "Orthophoniste", 29: "Orthoptiste", 30: "Laboratoire",
    50: "Pharmacie", 55: "Transporteur", 60: "Fournisseur", 90: "Établissement de santé", 99: "Inconnue",
}
LEGAL_STATUS = {1: "Libéral", 2: "Salarié", 8: "Praticien fictif", 9: "Inconnu"}
RECIPIENTS = {
    0: "Sans objet", 11: "Assuré", 12: "Adresse provisoire", 13: "Conjoint divorcé",
    14: "Conjoint séparé", 15: "Procuration", 16: "Tutelle", 17: "Veuvage", 18: "Conjoint",
    19: "Enfant", 21: "Autre ayant droit", 22: "Concubin", 23: "Ascendant, descendant",
    24: "Concubin en rupture", 25: "Bénéficiaire pacsé", 26: "Fin de Pacs",
    27: "Ayant droit résidant dans l’UE", 31: "Correspondant d’entreprise", 32: "Mutuelle",
    33: "Employeur (subrogation)", 34: "Titre médecin", 35: "Tiers payant",
    36: "Tiers payant intégral", 37: "Subrogation multiple", 38: "Tiers payant, C2S", 99: "Inconnu",
}
FUNDS = {
    5: "Départements d’outre-mer", 11: "Île-de-France", 24: "Centre-Val de Loire",
    27: "Bourgogne-Franche-Comté", 28: "Normandie", 32: "Hauts-de-France", 44: "Grand Est",
    52: "Pays de la Loire", 53: "Bretagne", 75: "Nouvelle-Aquitaine", 76: "Occitanie",
    84: "Auvergne-Rhône-Alpes", 93: "Provence-Alpes-Côte d’Azur et Corse", 99: "Inconnue",
}
BENEFICIARIES = {
    0: "Sans objet", 1: "Assuré", 2: "Conjoint et assimilé", 3: "Enfant",
    4: "Autre ayant droit", 9: "Inconnu",
}
REIMBURSEMENTS = {
    0: "Prestation de référence", 1: "Complément d’acte", 2: "Ticket modérateur hors C2S",
    3: "Supplément hors Alsace-Moselle", 4: "Supplément Alsace-Moselle",
    5: "Ticket modérateur C2S", 6: "Forfait C2S", 7: "AME", 10: "Part complémentaire ACS",
    11: "Part spécifique CRPCEN", 12: "Part spécifique CANSSM",
    13: "Ticket modérateur Mayotte", 99: "Inconnu",
}
MODULATIONS = {
    0: "Sans objet", 1: "Allocation de solidarité (Aspa) ou d’invalidité (Asi)",
    2: "Régime local Alsace-Moselle", 3: "Régime local frontalier",
    4: "Régime local et fonds national de solidarité", 5: "Soins à l’étranger (régime militaire)",
    9: "Inconnue",
}
COMPLEMENTS = {
    0: "Sans majoration", 1: "Majoration de nuit", 2: "Majoration de dimanche ou jour férié",
    3: "Majoration d’urgence", 9: "Inconnu",
}
PS5 = {
    0: "Part C2S, ou prestation pour information",
    1: "Hors C2S et hors prestation pour information", 9: "Inconnu",
}
#: Les taux ronds, seuls à porter un sens réglementaire. Les autres — 0,1 % du
#: montant — naissent de combinaisons et sont réunis, sans être retirés.
RATES = (0, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100)
OTHER_RATE = -2
RATE_LABELS = {**{rate: f"{rate} %" for rate in RATES}, OTHER_RATE: "Autre taux"}
PATHWAY = {
    0: "Sans objet", 1: "Médecin traitant", 2: "Nouveau médecin traitant",
    3: "Orienté par le médecin traitant", 4: "Accès direct spécifique",
    5: "Urgence, avec médecin traitant", 6: "Hors résidence habituelle",
    7: "Remplaçant du médecin traitant", 8: "Tabacologie, alcoologie, toxicomanie",
    10: "Généraliste installé depuis moins de 5 ans, zone déficitaire",
    11: "Cabinet secondaire du médecin traitant",
    12: "Généraliste installé depuis moins de 5 ans",
    13: "Exclusion temporaire, avec médecin traitant", 21: "Tolérance déjà enregistrée",
    22: "Parcours non renseigné, autre que le médecin traitant",
    23: "Hors coordination, avec médecin traitant", 24: "Hors coordination, sans médecin traitant",
    25: "Urgence, sans médecin traitant", 26: "Spécialité hors accès direct",
    27: "Exclusion temporaire, sans médecin traitant", 28: "Actes hors accès direct spécifique",
    31: "Hors du champ du parcours de soins", 32: "Régime de Mayotte",
    33: "Moins de 16 ans, avec médecin traitant", 34: "Moins de 16 ans, sans médecin traitant",
    99: "Inconnu",
}
FACILITY_CATEGORIES = {
    1101: "Centre hospitalier régional", 1102: "Centre hospitalier",
    1103: "Centre hospitalier spécialisé en psychiatrie",
    1104: "Autre centre hospitalier spécialisé, lutte contre le cancer", 1106: "Hôpital local",
    1107: "Moyen séjour et SSR privé", 1108: "Moyen et long séjour", 1109: "Soins de longue durée",
    1110: "Soins de courte durée (hors psychiatrie)",
    1111: "Autre établissement de santé mentale", 1112: "Établissement sanitaire pour enfants",
    1113: "Alcoolisme et toxicomanies", 1114: "Centre conventionné, toxicomanies",
    1201: "Soins à domicile", 1203: "Dialyse ambulatoire", 1204: "Urgence et réanimation",
    1205: "Autre établissement de la loi hospitalière", 2100: "Cabinet libéral (scanner, IRM)",
    2103: "Autre exercice libéral", 2201: "Dispensaire ou centre de soins",
    2202: "PMI et planification familiale", 2205: "Service de santé des armées",
    2206: "Centre de santé", 3401: "Transfusion sanguine",
    3402: "Conservation de produits humains", 3403: "Structures et filières Soubie",
    3404: "Structures et filières hors Soubie",
    4101: "Éducation spéciale, déficients mentaux et polyhandicapés",
    4102: "Éducation spéciale, troubles du comportement",
    4103: "Éducation spéciale, handicap moteur", 4104: "Éducation spéciale, handicap sensoriel",
    4105: "Hébergement pour personnes handicapées", 4106: "Services à domicile, handicap",
    4107: "Établissement expérimental, enfance handicapée",
    4301: "Établissements et services, adultes handicapés", 4302: "Travail protégé",
    4303: "Réinsertion professionnelle", 4304: "Établissement expérimental, adultes handicapés",
    4305: "Maintien à domicile, handicap", 4401: "Hébergement pour personnes âgées",
    4402: "Maintien à domicile, personnes âgées", 4404: "Établissement expérimental, personnes âgées",
    4501: "Aide sociale à l’enfance", 4601: "Adultes en difficulté",
    4603: "Établissement expérimental, adultes", 4604: "Autre établissement d’accueil",
    4605: "Établissement multi-clientèle", 4606: "Centre de ressources", 9999: "Inconnue",
}
DISCIPLINES = {
    0: "Sans objet", 11: "Médecine générale, pédiatrie, urgences", 12: "Spécialités médicales",
    13: "Réanimation et surveillance continue", 14: "Dialyse", 15: "Insuffisance respiratoire",
    16: "Scanner et IRM", 21: "Chirurgie générale et urgences", 22: "Spécialités chirurgicales",
    23: "Réanimation chirurgicale", 30: "Gynécologie-obstétrique, IVG, stérilité",
    41: "Maladie à évolution prolongée", 42: "Convalescence, repos, régime",
    43: "Rééducation et réadaptation", 44: "Cure thermale", 45: "Post-cure",
    46: "Tuberculose et maladies respiratoires", 47: "Cures médicales pour enfants",
    48: "Cures médicales spécialisées", 50: "Long séjour", 60: "Santé mentale et toxicomanies",
    71: "Autorisation de supplément (71)", 72: "Autorisation de supplément (72)",
    81: "Éducation spéciale, déficients mentaux et polyhandicapés",
    82: "Éducation spéciale, handicap moteur", 83: "Éducation spéciale, handicap sensoriel",
    84: "Action médico-sociale précoce", 85: "Prestations médico-pédagogiques",
    86: "Autres prestations, enfants handicapés", 91: "Réinsertion et rééducation professionnelle",
    92: "Accueil spécialisé", 93: "Autres prestations, adultes handicapés",
    101: "Soins aux personnes âgées en hébergement", 102: "Autres prestations, personnes âgées",
    110: "Prestations médico-sociales", 121: "Indifférenciées",
}
TREATMENTS = {1: "Séjour", 2: "Externe", 3: "Domicile", 9: "Sans objet"}
PRICING = {
    1: "Tarification libre, spéciale ou sans tarification",
    2: "Dotation fixée par le ministère", 3: "Dotation ARH, établissement public",
    4: "Dotation ARH, privé PSPH", 5: "Forfaits fixés par le préfet", 6: "Tarif d’autorité",
    7: "Contrat avec l’ARH, établissement privé", 8: "Pour ordre, hors branche maladie",
    9: "Conseil général et préfet", 10: "Préfet et conseil général, conjointement",
    11: "Forfait soins, personnes âgées", 14: "Organismes nationaux et thermalisme",
    15: "Dotation ARH, privé hors PSPH", 16: "Soins à domicile, tarif Cram",
    17: "Longue durée, autorité mixte", 18: "Convention tripartite",
    19: "Ehpad, autorité mixte", 20: "Ehpad, aide sociale, option globale",
    21: "Ehpad, aide sociale, option partielle", 22: "USLD, aide sociale, option globale",
    23: "USLD, aide sociale, option partielle", 24: "Ehpad et USLD, hors aide sociale, option globale",
    25: "Ehpad et USLD, hors aide sociale, option partielle",
    36: "Tarif conventionnel Assurance Maladie", 40: "ARS, tarif global, aide sociale, avec PUI",
    41: "ARS, tarif global, aide sociale, sans PUI", 42: "ARS, hors aide sociale, avec PUI",
    43: "ARS, tarif global, hors aide sociale, sans PUI", 44: "ARS, tarif partiel, aide sociale, avec PUI",
    45: "ARS, tarif partiel, aide sociale, sans PUI",
    46: "ARS, tarif partiel, hors aide sociale, avec PUI",
    47: "ARS, tarif partiel, hors aide sociale, sans PUI", 48: "ARS et conseil général, EHPA, aide sociale",
    49: "ARS et conseil général, EHPA, hors aide sociale",
    50: "ARS et conseil général, petite unité de vie, aide sociale",
    51: "ARS et conseil général, petite unité de vie, hors aide sociale", 99: "Inconnu",
}
T2A = {0: "Hors T2A", 1: "T2A publique", 2: "T2A privée", 8: "Non transmis", 9: "Inconnu"}
DAILY_FEE = {
    0: "Régime obligatoire", 1: "Régime local Alsace-Moselle", 2: "Assuré",
    3: "Organisme complémentaire", 8: "Sans objet", 9: "Inconnu",
}

#: Les deux métiers d'un assureur de personnes, lus dans DAMIR. La prévoyance
#: n'y est représentée que par ses prestations en espèces versées par
#: l'Assurance Maladie : indemnités journalières, et invalidité, décès, rentes —
#: ce dernier poste est presque vide, les pensions d'invalidité n'étant pas
#: dans Open DAMIR. Tout le reste est compté en frais de soins.
PREVOYANCE_GRAND_POSTES = ("Indemnités Journalières", "Invalidité, Décès & Rentes")
BRANCHES = {"soins": "Frais de soins", "prevoyance": "Prévoyance (IJ, invalidité, décès)"}

#: Les grands postes dont le nom de la nomenclature ne dit rien à un lecteur
#: non spécialiste. Seul l'affichage change : la valeur du filtre, celle des
#: liens partagés et des tests reste le nom de la nomenclature.
#: « HP » porte les forfaits et dotations versés hors acte (missions d'intérêt
#: général, rémunération sur objectifs, CPTS) ; « Autres » est surtout fait des
#: participations forfaitaires et franchises retenues aux assurés, d'où son
#: montant négatif.
GRAND_POSTE_LABELS = {
    "HP": "Forfaits et dotations hors actes (HP)",
    "Autres": "Participations, franchises et divers",
    "Rémunérations forfaitaires des PS": "Rémunérations forfaitaires des professionnels",
}


def grand_poste_label(value: str) -> str:
    return GRAND_POSTE_LABELS.get(value, value)
