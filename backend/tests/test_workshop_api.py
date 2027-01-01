"""The calculation over HTTP: no account, no database, nothing kept."""
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from workshop_cases import pool_dossier, study

from app.database import get_db
from app.main import app

URL = "/api/workshop/meta-analysis"


@pytest_asyncio.fixture
async def client():
    def no_database():
        raise AssertionError("The calculation must not open the database")

    app.dependency_overrides[get_db] = no_database
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
        yield http
    app.dependency_overrides.pop(get_db)


async def test_reference_case_over_http(client):
    response = await client.post(URL, json=pool_dossier())
    assert response.status_code == 200
    assert response.json()["combined"]["value"] == pytest.approx(-0.3242, abs=1e-4)
    assert response.headers["cache-control"] == "no-store"


async def test_empty_dossier_is_not_an_error(client):
    response = await client.post(URL, json={**pool_dossier(), "studies": []})
    assert response.status_code == 200
    assert (response.json()["refusal"], response.json()["combined"]) == ("too_few", None)


async def test_invalid_file_names_the_field(client):
    dossier = pool_dossier()
    study(dossier, "lund-2008")["figures"]["intervention"]["mean"] = "12"
    response = await client.post(URL, json=dossier)
    assert response.status_code == 422
    assert "mean" in response.json()["error"]["field"]


async def test_inconsistent_dossier_is_refused_not_a_crash(client):
    response = await client.post(URL, json={**pool_dossier(), "removed": ["unknown"]})
    assert response.status_code == 422


async def test_nothing_is_written(client):
    from app.api.workshop import router

    (route,) = router.routes
    assert route.dependant.dependencies == []


async def test_oversized_body_is_refused_before_it_is_read(client):
    sent = 0

    async def body():
        nonlocal sent
        for _ in range(50):
            sent += 1_000_000
            yield b" " * 1_000_000

    for content in (b" " * 10_000_001, body()):
        response = await client.post(URL, content=content, headers={"Content-Type": "application/json"})
        assert response.status_code == 413
        assert response.json()["error"]["code"] == "DOCUMENT_TOO_LARGE"
