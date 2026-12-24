from fastapi.testclient import TestClient

from app.config import settings


def test_cors_allows_the_frontend(client: TestClient) -> None:
    origin = settings.cors_origin_list[0]

    response = client.get("/api/health", headers={"Origin": origin})

    assert response.headers["access-control-allow-origin"] == origin
    # Without this, the browser would not send the login cookie.
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_refuses_other_addresses(client: TestClient) -> None:
    response = client.get("/api/health", headers={"Origin": "https://example.com"})

    assert "access-control-allow-origin" not in response.headers
