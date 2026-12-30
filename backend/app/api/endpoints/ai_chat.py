import copy
import json
from backend.app.services.currency_service import get_exchange_rates
import re
import traceback
import uuid
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.dataset import DatasetModel
from backend.app.models.chat_history import ChatMessageModel
from backend.app.schemas.chat import (
    ChatQueryRequest,
    ChatAnswerResponse,
    ChatMessageResponse,
    NewConversationResponse,
    ClearHistoryResponse,
)
from backend.app.ai.rag_service import RagService
from backend.app.ai.llm_client import RetailLLMClient, get_cached_dataframe, format_structured_response
from backend.app.ai.prompts import get_currency_symbol
from backend.app.ai.intent_classifier import IntentClassifier, RoutingDestination, IntentCategory
from backend.app.ai.conversation_context import ConversationContextService

router = APIRouter(prefix="/chat", tags=["ai_chat"])
rag_service = RagService()
llm_client = RetailLLMClient()

@router.post("/ask", response_model=ChatAnswerResponse)
def ask_retail_ai(payload: ChatQueryRequest, db: Session = Depends(get_db)):
    """Ask questions regarding the uploaded retail dataset with intent understanding, RAG & conversation context."""
    user_id = payload.user_id or "default_user"
    conv_id = payload.conversation_id

    try:
        dataset = db.query(DatasetModel).filter(DatasetModel.id == payload.dataset_id).first()
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")

        # Resolve active conversation ID for this user & dataset
        conv_id = ConversationContextService.get_active_conversation_id(
            db=db,
            dataset_id=dataset.id,
            user_id=user_id,
            requested_conv_id=payload.conversation_id
        )

        # Retrieve bounded recent conversation history (strictly scoped by dataset_id & user_id)
        conversation_history = ConversationContextService.get_recent_history(
            db=db,
            dataset_id=dataset.id,
            user_id=user_id,
            conversation_id=conv_id,
            limit=ConversationContextService.MAX_HISTORY_TURNS
        )

        # Load dataframe for entity extraction and calculation engine
        df = get_cached_dataframe(dataset.file_path)

        # 1. Intent Classification & Question Understanding
        intent_result = IntentClassifier.classify(payload.question, df=df)

        # 2. Save User Message
        try:
            user_msg = ChatMessageModel(
                dataset_id=dataset.id,
                user_id=user_id,
                conversation_id=conv_id,
                role="user",
                content=payload.question,
                sources_json="[]"
            )
            db.add(user_msg)
            db.commit()
        except Exception as db_err:
            db.rollback()
            print(f"[RetailIQ] User message persist notice: {db_err}")

        # 3. Handle Ambiguous Questions (Ask for Clarification)
        if intent_result.is_ambiguous:
            clarification_text = intent_result.clarification_prompt
            try:
                assistant_msg = ChatMessageModel(
                    dataset_id=dataset.id,
                    user_id=user_id,
                    conversation_id=conv_id,
                    role="assistant",
                    content=clarification_text,
                    sources_json="[]"
                )
                db.add(assistant_msg)
                db.commit()
            except Exception:
                db.rollback()
            return ChatAnswerResponse(
                answer=clarification_text,
                sources=[],
                suggested_followups=["What is my total revenue?", "Which product is most profitable?", "Show monthly sales"],
                intent=intent_result.intent,
                routing=intent_result.routing_destination,
                conversation_id=conv_id,
                dataset_id=dataset.id
            )

        # 4. Handle Unsupported Questions
        if intent_result.routing_destination == RoutingDestination.UNSUPPORTED.value:
            unsupported_text = (
                "I specialize in retail sales analytics and business intelligence. "
                "That question is outside the scope of retail data analysis. "
                "Feel free to ask about your revenue, profit, products, categories, or trends."
            )
            try:
                assistant_msg = ChatMessageModel(
                    dataset_id=dataset.id,
                    user_id=user_id,
                    conversation_id=conv_id,
                    role="assistant",
                    content=unsupported_text,
                    sources_json="[]"
                )
                db.add(assistant_msg)
                db.commit()
            except Exception:
                db.rollback()
            return ChatAnswerResponse(
                answer=unsupported_text,
                sources=[],
                suggested_followups=["What is my total revenue?", "Which product is most profitable?", "Show category sales"],
                intent=intent_result.intent,
                routing=intent_result.routing_destination,
                conversation_id=conv_id,
                dataset_id=dataset.id
            )

        # 5. Route Contextual Questions to RAG; numerical questions can skip or use minimal context
        context_chunks = []
        raw_metas = []
        if intent_result.routing_destination in [RoutingDestination.RAG.value, RoutingDestination.PYTHON_SQL.value]:
            try:
                context_chunks, raw_metas = rag_service.retrieve_relevant_context(
                    dataset_id=dataset.id,
                    query=payload.question,
                    n_results=4
                )
            except Exception as e:
                print(f"[RetailIQ] RAG retrieval notice: {e}")

        sources = [
            f"{m.get('type', 'document')}: {m.get('category', 'data')}" if isinstance(m, dict) else str(m)
            for m in raw_metas
        ]

        # 6. Call LLM / Retail Intelligence with verified facts & conversation history
        summary_metrics = {}
        if dataset.summary_metrics_json:
            try:
                summary_metrics = json.loads(dataset.summary_metrics_json)
            except Exception:
                pass

        available_cols = []
        if dataset.columns_json:
            try:
                available_cols = [c.get("name") for c in json.loads(dataset.columns_json) if isinstance(c, dict)]
            except Exception:
                pass

        # Smart currency detection: respect requested currency, or auto-detect from column names / filename
        display_currency = payload.display_currency
        if not display_currency or display_currency.upper() == "USD":
            fname_lower = (dataset.filename or "").lower()
            cols_lower = " ".join([c.lower() for c in available_cols])
            if "inr" in fname_lower or "inr" in cols_lower or "rupee" in cols_lower:
                display_currency = "INR"
            elif "eur" in fname_lower or "eur" in cols_lower or "euro" in cols_lower:
                display_currency = "EUR"
            elif "gbp" in fname_lower or "gbp" in cols_lower or "pound" in cols_lower:
                display_currency = "GBP"
            elif "aed" in fname_lower or "aed" in cols_lower:
                display_currency = "AED"
            elif "jpy" in fname_lower or "jpy" in cols_lower:
                display_currency = "JPY"
            else:
                display_currency = display_currency or "USD"

        converted_metrics = copy.deepcopy(summary_metrics)
        source_currency = converted_metrics.get("source_currency", "USD")
        if display_currency and display_currency != source_currency:
            try:
                rates_data = get_exchange_rates(source_currency)
                rate = float(rates_data.get("rates", {}).get(display_currency, 1.0))
                if rate != 1.0:
                    kpis = converted_metrics.get("kpis")
                    if isinstance(kpis, dict):
                        for key in ("total_revenue", "average_order_value"):
                            if key in kpis and isinstance(kpis[key], (int, float)):
                                kpis[key] = kpis[key] * rate
                    for item in converted_metrics.get("top_products") or []:
                        if isinstance(item, dict) and isinstance(item.get("revenue"), (int, float)):
                            item["revenue"] = item["revenue"] * rate
                    for item in converted_metrics.get("category_breakdown") or []:
                        if isinstance(item, dict) and isinstance(item.get("revenue"), (int, float)):
                            item["revenue"] = item["revenue"] * rate
                    for item in converted_metrics.get("revenue_trend") or []:
                        if isinstance(item, dict) and isinstance(item.get("sales"), (int, float)):
                            item["sales"] = item["sales"] * rate
                    for item in converted_metrics.get("payment_or_region_breakdown") or []:
                        if isinstance(item, dict) and isinstance(item.get("value"), (int, float)):
                            item["value"] = item["value"] * rate
            except Exception:
                pass

        dataset_info = {
            "filename": dataset.filename,
            "row_count": dataset.row_count,
            "column_count": dataset.column_count,
            "file_path": dataset.file_path,
            "summary_metrics": converted_metrics,
            "available_columns": available_cols,
            "display_currency": display_currency,
            "source_currency": source_currency,
            "intent_result": intent_result.model_dump()
        }
        answer_text, followups = llm_client.ask(
            question=payload.question,
            context_chunks=context_chunks,
            dataset_info=dataset_info,
            conversation_history=conversation_history
        )

        # 7. Save Assistant Message
        try:
            assistant_msg = ChatMessageModel(
                dataset_id=dataset.id,
                user_id=user_id,
                conversation_id=conv_id,
                role="assistant",
                content=answer_text,
                sources_json=json.dumps(sources)
            )
            db.add(assistant_msg)
            db.commit()
        except Exception as db_err:
            db.rollback()
            print(f"[RetailIQ] Assistant message persist notice: {db_err}")

        safe_conv_id = str(conv_id) if isinstance(conv_id, str) else ("default" if conv_id else None)
        safe_ds_id = int(dataset.id) if hasattr(dataset, "id") and isinstance(dataset.id, int) else None

        return ChatAnswerResponse(
            answer=answer_text,
            sources=sources,
            suggested_followups=followups,
            intent=intent_result.intent,
            routing=intent_result.routing_destination,
            conversation_id=safe_conv_id,
            dataset_id=safe_ds_id
        )

    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        print(f"[RetailIQ Unhandled Error in /chat/ask]: {exc}\n{traceback.format_exc()}")
        display_curr = payload.display_currency or "USD"
        curr_symbol = get_currency_symbol(display_curr)
        clean_err = str(exc)
        # Scrub file paths or sensitive tokens
        clean_err = re.sub(r"[A-Za-z]:\\[^ \n\r\t,]+", "<system_path>", clean_err)

        safe_conv_id = str(conv_id) if isinstance(conv_id, str) else ("default" if conv_id else None)
        safe_ds_id = int(payload.dataset_id) if hasattr(payload, "dataset_id") and isinstance(payload.dataset_id, int) else None

        fallback_answer = format_structured_response(
            direct_answer="I encountered an unexpected issue while analyzing this request against your dataset.",
            key_numbers=[f"Dataset ID: {payload.dataset_id}", "Status: Analysis Fallback"],
            explanation="A calculation step or column parsing operation encountered a format mismatch.",
            insight="Try asking a specific retail question such as 'What are the items in this data?', 'What is our total revenue?', or 'Show category sales'.",
            data_limitation=f"System notice: {clean_err[:120]}"
        )
        return ChatAnswerResponse(
            answer=fallback_answer,
            sources=[],
            suggested_followups=["What are the items in this data?", "What is our total revenue?", "Show category sales"],
            intent="System Error Recovery",
            routing="Fallback",
            conversation_id=safe_conv_id,
            dataset_id=safe_ds_id
        )

