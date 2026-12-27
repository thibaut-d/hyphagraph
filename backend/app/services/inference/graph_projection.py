"""Project the same serialized public reading used by the full entity endpoint."""

from collections import Counter
from hashlib import sha256

from pydantic_core import from_json, to_json

from app.utils.errors import AppException, ErrorCode


def graph_overview(body: bytes) -> bytes:
    reading = from_json(body)
    # A duplicate without a passage must not turn its anchored twin into a
    # unique match when the unanchored row is omitted from study_rows.
    counts = Counter(row["id"] for rows in reading["relations_by_kind"].values() for row in rows)
    study_rows = []
    edges = {}
    for kind, rows in reading["relations_by_kind"].items():
        edges[kind] = []
        for row in rows:
            comparator = (row.get("scope") or {}).get("comparator")
            edges[kind].append(
                {
                    "direction": row.get("direction"),
                    "scope": {"comparator": comparator} if isinstance(comparator, str) else None,
                    "passage": row.get("passage"),
                    "id": row["id"],
                    "source_id": row["source_id"],
                    "roles": [
                        {
                            "entity_id": r["entity_id"],
                            "role_type": r["role_type"],
                            "entity_slug": r.get("entity_slug"),
                        }
                        for r in row["roles"]
                    ],
                }
            )

            # Retain exact rows for both kinds of anchored studies. Their client
            # checks still require the original revisions, text and digests.
            ref = row.get("transcription_ref") or {}
            if counts[row["id"]] == 1 and (ref.get("article") or ref.get("article_candidate")):
                study_rows.append(row)
    return to_json(
        {
            "entity_id": reading["entity_id"],
            "snapshot": sha256(body).hexdigest(),
            "claim_inferences": reading["claim_inferences"],
            "relations_by_kind": edges,
            "study_rows": study_rows,
        }
    )


def graph_evidence(body: bytes, snapshot: str, claims: list[str]) -> bytes:
    """A changed reading invalidates the entire join, even with identical claim IDs."""
    if sha256(body).hexdigest() != snapshot:
        raise AppException(
            status_code=409,
            error_code=ErrorCode.VALIDATION_ERROR,
            message="The graph changed. Reload the topic.",
            context={"reload_graph": True},
        )
    reading = from_json(body)
    wanted = set(claims)
    selected = [c for c in reading["claim_inferences"] if c["claim_id"] in wanted]
    if len(selected) != len(wanted) or {c["claim_id"] for c in selected} != wanted:
        raise AppException(
            status_code=404,
            error_code=ErrorCode.NOT_FOUND,
            message="Claim not found in this reading.",
            context={"reload_graph": True},
        )
    ids = {rid for c in selected for rid in c["relation_ids"]}
    rows = [r for group in reading["relations_by_kind"].values() for r in group if r["id"] in ids]
    if len(rows) != len(ids) or {r["id"] for r in rows} != ids:
        raise AppException(
            status_code=409,
            error_code=ErrorCode.VALIDATION_ERROR,
            message="Ambiguous or missing evidence in this reading.",
            context={"reload_graph": True},
        )
    return to_json({"entity_id": reading["entity_id"], "snapshot": snapshot, "rows": rows})
