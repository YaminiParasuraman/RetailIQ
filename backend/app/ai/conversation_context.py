"""RetailIQ Conversation Context & Follow-Up Understanding Engine.

Manages conversational memory, coreference resolution, and follow-up query enrichment:
- Bounded turn history window (strictly separated by user_id and dataset_id).
- Follow-up coreference resolution ("it", "that", "second-highest product", "compare them").
- Seamless context switching across datasets.
"""

from typing import List, Dict, Any, Optional, Tuple
import re
import pandas as pd
from sqlalchemy.orm import Session

from backend.app.models.chat_history import ChatMessageModel


class ConversationContextService:
    """Manages chat history window and context-aware follow-up resolution."""

    MAX_HISTORY_TURNS = 8  # 4 user turns + 4 assistant responses (bounded window)

    @classmethod
    def get_active_conversation_id(
        cls,
        db: Session,
        dataset_id: int,
        user_id: str = "default_user",
        requested_conv_id: Optional[str] = None
    ) -> str:
        """Resolve or generate active conversation ID for user and dataset."""
        if requested_conv_id and requested_conv_id.strip():
            return requested_conv_id.strip()

        # Find most recent conversation ID for this user & dataset
        latest_msg = (
            db.query(ChatMessageModel)
            .filter(
                ChatMessageModel.dataset_id == dataset_id,
                ChatMessageModel.user_id == user_id
            )
            .order_by(ChatMessageModel.id.desc())
            .first()
        )
        if latest_msg and getattr(latest_msg, "conversation_id", None) and isinstance(latest_msg.conversation_id, str):
            return latest_msg.conversation_id

        # Generate a standard default conversation id
        import uuid
        return f"conv_{dataset_id}_{uuid.uuid4().hex[:8]}"

    @classmethod
    def get_recent_history(
        cls,
        db: Session,
        dataset_id: int,
        user_id: str = "default_user",
        conversation_id: str = "default",
        limit: int = 8
    ) -> List[Dict[str, str]]:
        """Fetch recent bounded conversation messages in chronological order.
        
        Strictly isolated by user_id, dataset_id, and conversation_id.
        """
        records = (
            db.query(ChatMessageModel)
            .filter(
                ChatMessageModel.dataset_id == dataset_id,
                ChatMessageModel.user_id == user_id,
                ChatMessageModel.conversation_id == conversation_id
            )
            .order_by(ChatMessageModel.id.desc())
            .limit(limit)
            .all()
        )
        # Reverse to chronological order (oldest to newest)
        records.reverse()

        return [
            {"role": r.role, "content": r.content}
            for r in records
        ]

    @classmethod
    def format_history_for_prompt(cls, history: List[Dict[str, str]]) -> str:
        """Format bounded history turns for LLM prompt context."""
        if not history:
            return "No previous conversation turns."

        lines = []
        for turn in history:
            speaker = "User" if turn["role"] == "user" else "Assistant"
            # Keep assistant responses concise in prompt context (first 250 chars)
            content = turn["content"].strip()
            if speaker == "Assistant":
                content = content.replace("### Direct Answer\n", "")
                content = content.split("### Key Numbers")[0].strip()
            lines.append(f"{speaker}: {content}")

        return "\n".join(lines)

    @classmethod
    def resolve_followup(
        cls,
        question: str,
        history: List[Dict[str, str]],
        df: Optional[pd.DataFrame] = None
    ) -> Dict[str, Any]:
        """Detect follow-up intent and resolve coreferences ('it', 'second-highest', etc.).
        
        Returns:
            Dict containing:
            - is_followup: bool
            - resolved_subject: Optional[str] (e.g., 'Coffee 100g')
            - comparison_target: Optional[str] (e.g., 'Apple 1kg')
            - enriched_query: str (synthesized query with resolved nouns)
        """
        q_lower = question.lower().strip()
        result = {
            "is_followup": False,
            "resolved_subject": None,
            "comparison_target": None,
            "enriched_query": question
        }

        if not history or df is None or df.empty:
            return result

        # Detect pronouns and relative reference keywords
        followup_cues = [
            r"\bit\b", r"\bthat\b", r"\bthis product\b", r"\bthat product\b",
            r"\bthe same\b", r"\bthem\b", r"\bboth\b", r"\bsecond-?highest\b",
            r"\bsecond-?best\b", r"\bsecond\b", r"\bcompare (it|them|both)\b",
            r"\bhow about\b", r"\bwhat about\b"
        ]
        has_cue = any(re.search(cue, q_lower) for cue in followup_cues)
        if not has_cue:
            return result

        result["is_followup"] = True

        # 1. Extract candidate entities from the previous assistant turn
        last_assistant_msg = ""
        for turn in reversed(history):
            if turn["role"] == "assistant":
                last_assistant_msg = turn["content"]
                break

        last_user_msg = ""
        for turn in reversed(history):
            if turn["role"] == "user" and turn["content"] != question:
                last_user_msg = turn["content"]
                break

        # Find products in df
        prod_col = None
        for col in df.columns:
            if any(k in str(col).lower() for k in ["product", "item", "sku", "description"]):
                prod_col = col
                break

        all_products = []
        if prod_col:
            all_products = df[prod_col].dropna().astype(str).unique().tolist()

        # Find which product was mentioned in the previous turn
        mentioned_product = None
        for p in all_products:
            if len(p) > 2 and (p.lower() in last_assistant_msg.lower() or p.lower() in last_user_msg.lower()):
                mentioned_product = p
                break

        # If previous question was about top product/best seller, get top product
        from backend.app.services.calculation_engine import RetailCalculationEngine
        engine = RetailCalculationEngine(df)
        prods_by_rev = engine.get_all_products(limit=10)

        if not mentioned_product and prods_by_rev:
            if any(w in last_user_msg.lower() for w in ["highest", "best", "top", "product", "revenue"]):
                mentioned_product = prods_by_rev[0]["product"]

        result["resolved_subject"] = mentioned_product

        # 2. Check for "second highest" / "second best"
        second_highest_prod = None
        if len(prods_by_rev) >= 2:
            second_highest_prod = prods_by_rev[1]["product"]

        if any(w in q_lower for w in ["second-highest", "second highest", "second-best", "second best", "second product"]):
            result["comparison_target"] = second_highest_prod

        # 3. Construct enriched query if comparison is requested
        if any(w in q_lower for w in ["compare", "vs", "versus", "difference"]):
            target_1 = mentioned_product or (prods_by_rev[0]["product"] if prods_by_rev else "Top Product")
            target_2 = result["comparison_target"] or second_highest_prod
            if target_1 and target_2 and target_1 != target_2:
                result["enriched_query"] = f"Compare {target_1} and {target_2}"
                result["resolved_subject"] = target_1
                result["comparison_target"] = target_2

        return result
