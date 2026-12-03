from app.services.compound_entities import find_compound_candidates


def _by_slug(slugs):
    return {c.slug: c for c in find_compound_candidates(set(slugs))}


def test_prefix_modifier():
    found = _by_slug({"pain", "chronic-pain"})
    assert found["chronic-pain"].head == "pain"
    assert found["chronic-pain"].prefix == "chronic"
    assert found["chronic-pain"].suffix == ""


def test_longest_head_wins_and_modifiers_around_it():
    found = _by_slug({"pain", "back-pain", "low-back-pain", "chronic-non-specific-low-back-pain"})
    c = found["chronic-non-specific-low-back-pain"]
    assert c.head == "low-back-pain"
    assert c.modifiers == "chronic non specific"
    assert found["low-back-pain"].head == "back-pain"


def test_suffix_modifier():
    found = _by_slug({"sleep", "sleep-quality"})
    assert found["sleep-quality"].head == "sleep"
    assert found["sleep-quality"].suffix == "quality"


def test_joining_words_are_not_modifiers():
    found = _by_slug({"adolescents", "children-and-adolescents", "life", "quality-of-life"})
    assert "children-and-adolescents" not in found
    assert "quality-of-life" not in found


def test_short_heads_are_ignored():
    assert _by_slug({"fm", "fm-patients"}) == {}


def test_entity_without_contained_slug_is_not_a_candidate():
    assert _by_slug({"duloxetine", "pregabalin"}) == {}


def test_tie_prefers_the_rightmost_head():
    found = _by_slug({"cancer", "pain", "cancer-pain", "receptor-agonists", "glp-1", "glp-1-receptor-agonists"})
    assert found["cancer-pain"].head == "pain"
    assert found["glp-1-receptor-agonists"].head == "receptor-agonists"
