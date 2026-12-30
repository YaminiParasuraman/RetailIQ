from datetime import datetime, timezone
import time
import requests
from typing import Dict, Any

# Per-base in-memory cache for exchange rates
_cache: Dict[str, Dict[str, Any]] = {}

# Cache validity (seconds) – 1 hour
CACHE_TTL = 3600

SUPPORTED_CURRENCIES = [
    "USD",
    "INR",
    "EUR",
    "GBP",
    "AED",
    "CAD",
    "AUD",
    "JPY",
    "SGD",
    "CHF",
    "CNY",
    "SAR",
    "MYR",
    "NZD",
    "KRW",
]


def _fetch_rates(base: str = "USD") -> Dict[str, float]:
    """Fetch fresh exchange rates from open.er-api.com (no API key required)."""
    base = base.upper()
    url = f"https://open.er-api.com/v6/latest/{base}"
    response = requests.get(url, timeout=10)
    response.raise_for_status()
    data = response.json()
    if data.get("result") != "success":
        raise ValueError(f"Exchange rate API returned error: {data.get('error-type', 'unknown')}")
    raw_rates = data.get("rates", {})
    rates = {code: float(raw_rates[code]) for code in SUPPORTED_CURRENCIES if code in raw_rates}
    rates[base] = 1.0
    return rates


def get_exchange_rates(base: str = "USD") -> Dict[str, Any]:
    """Return cached rates if fresh, otherwise fetch new ones.
    Falls back to stale cached rates if the upstream API is unavailable.
    """
    base = base.upper()
    if base not in SUPPORTED_CURRENCIES:
        base = "USD"

    now = time.time()
    entry = _cache.get(base)
    if entry and (now - entry["epoch"] < CACHE_TTL):
        return {
            "base": base,
            "timestamp": entry["timestamp"],
            "rates": entry["rates"],
            "cached": True,
            "stale": False,
            "provider": "open.er-api.com",
        }

    try:
        rates = _fetch_rates(base)
        iso_ts = datetime.now(timezone.utc).isoformat()
        _cache[base] = {
            "epoch": now,
            "timestamp": iso_ts,
            "rates": rates,
        }
        return {
            "base": base,
            "timestamp": iso_ts,
            "rates": rates,
            "cached": False,
            "stale": False,
            "provider": "open.er-api.com",
        }
    except Exception as exc:
        if entry:
            return {
                "base": base,
                "timestamp": entry["timestamp"],
                "rates": entry["rates"],
                "cached": True,
                "stale": True,
                "provider": "open.er-api.com",
                "warning": f"Using cached exchange rates because live fetch failed: {exc}",
            }
        raise
