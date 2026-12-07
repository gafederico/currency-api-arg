import asyncio
import os
import time
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from statistics import mean
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

# --- Configuration -----------------------------------------------------------

BASE_URL = "https://dolarapi.com/v1"
HISTORICAL_URL = "https://api.argentinadatos.com/v1/cotizaciones/dolares"
HTTP_TIMEOUT = httpx.Timeout(10.0)

# Historical data: only the last N years can be queried, and each dollar
# type's series is cached in memory for CACHE_TTL_SECONDS.
HISTORY_MAX_YEARS = 4
CACHE_TTL_SECONDS = 60 * 60

# Dollar types ("casas") as named by dolarapi.com and argentinadatos.com.
DOLLAR_TYPES = {"oficial", "blue", "bolsa", "contadoconliqui", "mayorista", "cripto", "tarjeta"}
# User-friendly aliases -> canonical casa.
DOLLAR_ALIASES = {"mep": "bolsa", "ccl": "contadoconliqui"}

# Argentina time (UTC-3 year-round; fallback avoids requiring tzdata on Windows).
try:
    AR_TZ = ZoneInfo("America/Argentina/Buenos_Aires")
except ZoneInfoNotFoundError:
    AR_TZ = timezone(timedelta(hours=-3))

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]
CORS_ORIGINS = [
    o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()
] or DEFAULT_CORS_ORIGINS
# Non-dollar currencies available at dolarapi.com/v1/cotizaciones/{code}.
OTHER_CURRENCIES = {"eur", "brl", "clp", "uyu"}
SUPPORTED_CURRENCIES = {"ars", "usd"} | OTHER_CURRENCIES


# --- App & HTTP client ---------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT, headers={"User-Agent": "currency-api-arg"}) as client:
        app.state.http = client
        yield


app = FastAPI(title="Currency API Argentina", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Helpers -----------------------------------------------------------------

def normalize_dollar_type(value: str) -> str:
    """Resolve aliases (mep, ccl) and validate the dollar type."""
    key = value.strip().lower()
    casa = DOLLAR_ALIASES.get(key, key)
    if casa not in DOLLAR_TYPES:
        valid = sorted(DOLLAR_TYPES | DOLLAR_ALIASES.keys())
        raise HTTPException(status_code=422, detail=f"Unknown dollar type '{value}'. Valid: {', '.join(valid)}")
    return casa


def normalize_currency(value: str) -> str:
    key = value.strip().lower()
    if key not in SUPPORTED_CURRENCIES:
        valid = ", ".join(sorted(c.upper() for c in SUPPORTED_CURRENCIES))
        raise HTTPException(status_code=422, detail=f"Unsupported currency '{value}'. Valid: {valid}")
    return key


def currency_path(currency: str, dollar_type: str) -> str:
    """dolarapi.com path for a currency's ARS quote (USD depends on the dollar type)."""
    return f"dolares/{dollar_type}" if currency == "usd" else f"cotizaciones/{currency}"


async def get_json(url: str):
    """GET an upstream URL, translating upstream failures into meaningful HTTP errors."""
    client: httpx.AsyncClient = app.state.http
    try:
        response = await client.get(url)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Upstream rates service timed out.")
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Could not reach upstream rates service.")

    if response.status_code == 404:
        raise HTTPException(status_code=404, detail="Rate not found upstream.")
    if response.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Upstream rates service returned {response.status_code}.")
    return response.json()


async def fetch_rate(path: str):
    return await get_json(f"{BASE_URL}/{path}")


# casa -> (fetched_at monotonic, [(date, venta), ...])
_history_cache: dict[str, tuple[float, list[tuple[date, float]]]] = {}
_history_locks: dict[str, asyncio.Lock] = {}


def history_floor(today: date | None = None) -> date:
    """Oldest selectable date (HISTORY_MAX_YEARS back in Argentina local time)."""
    ref = today or datetime.now(AR_TZ).date()
    try:
        return ref.replace(year=ref.year - HISTORY_MAX_YEARS)
    except ValueError:  # Feb 29 -> Feb 28
        return ref.replace(year=ref.year - HISTORY_MAX_YEARS, day=28)


async def get_history(casa: str) -> list[tuple[date, float]]:
    """Daily sell prices for one casa (last HISTORY_MAX_YEARS years), cached in memory."""
    cached = _history_cache.get(casa)
    if cached and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]

    lock = _history_locks.setdefault(casa, asyncio.Lock())
    async with lock:
        # Another request may have refreshed the cache while we waited.
        cached = _history_cache.get(casa)
        if cached and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
            return cached[1]

        # Per-casa endpoint: ~0.5 MB instead of ~3 MB for every casa.
        data = await get_json(f"{HISTORICAL_URL}/{casa}")
        floor = history_floor()
        series = []
        for d in data:
            venta = d.get("venta")
            if venta is None or isinstance(venta, bool):
                continue
            day = date.fromisoformat(d["fecha"])
            if day >= floor:
                series.append((day, venta))
        series.sort(key=lambda item: item[0])
        _history_cache[casa] = (time.monotonic(), series)
        return series


