"""Project the same serialized public reading used by the full entity endpoint."""

import logging
from collections import Counter
from collections.abc import Callable
from hashlib import sha256

from pydantic_core import from_json, to_json

from app.utils.errors import AppException, ErrorCode

logger = logging.getLogger(__name__)


def _evidence_index(body: bytes, reading: dict, snapshot: str) -> bytes | None:
    """Locate complete canonical rows, never delimiters inside quoted passages."""
    locations = []
    cursor = 0
    for group in reading["relations_by_kind"].values():
        for row in group:
            encoded = to_json(row)
            # Adjacent rows in a compact array have one comma between them.
            start = cursor + 1
            if not body.startswith(encoded, start):
                start = body.find(encoded, cursor)
                if start < 0:
                    logger.warning("Noncanonical graph serialization, skipping evidence index")
                    return None
            cursor = start + len(encoded)
            locations.append((row["id"], start, cursor))
    members = [(c["claim_id"], c["relation_ids"]) for c in reading["claim_inferences"]]
    return to_json((snapshot, reading["entity_id"], members, locations))


def graph_overview(body: bytes, *, store_index: Callable[[bytes], None] | None = None) -> bytes:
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

            # Keep full rows for direct passages and anchored transcriptions.
            # The client checks the original revisions, text and digests.
            ref = row.get("transcription_ref") or {}
            if counts[row["id"]] == 1 and (
                row.get("passage") or ref.get("article") or ref.get("article_candidate")
            ):
                study_rows.append(row)
    snapshot = sha256(body).hexdigest()
    if store_index is not None:
        index = _evidence_index(body, reading, snapshot)
        if index is not None:
            store_index(index)
    return to_json(
        {
            "entity_id": reading["entity_id"],
            "snapshot": snapshot,
            "claim_inferences": reading["claim_inferences"],
            "relations_by_kind": edges,
            "study_rows": study_rows,
        }
    )


def _selected_ids(members: list, claims: list[str]) -> set[str]:
    wanted = set(claims)
    selected = [(key, ids) for key, ids in members if key in wanted]
    if len(selected) != len(wanted) or {key for key, _ in selected} != wanted:
        raise AppException(
            status_code=404,
            error_code=ErrorCode.NOT_FOUND,
            message="Claim not found in this reading.",
            context={"reload_graph": True},
        )
    return {rid for _, group_ids in selected for rid in group_ids}


def graph_evidence(
    body: bytes, snapshot: str, claims: list[str], *, index: bytes | None = None
) -> bytes:
    """A changed reading invalidates the entire join, even with identical claim IDs."""
    if sha256(body).hexdigest() != snapshot:
        raise AppException(
            status_code=409,
            error_code=ErrorCode.VALIDATION_ERROR,
            message="The graph changed. Reload the topic.",
            context={"reload_graph": True},
        )
    # A full reading can expire independently of the offsets for its prior snapshot.
    cached = from_json(index) if index is not None else None
    if cached is not None and cached[0] == snapshot:
        _, entity_id, members, locations = cached
        ids = _selected_ids(members, claims)
        rows = [from_json(body[start:end]) for rid, start, end in locations if rid in ids]
    else:
        reading = from_json(body)
        entity_id = reading["entity_id"]
        members = [(c["claim_id"], c["relation_ids"]) for c in reading["claim_inferences"]]
        ids = _selected_ids(members, claims)
        rows = [r for group in reading["relations_by_kind"].values() for r in group if r["id"] in ids]
    if len(rows) != len(ids) or {r["id"] for r in rows} != ids:
        raise AppException(
            status_code=409,
            error_code=ErrorCode.VALIDATION_ERROR,
            message="Ambiguous or missing evidence in this reading.",
            context={"reload_graph": True},
        )
    return to_json({"entity_id": entity_id, "snapshot": snapshot, "rows": rows})
