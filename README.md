# RetailIQ

AI‑Powered Retail Sales Analyzer — an intelligent analysis platform to track sales and optimize profit for retailers through interactive visualizations and dashboards.

## Tools & Technologies

### Frontend
- **React 19** (`react`, `react-dom`) — UI library
- **Vite 8** (`vite`, `@vitejs/plugin-react`) — build tool and dev server
- **Tailwind CSS v4** (`tailwindcss`, `@tailwindcss/vite`) — utility-first styling
- **React Router v7** (`react-router-dom`) — client-side routing
- **Recharts** (`recharts`) — interactive data visualizations and charts
- **Axios** (`axios`) — HTTP client for API communication
- **Lucide React** (`lucide-react`) — icon library
- **Oxlint** (`oxlint`) — JavaScript/React linter

### Backend
- **Python & FastAPI** (`fastapi`, `uvicorn`, `python-multipart`) — REST API framework and ASGI server
- **Pydantic** (`pydantic`) — data validation and schemas
- **SQLAlchemy & SQLite** (`sqlalchemy`) — ORM and local database (`database/retailiq.db`)
- **Pandas, NumPy & OpenPyXL** (`pandas`, `numpy`, `openpyxl`) — CSV/Excel data ingestion and analysis
- **python-dotenv** (`python-dotenv`) — environment variable management

### AI & RAG
- **Google Gemini API** (`google-genai`, `google-generativeai`) — LLM for natural-language retail insights
- **ChromaDB** (`chromadb`) — vector database for retrieval-augmented generation (`storage/vector_db/`)

## Project Structure
```
RetailIQ/
├─ frontend/                  # React + Vite app
│  └─ src/
│     ├─ assets/
│     ├─ components/          # common/, layout/, charts/, ui/
│     ├─ features/            # dashboard/, analytics/, datasets/, ai-chat/, profit-optimizer/, reports/
│     ├─ pages/
│     ├─ routes/
│     ├─ services/
│     └─ styles/
├─ backend/                   # FastAPI modular app
│  └─ app/
│     ├─ api/endpoints/       # datasets.py, ai_chat.py, reports.py, analytics.py, upload.py
│     ├─ core/                # config.py, logging.py
│     ├─ database/            # connection.py (engine, SessionLocal, init_db)
│     ├─ models/              # dataset.py, chat_history.py
│     ├─ schemas/             # Pydantic request/response models
│     ├─ repositories/
│     ├─ services/            # analytics_service.py, calculation_engine.py, validation_service.py, etc.
│     ├─ ai/                  # llm_client.py, intent_classifier.py, prompts.py, conversation_context.py, rag_service.py
│     ├─ utils/               # file_handler.py, data_cleaner.py
│     └─ main.py
├─ database/                  # SQLite database (retailiq.db)
├─ data/                      # samples/, raw/, processed/, exports/
├─ storage/                   # uploads/, generated/, vector_db/, temp/
├─ reports/                   # generated/, samples/
├─ scripts/                   # run.py
├─ tests/                     # unit/, integration/, conftest.py
├─ docs/
├─ deployment/
├─ .env.example
├─ .gitignore
├─ requirements.txt
└─ README.md
```

## Setup Instructions

### Frontend
From the `RetailIQ` root directory:
```powershell
cd frontend
npm install          # install dependencies (required on first setup)
npm run dev          # start dev server (http://localhost:5173)
```

### Backend
From the `RetailIQ` root directory (do **not** `cd backend`):
```powershell
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python scripts/run.py   # start API (http://127.0.0.1:8000)
```

## API Endpoints
- `GET /health` — Service health check
- `POST /api/datasets/upload` — Upload CSV/XLSX dataset, validate, compute KPIs, and index into ChromaDB
- `GET /api/datasets` — List uploaded datasets
- `GET /api/datasets/{dataset_id}` — Get dataset metadata, columns, analytics, and validation report
- `GET /api/datasets/{dataset_id}/preview` — Preview first N rows
- `DELETE /api/datasets/{dataset_id}` — Delete a dataset
- `POST /api/chat/ask` — Ask natural-language questions (intent classification + RAG + deterministic calculation engine)
- `GET /api/chat/history/{dataset_id}` — Retrieve conversation history
- `POST /api/chat/conversation/new` — Start a new conversation
- `DELETE /api/chat/history/{dataset_id}` — Clear conversation history
- `GET /api/reports/{dataset_id}/export` — Export Markdown executive summary report to `reports/generated/`

## Database Structure
- **`datasets`** (`DatasetModel`): `id`, `filename`, `file_path`, `file_size_bytes`, `row_count`, `column_count`, `columns_json`, `summary_metrics_json`, `validation_report_json`, `created_at`, `updated_at`.
- **`chat_messages`** (`ChatMessageModel`): `id`, `dataset_id` (FK → `datasets.id`, `ON DELETE CASCADE`), `user_id`, `conversation_id`, `role`, `content`, `sources_json`, `created_at`.

## AI & RAG Architecture
1. **Intent Classification** (`backend/app/ai/intent_classifier.py`): Classifies queries, detects ambiguity, and routes to `PYTHON_SQL`, `RAG`, or `UNSUPPORTED`.
2. **RAG Service** (`backend/app/ai/rag_service.py`): Chunks dataset summaries/categories/trends, indexes into ChromaDB (`storage/vector_db/`) using `RetailHybridEmbeddingFunction` (256-dim deterministic local embeddings with optional Gemini embeddings), and filters retrieval by `dataset_id`.
3. **LLM Client & Calculation Engine** (`backend/app/ai/llm_client.py`, `backend/app/services/calculation_engine.py`): Grounded 5-section responses using verified Pandas/NumPy calculations and conversation context (`backend/app/ai/conversation_context.py`).

## Data Processing
- **Ingestion** (`backend/app/utils/file_handler.py`): Validates `.csv`, `.xlsx`, `.xls` (max 20 MB) and saves to `storage/uploads/`.
- **Cleaning & Role Detection** (`backend/app/utils/data_cleaner.py`): Detects semantic column roles (`order_id`, `date`, `sales`, `quantity`, `product`, `category`, `region`, `customer`, `profit`, etc.) and standardizes types.

## Testing
```powershell
python -m pytest tests/unit/ -v
```

## Deployment & Environment Variables
Copy `.env.example` to `.env` in the project root and set your values:
```ini
HOST=127.0.0.1
PORT=8000
DATABASE_URL=sqlite:///./database/retailiq.db
GEMINI_API_KEY=your_gemini_api_key_here
VITE_API_URL=http://localhost:8000/api
```
Never commit `.env` or `database/retailiq.db` to version control (excluded via `.gitignore`).
