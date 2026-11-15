import os
from pathlib import Path
import pandas as pd
from fastapi import UploadFile, HTTPException

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}

def validate_and_save_file(upload_file: UploadFile, dest_dir: Path) -> Path:
    """
    Validate uploaded file size and extension, then save it safely.
    Supports CSV, XLSX, XLS. Max size default 20 MB.
    """
    MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
    ext = Path(upload_file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Allowed formats: CSV, XLSX, XLS."
        )
    # Read content to enforce size limit
    try:
        content = upload_file.file.read()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read uploaded file: {str(e)}")
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"File too large ({len(content) // 1024 // 1024} MB). Maximum allowed size is 20 MB."
        )
    dest_dir.mkdir(parents=True, exist_ok=True)
    file_path = dest_dir / upload_file.filename
    # Resolve name collisions safely
    counter = 1
    base_stem = Path(upload_file.filename).stem
    while file_path.exists():
        file_path = dest_dir / f"{base_stem}_{counter}{ext}"
        counter += 1
    try:
        with open(file_path, "wb") as buffer:
            buffer.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to write file to disk: {str(e)}")
    return file_path

def load_dataframe_from_path(file_path: Path) -> pd.DataFrame:
    """
    Load a CSV or Excel file into a pandas DataFrame.
    """
    ext = file_path.suffix.lower()
    try:
        if ext == ".csv":
            try:
                df = pd.read_csv(file_path, encoding="utf-8")
            except UnicodeDecodeError:
                df = pd.read_csv(file_path, encoding="latin1")
        elif ext in [".xlsx", ".xls"]:
            df = pd.read_excel(file_path)
        else:
            raise ValueError(f"Unsupported extension {ext}")
        return df
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse data file: {str(e)}")
