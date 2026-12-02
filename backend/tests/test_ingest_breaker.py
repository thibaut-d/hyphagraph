"""The ingestion quality guard pauses ingestion when a batch degrades."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("ingest", Path(__file__).resolve().parents[1] / "scripts" / "ingest.py")
ingest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ingest)


def _report(extracted, failed, staged, committed):
    return {"extraction": {"extracted": extracted, "failed": failed},
            "outcome": {"relation": {"staged": staged, "committed": committed}}}


def test_healthy_batch_passes():
    assert ingest.breaker(_report(8, 1, 60, 45)) == []


def test_many_failed_extractions_trip():
    assert ingest.breaker(_report(5, 3, 30, 25))


def test_low_admission_trips():
    assert ingest.breaker(_report(8, 0, 40, 15))


def test_small_batches_are_not_judged_on_admission():
    assert ingest.breaker(_report(2, 0, 10, 2)) == []


def test_topics_file_is_valid():
    filters, topics = ingest.load_topics()
    assert "systematic review[pt]" in filters
    tags = [t["tag"] for t in topics]
    assert len(tags) == len(set(tags)) and all(t["query"] for t in topics)
