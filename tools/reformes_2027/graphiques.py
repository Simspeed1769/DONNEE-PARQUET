import sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
out = sys.argv[1]
plt.rcParams.update({"font.family": "Segoe UI", "font.size": 11})
INK, RED, SOFT = "#404040", "#EF4647", "#D9D9D9"


def fr(v, d=0):
    return f"{v:,.{d}f}".replace(",", " ").replace(".", ",")


def bars(name, labels, values, lead, unit, d=0, h=3.0):
    fig, ax = plt.subplots(figsize=(8, h), dpi=200)
    ax.barh(range(len(values)), values, color=[RED if i in lead else SOFT for i in range(len(values))], height=0.64)
    for i, v in enumerate(values):
        ax.text(v + max(values) * 0.012, i, f"{fr(v, d)} {unit}", va="center", color=INK, fontweight="bold")
    ax.set_yticks(range(len(values)))
    ax.set_yticklabels(labels, color=INK)
    ax.invert_yaxis()
    ax.set_xlim(0, max(values) * 1.18)
    ax.set_xticks([])
    for s in ax.spines.values():
        s.set_visible(False)
    ax.tick_params(length=0)
    fig.tight_layout()
    fig.savefig(f"{out}/{name}.png")
    plt.close(fig)


bars("ald", ["IJ maladie 2024", "Arrêts de plus d’un an", "Après le 365e jour (estimé)", "Non exonérantes (68 %, hypothèse)"], [10885, 2767, 1588, 1080], [3], "M€", h=2.5)
bars("dent", ["Prothèses", "Soins des caries", "Détartrage, prévention", "Radiographies", "Dévitalisation", "Consultations", "Extractions, chirurgie", "Autres"],
     [143.0, 131.5, 87.9, 43.5, 33.1, 31.2, 23.4, 29.7], [0, 1], "M€", h=3.3)
bars("age", ["0-19 ans", "20-29", "30-39", "40-49", "50-59", "60-69", "70-79", "80 et plus"], [4.37, 6.48, 7.94, 8.98, 9.93, 9.90, 9.21, 6.70], [4, 5], "€", 1, 2.9)
