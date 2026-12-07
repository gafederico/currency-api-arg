from datetime import date, datetime, timedelta

import pytest
from httpx import ASGITransport, AsyncClient

import main
from main import AR_TZ, app


@pytest.fixture
async def ac():
    # ASGITransport doesn't run the lifespan, so start it by hand (it owns the shared HTTP client).
    async with app.router.lifespan_context(app):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            yield client


# --- Integration tests (hit dolarapi.com / argentinadatos.com) ---------------

@pytest.mark.integration
@pytest.mark.anyio
async def test_get_current_oficial(ac):
    response = await ac.get("/current?type=oficial")

    assert response.status_code == 200
    data = response.json()
    assert "compra" in data
    assert data["moneda"] == "USD"


@pytest.mark.integration
@pytest.mark.anyio
@pytest.mark.parametrize("alias,casa", [("mep", "bolsa"), ("ccl", "contadoconliqui"), ("MEP", "bolsa")])
async def test_get_current_aliases(ac, alias, casa):
    response = await ac.get(f"/current?type={alias}")

    assert response.status_code == 200
    assert response.json()["casa"] == casa


@pytest.mark.integration
@pytest.mark.anyio
@pytest.mark.parametrize("currency", ["eur", "brl", "clp", "uyu"])
async def test_get_current_other_currencies(ac, currency):
    response = await ac.get(f"/current?type={currency}")

    assert response.status_code == 200
    assert response.json()["moneda"] == currency.upper()


@pytest.mark.integration
@pytest.mark.anyio
async def test_get_average_blue(ac):
    response = await ac.get("/average?dateStart=2024-01-01&dateEnd=2024-01-10&type=blue")

    assert response.status_code == 200
    data = response.json()
    assert "average" in data
    assert data["type"] == "blue"


@pytest.mark.integration
@pytest.mark.anyio
async def test_get_average_alias_uses_canonical_type(ac):
    response = await ac.get("/average?dateStart=2024-01-01&dateEnd=2024-01-10&type=mep")

    assert response.status_code == 200
    assert response.json()["type"] == "bolsa"


@pytest.mark.integration
@pytest.mark.anyio
async def test_convert_usd_to_ars(ac):
    response = await ac.get("/convert?amount=100&origin=USD&target=ARS&dollar_type=oficial")

    assert response.status_code == 200
    data = response.json()
    assert "to" in data
    assert "ARS" in data["to"]
    assert data["result"] > 0
    assert data["using_dollar_type"] == "oficial"


@pytest.mark.integration
@pytest.mark.anyio
@pytest.mark.parametrize("origin,target", [("BRL", "ARS"), ("CLP", "USD"), ("UYU", "EUR")])
async def test_convert_other_currencies(ac, origin, target):
    response = await ac.get(f"/convert?amount=100&origin={origin}&target={target}&dollar_type=ccl")

    assert response.status_code == 200
    data = response.json()
    assert data["to"].endswith(target)
    assert data["result"] > 0
    assert data["using_dollar_type"] == "contadoconliqui"


# --- Validation (no network needed) -----------------------------------------

@pytest.mark.anyio
async def test_current_unknown_type_is_422(ac):
    response = await ac.get("/current?type=dolarfalso")
    assert response.status_code == 422


@pytest.mark.anyio
async def test_average_rejects_inverted_range(ac):
    response = await ac.get("/average?dateStart=2024-02-01&dateEnd=2024-01-01")
    assert response.status_code == 422


@pytest.mark.anyio
async def test_average_rejects_dates_older_than_limit(ac):
    too_old = main.history_floor() - timedelta(days=1)
    today_ar = datetime.now(AR_TZ).date()
    response = await ac.get(f"/average?dateStart={too_old}&dateEnd={today_ar}")
    assert response.status_code == 422
    assert "4 years" in response.json()["detail"]


@pytest.mark.anyio
@pytest.mark.parametrize("query", [
    "amount=100&origin=XYZ&target=ARS",
    "amount=100&origin=USD&target=ARS&dollar_type=nope",
    "amount=0&origin=USD&target=ARS",
    "amount=-5&origin=USD&target=ARS",
])
async def test_convert_validation(ac, query):
    response = await ac.get(f"/convert?{query}")
    assert response.status_code == 422


