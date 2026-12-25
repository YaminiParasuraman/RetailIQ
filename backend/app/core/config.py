
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BASE_DIR.parent

# Load environment variables
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BASE_DIR / ".env", override=True)

HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

# Database configuration
db_env = os.getenv("DATABASE_URL", "").strip()

# Always resolve SQLite relative paths to absolute canonical path to avoid working-directory drift
if not db_env or db_env.startswith("sqlite:///.") or db_env == "sqlite:///retailiq.db":
    DATABASE_URL = f"sqlite:///{(PROJECT_ROOT / 'database' / 'retailiq.db').as_posix()}"
else:
    DATABASE_URL = db_env

# Gemini API
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# Project directories
DATA_DIR = PROJECT_ROOT / "storage" / "uploads"
REPORTS_DIR = PROJECT_ROOT / "reports" / "generated"
CHROMA_PERSIST_DIR = PROJECT_ROOT / "storage" / "vector_db"

# Create directories if they don't exist
DATA_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)
CHROMA_PERSIST_DIR.mkdir(parents=True, exist_ok=True)

