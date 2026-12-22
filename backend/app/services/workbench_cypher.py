"""Fixed Neo4j Community 5.26 templates. Document text is always CSV data."""

IMPORT = """CREATE CONSTRAINT hg_node IF NOT EXISTS FOR (n:HGNode) REQUIRE (n.projection_id,n.id) IS UNIQUE;
CREATE CONSTRAINT hg_link IF NOT EXISTS FOR ()-[r:HG_LINK]-() REQUIRE (r.projection_id,r.id) IS UNIQUE;
LOAD CSV WITH HEADERS FROM 'file:///nodes.csv' AS row
MERGE (n:HGNode {projection_id:row.projection_id,id:row.id})
SET n.kind=row.kind,n.name=row.name,n.operator=row.operator,n.audit_ref=row.audit_ref;
LOAD CSV WITH HEADERS FROM 'file:///relationships.csv' AS row
MATCH (a:HGNode {projection_id:row.projection_id,id:row.from_id})
MATCH (b:HGNode {projection_id:row.projection_id,id:row.to_id})
MERGE (a)-[r:HG_LINK {projection_id:row.projection_id,id:row.id}]->(b)
SET r.predicate=row.predicate,r.caption=row.caption,r.scope=row.scope,
r.modality=row.modality,r.state=row.state,r.audit_ref=row.audit_ref,
r.disagreement_count=toInteger(row.disagreement_count),
r.source_ids=split(row.source_ids,'|'),r.revision_url=row.revision_url;
"""

VERIFY = """MATCH (n:HGNode {projection_id:'@KEY@'}) RETURN n.id,n.name,n.kind,n.operator,n.audit_ref ORDER BY n.id;
MATCH (a:HGNode)-[r:HG_LINK {projection_id:'@KEY@'}]->(b:HGNode)
RETURN r.id,a.id,b.id,r.predicate,r.caption,r.audit_ref,r.source_ids,r.modality ORDER BY r.id;
"""

EXAMPLES = """MATCH (a:HGNode {projection_id:'@KEY@',kind:'choice'})-[r:HG_LINK]-(b:HGNode)
RETURN a,r,b;
MATCH ()-[r:HG_LINK {projection_id:'@KEY@'}]->() WHERE r.disagreement_count>0
RETURN r.id,r.audit_ref;
MATCH ()-[r:HG_LINK {projection_id:'@KEY@'}]->()
RETURN r.source_ids,r.audit_ref,r.revision_url;
"""

README = """# Simulated documentary choice

Use a disposable Neo4j Community 5.26.12 database with no external access.
Verify the package against the authorized current selection before loading.
Copy nodes.csv and relationships.csv into the server's import directory.
Use a dedicated empty import directory and keep the original UTF-8 bytes.
Run these commands from the extracted package with an authenticated Cypher Shell.

    cypher-shell -f import.cypher
    cypher-shell -f verify.cypher
    cypher-shell -f examples.cypher

Compare every returned ID, endpoint and citation with the manifest and audit.json.
Reimporting the same selection uses the same keys. New versions and locales coexist.
The choice node preserves prerequisites and alternatives. A link to an attachment
belongs only to the indicated option. Source IDs refer to sources.csv. Resolve
audit_ref in audit.json for anchor locations. The revision URL is a package-local
JSON pointer. Counts of disagreements are inapplicable to this documentary choice.
No score, practitioner approval, source text or reviewer identity is exported.
This is a static copy. Check currency again before reuse.
"""

STYLE = """node.HGNode { caption: '{name}'; color: #4318FF; }
relationship.HG_LINK { caption: '{caption}'; color: #68769A; }
"""
