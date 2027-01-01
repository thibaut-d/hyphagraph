"""Ten published trials, pool against land exercise in knee osteoarthritis.

Figures come from the articles or from the review by Amaral 2026. Group: mean, spread,
size. Start: mean and SD in the pool, then on land. Expected values were computed apart.
"""
from copy import deepcopy

COLUMNS = ("key", "label", "a", "b", "spread_kind", "high_means", "start", "value", "start_gap")
TRIALS = [
    ("lund-2008", "Lund 2008", (55.8, 4.0, 27), (51.5, 4.1, 25), "se", "worse", (59.8, 18.4, 53.0, 32.6), 0.2051, 0.2557),
    ("assar-2020", "Assar 2020", (3.1, 1.6, 12), (3.4, 2.2, 12), "sd", "worse", (7.1, 2.7, 7.6, 2.4), -0.1506, -0.1890),
    ("khruakhorn-2021", "Khruakhorn 2021", (7.47, 6.85, 17), (7.94, 9.22, 17), "sd", "worse", (17.53, 12.44, 18.82, 10.89), -0.0565, -0.1077),
    ("krishnan-2022", "Krishnan 2022", (2.87, 0.52, 15), (3.0, 0.76, 15), "sd", "worse", (5.6, 0.91, 5.4, 0.63), -0.1943, 0.2486),
    ("jain-2025", "Jain 2025", (2.19, 0.92, 145), (2.51, 0.97, 145), "sd", "worse", (6.16, 0.55, 6.07, 0.51), -0.3376, 0.1692),
    ("slouma-2025", "Slouma 2025", (4.8, 1.7, 30), (6.6, 2.2, 30), "sd", "worse", (7.6, 1.8, 7.7, 2.0), -0.9037, -0.0519),
    ("mohammadi-2026", "Mohammadi 2026", (1.3, 1.22, 15), (1.31, 0.99, 14), "sd", "worse", (6.8, 1.97, 5.71, 1.98), -0.0087, 0.5365),
    ("arrieiro-2019", "Arrieiro 2019", (71.58, 108.94, 8), (99.56, 125.39, 8), "sd", "worse", (152.25, 92.5, 171.15, 106.89), -0.2252, -0.1788),
    ("pezeshk-2025", "Pezeshk 2025", (57.02, 24, 12), (54.2, 19.9, 12), "sd", "better", (32.3, 22.2, 37.8, 24.6), -0.1235, 0.2266),
    ("shinde-2025", "Shinde 2025", (3.04, 0.72, 75), (3.54, 0.5994, 75), "sd", "worse", (6.26, 0.6, 6.9, 0.8411), -0.7509, -0.8716),
]
EXPECTED = {row[0]: (row[7], row[8]) for row in TRIALS}


def _study(row) -> dict:
    key, label, a, b, spread_kind, high_means, start = row[:7]
    return {
        "key": key, "label": label, "pmid": None, "doi": None, "registry": None, "source_id": None,
        "same_trial_as": None, "reading": "full_text", "planned": "", "reported": "",
        "decision": "included", "reason": "",
        "figures": {
            "intervention": dict(zip(("mean", "spread", "size"), a)),
            "comparator": dict(zip(("mean", "spread", "size"), b)),
            "start": [{"mean": start[0], "sd": start[1]}, {"mean": start[2], "sd": start[3]}],
            "spread_kind": spread_kind, "high_means": high_means, "counted": "one_per_person",
            "adjusted": None, "measure": "pain", "timepoint": "end of treatment",
            "document": label, "location": "", "note": "",
        },
    }


def pool_dossier() -> dict:
    return deepcopy({
        "format": "algiagraph-dossier", "version": 1, "kind": "meta_analysis",
        "name": "Pool or land exercise in knee osteoarthritis",
        "question": {
            "text": "", "population": "knee osteoarthritis", "intervention": "pool exercise",
            "comparator": "land exercise", "outcome": "pain", "timepoint": "end of treatment",
        },
        "searches": [{"database": "PubMed", "query": "aquatic exercise", "day": "2027-01-01", "results": 12}],
        "studies": [_study(row) for row in TRIALS], "removed": [], "method": "hedges-dl-hk-1",
    })


def study(dossier: dict, key: str) -> dict:
    return next(item for item in dossier["studies"] if item["key"] == key)