@router.get("/history/{dataset_id}", response_model=List[ChatMessageResponse])
def get_chat_history(
    dataset_id: int,
    conversation_id: Optional[str] = None,
    user_id: str = "default_user",
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """Retrieve chat history strictly isolated by dataset_id and user_id."""
    # Ensure limit is integer
    max_limit = 50
    try:
        max_limit = int(limit)
    except (TypeError, ValueError):
        max_limit = 50

    query = (
        db.query(ChatMessageModel)
        .filter(
            ChatMessageModel.dataset_id == dataset_id,
            ChatMessageModel.user_id == user_id
        )
    )
    if conversation_id and str(conversation_id).strip():
        query = query.filter(ChatMessageModel.conversation_id == str(conversation_id).strip())

    messages = query.order_by(ChatMessageModel.id.asc()).limit(max_limit).all()

    result = []
    for m in messages:
        sources = json.loads(m.sources_json) if m.sources_json else []
        result.append(
            ChatMessageResponse(
                id=m.id,
                dataset_id=m.dataset_id,
                user_id=m.user_id or "default_user",
                conversation_id=m.conversation_id or "default",
                role=m.role,
                content=m.content,
                sources=sources,
                created_at=m.created_at
            )
        )
    return result

@router.post("/conversation/new", response_model=NewConversationResponse)
def start_new_conversation(
    dataset_id: int,
    user_id: str = "default_user",
    db: Session = Depends(get_db)
):
    """Start a fresh conversation thread for the currently selected dataset."""
    dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    new_conv_id = f"conv_{dataset_id}_{uuid.uuid4().hex[:8]}"
    return NewConversationResponse(
        conversation_id=new_conv_id,
        dataset_id=dataset.id,
        user_id=user_id,
        message=f"Started new conversation session '{new_conv_id}' for {dataset.filename}."
    )

@router.delete("/history/{dataset_id}", response_model=ClearHistoryResponse)
def clear_chat_history(
    dataset_id: int,
    conversation_id: Optional[str] = None,
    user_id: str = "default_user",
    db: Session = Depends(get_db)
):
    """Clear chat history for a dataset and user without affecting other datasets."""
    query = db.query(ChatMessageModel).filter(
        ChatMessageModel.dataset_id == dataset_id,
        ChatMessageModel.user_id == user_id
    )
    if conversation_id and str(conversation_id).strip():
        query = query.filter(ChatMessageModel.conversation_id == str(conversation_id).strip())

    deleted_count = query.delete(synchronize_session=False)
    db.commit()

    return ClearHistoryResponse(
        success=True,
        deleted_count=deleted_count,
        message=f"Cleared {deleted_count} message(s) from chat history."
    )

