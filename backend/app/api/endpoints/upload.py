from fastapi import APIRouter, File, UploadFile, HTTPException
import shutil
from pathlib import Path

router = APIRouter()

@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Save uploaded CSV or Excel file to the data directory."""
    data_dir = Path(__file__).resolve().parents[2] / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    file_path = data_dir / file.filename
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        await file.close()
    return {"filename": file.filename, "message": "File uploaded successfully"}

