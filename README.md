# RetailIQ

AI‑Powered Retail Sales Analyzer — an intelligent analysis platform to track sales and optimize profit for retailers through interactive visualizations and dashboards.

## Tools & Technologies

### Frontend
- **React 19** (`react`, `react-dom`) — UI library
- **Vite** (`vite`, `@vitejs/plugin-react`) — build tool and dev server
- **Tailwind CSS v4** (`tailwindcss`, `@tailwindcss/vite`) — utility-first styling
- **React Router** (`react-router-dom`) — client-side routing
- **Recharts** (`recharts`) — interactive data visualizations and charts
- **Axios** (`axios`) — HTTP client for API communication
- **Lucide React** (`lucide-react`) — icon library
- **Oxlint** (`oxlint`) — JavaScript/React linter

### Backend
- **Python & FastAPI** (`fastapi`, `uvicorn`, `python-multipart`) — REST API framework and ASGI server
- **Pydantic** (`pydantic`) — data validation and schemas
- **SQLAlchemy & SQLite** (`sqlalchemy`) — ORM and local database
- **Pandas, NumPy & OpenPyXL** (`pandas`, `numpy`, `openpyxl`) — CSV/Excel data ingestion and analysis
- **python-dotenv** (`python-dotenv`) — environment variable management

### AI & RAG
- **Google Gemini API** (`google-genai`, `google-generativeai`) — LLM for natural-language retail insights
- **LangChain** (`langchain`) — RAG orchestration
- **ChromaDB** (`chromadb`) — vector database for retrieval-augmented generation

## Project Structure
```
RetailIQ/
├─ frontend/          # React Vite app
├─ backend/           # FastAPI app
│  ├─ routes/
│  ├─ services/
│  ├─ models/
│  ├─ schemas/
│  ├─ database/
│  ├─ utils/
│  ├─ ai/
│  ├─ main.py
│  └─ requirements.txt
├─ data/              # Sample datasets
├─ reports/           # Generated analysis reports
├─ .gitignore
└─ README.md
```

## Setup Instructions
### Frontend
```powershell
cd RetailIQ\frontend
npm install          # install dependencies (required on first setup)
npm run dev          # start dev server (http://localhost:5173)
```

### Backend
```powershell
cd RetailIQ\backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload   # start API (http://localhost:8000)
```

The backend provides endpoints to:
- Upload CSV/Excel files (`/upload`)
- Query the uploaded data via a Retrieval‑Augmented Generation (RAG) AI assistant (`/ask`)

Both services communicate over HTTP; CORS is configured to allow the frontend to call the API.

## Environment Variables
Create a `.env` file in `backend/` with the following keys (example values):
```
# FastAPI
HOST=127.0.0.1
PORT=8000

# Gemini / LLM
GEMINI_API_KEY=your_gemini_api_key

# Database
DATABASE_URL=sqlite:///./retailiq.db
```

Replace `your_gemini_api_key` with your actual Gemini API key.

---
*All commands assume you are in the `RetailIQ` root directory.*
