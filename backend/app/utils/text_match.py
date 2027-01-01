"""Comparing names whatever their accents, case and hyphens."""
import re
import unicodedata


def plain(text: str) -> str:
    if not text.isascii():
        text = "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))
    return re.sub(r"[-_\s]+", " ", text).strip().lower()
