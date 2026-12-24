"""Generate review candidates offline, without importing catalogue values."""

import argparse
import json
from pathlib import Path

from app.services.trial_table_extraction import extract_table


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--karatay-pdf", type=Path, required=True)
    martin = parser.add_mutually_exclusive_group(required=True)
    martin.add_argument("--martin-text", type=Path)
    martin.add_argument("--martin-pdf", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    candidates = [
        extract_table("29220534", args.karatay_pdf.read_bytes()),
        extract_table(
            "16770975",
            (args.martin_text or args.martin_pdf).read_bytes(),
            indexed_text=args.martin_text is not None,
        ),
    ]
    with args.output.open("x", encoding="utf-8", newline="\n") as out:
        json.dump([c.model_dump() for c in candidates], out, indent=2)
        out.write("\n")


if __name__ == "__main__":
    main()
