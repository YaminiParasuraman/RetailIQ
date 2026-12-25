import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))


@pytest.fixture(scope="session")
def client():
    """FastAPI TestClient fixture for integration and endpoint tests."""
    from backend.app.main import app
    with TestClient(app) as test_client:
        yield test_client
