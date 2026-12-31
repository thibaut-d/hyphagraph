"""Check a trusted application-generated research ZIP in a fresh offline graph."""

import argparse
import csv
import hashlib
import io
import json
import subprocess
import tempfile
import time
from pathlib import Path
from zipfile import ZipFile


def docker(*args, stdin=None):
    return subprocess.run(
        ["docker", *args],
        input=stdin,
        encoding="utf-8",
        check=True,
        stdout=subprocess.PIPE,
        timeout=120,
    ).stdout.strip()


def check(path: Path, preview: Path):
    import ast

    # Keep the verifier usable on a Docker host without the application dependencies.
    module = Path(__file__).resolve().parents[1] / "app" / "services" / "reuse_package.py"
    scripts = {
        node.targets[0].id: ast.literal_eval(node.value)
        for node in ast.parse(module.read_text(encoding="utf-8")).body
        if isinstance(node, ast.Assign)
        and isinstance(node.targets[0], ast.Name)
        and node.targets[0].id in {"IMPORT", "VERIFY"}
    }
    IMPORT, VERIFY = scripts["IMPORT"], scripts["VERIFY"]

    with ZipFile(path) as package:
        if (
            package.read("import.cypher").decode() != IMPORT
            or package.read("verify.cypher").decode() != VERIFY
        ):
            raise ValueError("Unexpected Cypher scripts")
        data = json.loads(package.read("manifest.json"))
        assert data == json.loads(preview.read_text(encoding="utf-8"))
        key = data.pop("fingerprint")
        assert (
            hashlib.sha256(
                json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
            ).hexdigest()
            == key
        )
        expected = []
        for group, filename in [("nodes", "nodes.csv"), ("relationships", "relationships.csv")]:
            records = list(csv.DictReader(io.StringIO(package.read(filename).decode())))
            assert len(records) == len(data[group])
            for record, item in zip(records, data[group]):
                assert record.pop("package") == key
                for field, value in record.items():
                    if field == "audit" and value:
                        assert json.loads(value) == item[field]
                    else:
                        assert value == str(item.get(field) or "")
            expected.append(str(len(records)))
        assert all(
            edge[k] in {node["id"] for node in data["nodes"]}
            for edge in data["relationships"]
            for k in ("start", "end")
        )
        if data["mode"] == "references":
            assert all(node["kind"] in {"source", "locator"} for node in data["nodes"])
            assert all(edge["role"] == "located_in" for edge in data["relationships"])
        for node in data["nodes"]:
            if node["kind"] not in {"guidance", "finding"}:
                continue
            assert node["direction"] == node["audit"]["proposal"]["meaning"]["direction"]
            assert node["audit"]["decision"]["action"] == "accept"
            assert {r["id"] for r in node["audit"]["original"]["roles"]} == {
                edge["id"][5:]
                for edge in data["relationships"]
                if edge["start"] == node["id"] and edge["id"].startswith("role:")
            }
        container = docker(
            "run",
            "-d",
            "--network",
            "none",
            "--hostname=localhost",
            "--memory=1400m",
            "--cpus=1",
            "-e",
            "NEO4J_AUTH=none",
            "-e",
            "NEO4J_server_memory_heap_initial__size=256m",
            "-e",
            "NEO4J_server_memory_heap_max__size=384m",
            "-e",
            "NEO4J_server_memory_pagecache_size=96m",
            "neo4j:5.26.12-community",
        )
        try:

            def shell(query):
                return docker(
                    "exec",
                    "-i",
                    container,
                    "cypher-shell",
                    "--format",
                    "plain",
                    "--non-interactive",
                    stdin=query + "\n",
                )

            for _ in range(60):
                if docker("inspect", "-f", "{{.State.Running}}", container) != "true":
                    raise RuntimeError(docker("logs", "--tail", "20", container))
                if "Started." in docker("logs", container):
                    break
                time.sleep(2)
            else:
                raise RuntimeError("Neo4j did not start")
            with tempfile.TemporaryDirectory() as tmp:
                for name in ("nodes.csv", "relationships.csv"):
                    file = Path(tmp) / name
                    file.write_bytes(package.read(name))
                    docker("cp", str(file), container + ":/var/lib/neo4j/import/" + name)
            for run in range(2):
                result = shell(
                    IMPORT
                    + VERIFY
                    + "MATCH (n) RETURN count(n) AS nodes;\nMATCH ()-[r]->() RETURN count(r) AS links;"
                )
                print(data["mode"], run + 1, result, flush=True)
                assert result.split() == [
                    "matching_nodes",
                    expected[0],
                    "matching_relationships",
                    expected[1],
                    "nodes",
                    expected[0],
                    "links",
                    expected[1],
                ]
        finally:
            docker("rm", "-fv", container)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("preview", type=Path)
    args = parser.parse_args()
    check(args.archive, args.preview)
