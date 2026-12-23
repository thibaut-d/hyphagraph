from hashlib import sha256

import pytest

from scripts.kw16 import BASE, FILES, MODELS, parse


def test_pinned_registry_cannot_silently_change() -> None:
    with pytest.raises(ValueError, match="unapproved"):
        parse("B6", b"new bytes")


def test_registry_column_identity_and_duplicate_guard(monkeypatch: pytest.MonkeyPatch) -> None:
    def data(rows: list[str]) -> bytes:
        raw = ("\n".join(rows) + "\n").encode()
        monkeypatch.setitem(FILES, "sim", ("demo.csv", "sim:split", sha256(raw).hexdigest(), BASE))
        return raw

    header = ",".join(BASE)
    a, b = [f"{model},224,76.500,23.5,91,9,10,0.875,bicubic" for model in MODELS]
    first, second = parse("sim", data([header, b, a]))
    assert first.checkpoint == MODELS[0] and first.top1.row == 3 and second.top1.row == 2
    assert first.top1.value == "76.500" and first.top1.column == 3
    for invalid in ([header, b, a, b], [header, a], [header.replace("top1,", "top5,"), b, a]):
        with pytest.raises(ValueError):
            parse("sim", data(invalid))
