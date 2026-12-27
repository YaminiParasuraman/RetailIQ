import pytest
from fastapi import HTTPException
from backend.app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_password_hashing_and_verification():
    hashed = hash_password("SecurePass123!")
    assert hashed != "SecurePass123!"
    assert verify_password("SecurePass123!", hashed) is True
    assert verify_password("WrongPass", hashed) is False


def test_jwt_token_creation_and_validation():
    token = create_access_token({"sub": "42", "email": "user@retailiq.io", "role": "analyst"})
    claims = decode_access_token(token)
    assert claims["sub"] == "42"
    assert claims["role"] == "analyst"


def test_invalid_or_expired_token_rejected():
    with pytest.raises(HTTPException) as exc:
        decode_access_token("invalid.token.value")
    assert exc.value.status_code == 401
