import json
from pathlib import Path
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from backend.app.services.currency_service import get_exchange_rates, SUPPORTED_CURRENCIES

router = APIRouter()

PREFS_FILE = Path(__file__).resolve().parents[4] / "database" / "user_currency_preferences.json"


def _load_prefs() -> dict:
    if PREFS_FILE.exists():
        try:
            return json.loads(PREFS_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def _save_prefs(prefs: dict) -> None:
    PREFS_FILE.parent.mkdir(parents=True, exist_ok=True)
    PREFS_FILE.write_text(json.dumps(prefs, indent=2), encoding="utf-8")


class CurrencyPreferenceRequest(BaseModel):
    user_id: str = "default_user"
    currency: str


@router.get("/supported")
def list_supported_currencies():
    """Return the list of supported currency codes."""
    return {"currencies": SUPPORTED_CURRENCIES}


@router.get("/rates")
def fetch_exchange_rates(base: str = Query("USD", min_length=3, max_length=3)):
    """Fetch live or cached exchange rates relative to the given base currency."""
    base_code = base.upper()
    if base_code not in SUPPORTED_CURRENCIES:
        raise HTTPException(status_code=400, detail=f"Unsupported base currency: {base_code}")
    try:
        return get_exchange_rates(base_code)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Exchange rate service unavailable and no cached rates exist: {exc}",
        )


@router.get("/preference")
def get_currency_preference(user_id: str = Query("default_user")):
    """Return the saved display currency preference for a specific user."""
    prefs = _load_prefs()
    return {"user_id": user_id, "currency": prefs.get(user_id)}


@router.put("/preference")
def save_currency_preference(payload: CurrencyPreferenceRequest):
    """Persist the display currency preference for a specific user."""
    code = payload.currency.upper()
    if code not in SUPPORTED_CURRENCIES:
        raise HTTPException(status_code=400, detail=f"Unsupported currency: {code}")
    prefs = _load_prefs()
    prefs[payload.user_id] = code
    _save_prefs(prefs)
    return {"user_id": payload.user_id, "currency": code}
