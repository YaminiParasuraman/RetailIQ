from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class ChatQueryRequest(BaseModel):
    dataset_id: int
    question: str = Field(..., min_length=2, max_length=1000)
    display_currency: Optional[str] = "USD"
    user_id: Optional[str] = "default_user"
    conversation_id: Optional[str] = None

class ChatMessageResponse(BaseModel):
    id: int
    dataset_id: int
    user_id: str = "default_user"
    conversation_id: str = "default"
    role: str
    content: str
    sources: List[str] = []
    created_at: datetime

    class Config:
        from_attributes = True

class ChatAnswerResponse(BaseModel):
    answer: str
    sources: List[str] = []
    suggested_followups: List[str] = []
    intent: Optional[str] = None
    routing: Optional[str] = None
    conversation_id: Optional[str] = None
    dataset_id: Optional[int] = None
    numerical_results: Optional[Dict[str, Any]] = None
    chart_type: Optional[str] = None
    chart_data: Optional[List[Dict[str, Any]]] = None
    confidence: Optional[str] = None

class NewConversationResponse(BaseModel):
    conversation_id: str
    dataset_id: int
    user_id: str
    message: str

class ClearHistoryResponse(BaseModel):
    success: bool
    deleted_count: int
    message: str

