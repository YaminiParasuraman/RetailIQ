"""RetailIQ Backend Server Runner.

Launches FastAPI Uvicorn server with optimized reload directories and exclusions
to prevent reload interruptions on Windows.
"""

import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "backend"))

if __name__ == "__main__":
    import uvicorn
    from backend.app.core.config import HOST, PORT, BASE_DIR

    print(f"[RetailIQ] Launching server on http://{HOST}:{PORT} ...")
    uvicorn.run(
        "backend.app.main:app",
        host=HOST,
        port=PORT,
        reload=True,
        reload_dirs=[str(BASE_DIR)],
        reload_excludes=[
            "*.db",
            "*.db-*",
            "*.sqlite*",
            "chroma_data/**",
            "data/**",
            "reports/**",
            "*.log",
            "__pycache__/**",
            "venv/**",
            ".venv/**"
        ]
    )

