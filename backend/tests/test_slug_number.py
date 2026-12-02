import pytest

from app.utils.slug_number import number_variants


@pytest.mark.parametrize("slug,expected", [
    ("adverse-events", ["adverse-event"]),
    ("adverse-event", ["adverse-events"]),
    ("sleep-disturbances", ["sleep-disturbance"]),
    ("comorbidities", ["comorbidity"]),
    ("comorbidity", ["comorbidities"]),
    ("facet-joint", ["facet-joints"]),
    ("diabetes", []),
    ("analgesics", []),
    ("chronic-pancreatitis", []),
    ("stenosis", []),
    ("pain", ["pains"]),
    ("type-2-diabetes", []),
    ("scabies", []),
])
def test_number_variants(slug, expected):
    assert number_variants(slug) == expected