# --- Endpoints -----------------------------------------------------------------

@app.get("/current")
async def get_current(kind: str = Query("oficial", alias="type")):
    """
    Current quote.
    - `usd`: every dollar type.
    - A dollar type (`oficial`, `blue`, `mep`/`bolsa`, `ccl`/`contadoconliqui`, ...).
    - Another currency (`eur`, `brl`, `clp`, `uyu`).
    """
    key = kind.strip().lower()
    if key == "usd":
        return await fetch_rate("dolares")
    if key in OTHER_CURRENCIES:
        return await fetch_rate(f"cotizaciones/{key}")
    return await fetch_rate(f"dolares/{normalize_dollar_type(key)}")


@app.get("/average")
async def get_average(
    date_start: date = Query(alias="dateStart"),
    date_end: date = Query(alias="dateEnd"),
    kind: str = Query("oficial", alias="type"),
):
    """Average sell price of a dollar type over a date range (max. last 4 years)."""
    if date_start > date_end:
        raise HTTPException(status_code=422, detail="dateStart must be on or before dateEnd.")
    floor = history_floor()
    if date_start < floor:
        raise HTTPException(
            status_code=422,
            detail=f"History is limited to the last {HISTORY_MAX_YEARS} years (dateStart >= {floor.isoformat()}).",
        )

    casa = normalize_dollar_type(kind)
    points = [(day, venta) for day, venta in await get_history(casa) if date_start <= day <= date_end]

    if not points:
        raise HTTPException(status_code=404, detail="No records found.")

    prices = [venta for _, venta in points]
    return {
        "average": round(mean(prices), 2),
        "days": len(prices),
        "type": casa,
        "min": min(prices),
        "max": max(prices),
        "series": [{"date": day.isoformat(), "value": venta} for day, venta in points],
    }


@app.get("/convert")
async def convert(
    amount: float = Query(gt=0),
    origin: str = Query(),
    target: str = Query(),
    dollar_type: str = "oficial",
):
    """
    Universal converter, going through ARS.
    - USD legs use `dollar_type` (oficial, blue, mep, ccl, ...).
    - Origin is sold at its buy price (`compra`); target is bought at its sell price (`venta`).
    """
    origin, target = normalize_currency(origin), normalize_currency(target)
    casa = normalize_dollar_type(dollar_type)

    if origin == target:
        rounded = round(amount, 2)
        return {
            "from": f"{amount} {origin.upper()}",
            "to": f"{rounded} {target.upper()}",
            "result": rounded,
            "using_dollar_type": casa,
        }

    async def ars_rate(currency: str, field: str) -> float:
        if currency == "ars":
            return 1.0
        data = await fetch_rate(currency_path(currency, casa))
        rate = data.get(field)
        if rate is None or isinstance(rate, bool) or rate <= 0:
            raise HTTPException(
                status_code=502,
                detail=f"Upstream rate unavailable for {currency.upper()} ({casa}).",
            )
        return float(rate)

    rate_origin_ars, rate_target_ars = await asyncio.gather(
        ars_rate(origin, "compra"),
        ars_rate(target, "venta"),
    )

    converted = amount * rate_origin_ars / rate_target_ars

    return {
        "from": f"{amount} {origin.upper()}",
        "to": f"{round(converted, 2)} {target.upper()}",
        "result": round(converted, 2),
        "using_dollar_type": casa,
    }
