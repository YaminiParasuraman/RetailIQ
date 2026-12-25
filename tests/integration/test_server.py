import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient
from backend.app.main import app

def run_tests():
    print("[1/5] Initializing TestClient...", flush=True)
    client = TestClient(app)

    print("[2/5] Testing /api/health...", flush=True)
    res = client.get("/api/health")
    assert res.status_code == 200, f"Health check failed: {res.text}"
    print("  -> Health OK:", res.json(), flush=True)

    print("[3/5] Testing Root endpoint /...", flush=True)
    res = client.get("/")
    assert res.status_code == 200
    print("  -> Root OK:", res.json()["service"], flush=True)

    print("[4/5] Testing Datasets list /api/datasets...", flush=True)
    res = client.get("/api/datasets")
    assert res.status_code == 200
    print(f"  -> Datasets count: {len(res.json())}", flush=True)

    print("[5/5] Testing Sample CSV Upload & Analytics...", flush=True)
    sample_file_path = ROOT_DIR / "data" / "sample_retail_sales.csv"
    assert sample_file_path.exists(), "Sample CSV file missing!"
    
    with open(sample_file_path, "rb") as f:
        res = client.post(
            "/api/datasets/upload", 
            files={"file": ("sample_retail_sales.csv", f, "text/csv")}
        )
    assert res.status_code == 200, f"Upload failed: {res.text}"
    data = res.json()
    print(f"  -> Uploaded successfully! Dataset ID: {data['id']}", flush=True)
    print(f"  -> Rows: {data['row_count']}, Columns: {data['column_count']}", flush=True)
    print(f"  -> Total Revenue: ${data['summary_metrics']['kpis']['total_revenue']:,.2f}", flush=True)
    print(f"  -> Units Sold: {data['summary_metrics']['kpis']['total_units_sold']:,}", flush=True)
    print(f"  -> AOV: ${data['summary_metrics']['kpis']['average_order_value']:,.2f}", flush=True)

    # Test RAG + AI Chat
    print("[Bonus] Testing AI Chat with RAG /api/chat/ask...", flush=True)
    chat_res = client.post("/api/chat/ask", json={
        "dataset_id": data["id"],
        "question": "What are the top best-selling products by revenue?"
    })
    assert chat_res.status_code == 200, f"Chat failed: {chat_res.text}"
    chat_data = chat_res.json()
    print("  -> AI Answer generated successfully!", flush=True)
    print("  -> Sources Grounding:", chat_data.get("sources"), flush=True)
    print("  -> Answer preview:\n" + "-"*40, flush=True)
    print(chat_data["answer"][:300] + "...", flush=True)
    print("-" * 40, flush=True)

    # Test Markdown Report Export
    print("[Bonus] Testing Report Export /api/reports/{id}/export...", flush=True)
    rep_res = client.get(f"/api/reports/{data['id']}/export")
    assert rep_res.status_code == 200
    assert "RetailIQ Executive Sales Analysis Report" in rep_res.text
    print("  -> Report generated successfully!", flush=True)

    print("\n==========================================")
    print(" ALL BACKEND API & RAG TESTS PASSED! 🚀")
    print("==========================================")

if __name__ == "__main__":
    run_tests()
