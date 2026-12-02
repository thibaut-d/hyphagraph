"""The review's own methodology is not extracted as knowledge."""
import pytest

from app.services.extraction_semantic_normalizer import REVIEW_METHODOLOGY_PATTERN


@pytest.mark.parametrize("slug", [
    "jbi-scale", "syrcle-tool", "cochrane-risk-of-bias-tool", "cochrane-review-criteria",
    "ocebm-2011-levels-of-evidence", "amstar-2", "newcastle-ottawa-scale", "grade",
    "grade-certainty", "prisma", "pedro-scale", "embase",
])
def test_methodology_slugs_match(slug):
    assert REVIEW_METHODOLOGY_PATTERN.search(slug)


@pytest.mark.parametrize("slug", [
    "high-grade-glioma", "grade-2-spondylolisthesis", "pain", "tampa-scale-of-kinesiophobia",
    "visual-analogue-scale", "pittsburgh-sleep-quality-index", "upgrade",
])
def test_clinical_slugs_do_not_match(slug):
    assert not REVIEW_METHODOLOGY_PATTERN.search(slug)