# --- Cache & upstream errors (upstream mocked) ---------------------------------

@pytest.fixture
def fake_upstream(monkeypatch):
    """Replace get_json with a fake; returns the list of requested URLs."""
    calls = []
    today = datetime.now(AR_TZ).date().isoformat()

    async def fake_get_json(url):
        calls.append(url)
        return [
            {"casa": "blue", "compra": 1, "venta": 100, "fecha": "2011-01-03"},  # older than the limit
            {"casa": "blue", "compra": 1, "venta": 200, "fecha": today},
            {"casa": "blue", "compra": 1, "venta": 400, "fecha": today},
        ]

    monkeypatch.setattr(main, "get_json", fake_get_json)
    monkeypatch.setattr(main, "_history_cache", {})
    return calls


@pytest.mark.anyio
async def test_history_is_cached_and_trimmed(ac, fake_upstream):
    today_ar = datetime.now(AR_TZ).date()
    url = f"/average?dateStart={main.history_floor()}&dateEnd={today_ar}&type=blue"
    first = await ac.get(url)
    second = await ac.get(url)

    assert first.status_code == second.status_code == 200
    today = today_ar.isoformat()
    assert first.json() == {
        "average": 300,
        "days": 2,
        "type": "blue",
        "min": 200,
        "max": 400,
        "series": [{"date": today, "value": 200}, {"date": today, "value": 400}],
    }
    assert fake_upstream == [f"{main.HISTORICAL_URL}/blue"]  # fetched once, per-casa endpoint
    assert all(day >= main.history_floor() for day, _ in main._history_cache["blue"][1])


@pytest.mark.anyio
async def test_history_skips_null_values_and_sorts_chronologically(ac, monkeypatch):
    today_ar = datetime.now(AR_TZ).date()
    yesterday = (today_ar - timedelta(days=1)).isoformat()
    today = today_ar.isoformat()

    async def fake_get_json(url):
        return [
            {"casa": "blue", "compra": 1, "venta": 300, "fecha": today},
            {"casa": "blue", "compra": 1, "venta": None, "fecha": yesterday},
            {"casa": "blue", "compra": 1, "venta": 100, "fecha": yesterday},
        ]

    monkeypatch.setattr(main, "get_json", fake_get_json)
    monkeypatch.setattr(main, "_history_cache", {})

    response = await ac.get(f"/average?dateStart={yesterday}&dateEnd={today}&type=blue")
    assert response.status_code == 200
    assert response.json()["series"] == [
        {"date": yesterday, "value": 100},
        {"date": today, "value": 300},
    ]


@pytest.mark.anyio
async def test_convert_same_currency_skips_upstream(ac, monkeypatch):
    async def boom(url):
        raise AssertionError(f"Unexpected upstream call: {url}")

    monkeypatch.setattr(main, "get_json", boom)
    response = await ac.get("/convert?amount=100&origin=USD&target=USD&dollar_type=mep")

    assert response.status_code == 200
    assert response.json() == {
        "from": "100.0 USD",
        "to": "100.0 USD",
        "result": 100.0,
        "using_dollar_type": "bolsa",
    }


@pytest.mark.anyio
@pytest.mark.parametrize("bad_value", [None, 0, -10])
async def test_convert_unavailable_upstream_rate_is_502(ac, monkeypatch, bad_value):
    async def fake_get_json(url):
        return {"compra": bad_value, "venta": bad_value}

    monkeypatch.setattr(main, "get_json", fake_get_json)
    response = await ac.get("/convert?amount=100&origin=USD&target=ARS&dollar_type=tarjeta")
    assert response.status_code == 502


@pytest.mark.anyio
async def test_upstream_timeout_is_504(ac, monkeypatch):
    import httpx

    async def boom(*args, **kwargs):
        raise httpx.ReadTimeout("slow")

    monkeypatch.setattr(app.state.http, "get", boom)
    response = await ac.get("/current?type=blue")
    assert response.status_code == 504


@pytest.mark.anyio
async def test_upstream_connection_error_is_502(ac, monkeypatch):
    import httpx

    async def boom(*args, **kwargs):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(app.state.http, "get", boom)
    response = await ac.get("/current?type=blue")
    assert response.status_code == 502
