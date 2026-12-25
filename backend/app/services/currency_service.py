import time
import requests
from typing import Dict, Any

# Simple in‑memory cache for exchange rates
_cache: Dict[str, Any] = {
    "timestamp": 0,
    "rates": {},
    "base": "INR",
}

# Cache validity (seconds) – 1 hour
CACHE_TTL = 3600

# Supported target currencies
TARGET_CURRENCIES = [
    "INR",
    "USD",
    "EUR",
    "GBP",
    "AED",
    "JPY",
    "CAD",
    "AUD",
    "SGD",
]

def _fetch_rates(base: str = "INR") -> Dict[str, float]:
    """Fetch fresh rates from a free public API.
    Uses exchangerate.host which requires no API key.
    Returns a dict mapping currency code -> rate (relative to *base*).
    """
    symbols = ",".join([c for c in TARGET_CURRENCIES if c != base])
    url = f"https://api.exchangerate.host/latest?base={base}&symbols={symbols}"
    response = requests.get(url, timeout=10)
    response.raise_for_status()
    data = response.json()
    return data.get("rates", {})


def get_exchange_rates(base: str = "INR") -> Dict[str, Any]:
    """Return cached rates if fresh, otherwise fetch new ones.
    The returned dict contains:
    {
        "base": "INR",
        "timestamp": 169xxx,
        "rates": {"USD": 0.0123, ...},
    }
    """
    now = time.time()
    if now - _cache["timestamp"] < CACHE_TTL and _cache["base"] == base:
        return {
            "base": _cache["base"],
            "timestamp": _cache["timestamp"],
            "rates": _cache["rates"],
        }
    # refresh
    rates = _fetch_rates(base)
    _cache.update({"timestamp": now, "rates": rates, "base": base})
    return {"base": base, "timestamp": now, "rates": rates}

