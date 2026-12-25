import sys
import time
import threading
from pathlib import Path
import urllib.request
import json

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(BASE_DIR))

import uvicorn
from backend.app.main import app

class ServerThread(threading.Thread):
    def __init__(self):
        super().__init__()
        config = uvicorn.Config(app, host="127.0.0.1", port=8000, log_level="warning")
        self.server = uvicorn.Server(config)
        self.daemon = True

    def run(self):
        self.server.run()

    def stop(self):
        self.server.should_exit = True

def main():
    print("[1/4] Starting live Uvicorn thread on http://127.0.0.1:8000...", flush=True)
    server = ServerThread()
    server.start()
    time.sleep(2)

    print("[2/4] Testing HTTP GET /api/health...", flush=True)
    req = urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=5)
    data = json.loads(req.read().decode())
    print("  -> HTTP Response:", data, flush=True)
    assert data["status"] == "healthy"

    print("[3/4] Testing HTTP GET /...", flush=True)
    req2 = urllib.request.urlopen("http://127.0.0.1:8000/", timeout=5)
    data2 = json.loads(req2.read().decode())
    print("  -> Service:", data2["service"], flush=True)

    print("[4/4] Testing HTTP GET /api/datasets...", flush=True)
    req3 = urllib.request.urlopen("http://127.0.0.1:8000/api/datasets", timeout=5)
    data3 = json.loads(req3.read().decode())
    print("  -> Datasets list:", data3, flush=True)

    server.stop()
    print("\nALL HTTP ENDPOINTS VERIFIED WORKING VIA LIVE UVICORN! 🎯", flush=True)

if __name__ == "__main__":
    main()

