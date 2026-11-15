# RetailIQ
RetailIQ is a intelligent analysis platform to track the sales,profit optimization for retailers through interactive visualization and dashboard .

# RetailIQ

AI‑Powered Retail Sales Analyzer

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
npm install          # install dependencies (already done)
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
