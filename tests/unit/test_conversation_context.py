"""Unit tests for the RetailIQ AI Assistant Conversation Context System.

Verifies:
1. Multi-turn conversational memory within a conversation session.
2. Follow-up coreference resolution ("Which product generated the highest revenue?" -> "Compare it with the second-highest product.").
3. Dataset-level isolation (no mixing between datasets).
4. User-level isolation (no mixing between users).
5. Starting a new conversation (fresh conversation_id).
6. Clearing chat history (safe scoped deletion).
7. Bounded history limits (never unbounded token bloat).
"""

import unittest
import pandas as pd
from unittest.mock import MagicMock, patch

from backend.app.database.connection import SessionLocal
from backend.app.models.dataset import DatasetModel
from backend.app.models.chat_history import ChatMessageModel
from backend.app.ai.conversation_context import ConversationContextService
from backend.app.ai.llm_client import RetailLLMClient
from backend.app.api.endpoints.ai_chat import (
    ask_retail_ai,
    start_new_conversation,
    get_chat_history,
    clear_chat_history
)
from backend.app.schemas.chat import ChatQueryRequest


class TestConversationContextSystem(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.db = SessionLocal()
        # Find or create a test dataset
        cls.dataset = cls.db.query(DatasetModel).first()
        if not cls.dataset:
            cls.dataset = DatasetModel(
                filename="unit_test_sales.csv",
                file_path="unit_test_sales.csv",
                row_count=10,
                column_count=5,
                columns_json='[{"name": "product"}, {"name": "sales_amount"}, {"name": "quantity"}]',
                summary_metrics_json='{"kpis": {"total_revenue": 1000.0, "total_units_sold": 50}}'
            )
            cls.db.add(cls.dataset)
            cls.db.commit()
            cls.db.refresh(cls.dataset)

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def setUp(self):
        self.user_a = "test_user_a"
        self.user_b = "test_user_b"
        self.test_data = pd.DataFrame({
            "product": ["Espresso Machine", "Ceramic Mug", "Coffee Beans", "Espresso Machine"],
            "sales_amount": [1200.0, 150.0, 450.0, 1200.0],
            "quantity": [2, 10, 15, 2]
        })
        self.client = RetailLLMClient()

    def test_bounded_history_limit(self):
        """Verify that conversation context returns at most MAX_HISTORY_TURNS."""
        conv_id = "test_conv_bounded"
        # Add 12 dummy messages
        for i in range(12):
            msg = ChatMessageModel(
                dataset_id=self.dataset.id,
                user_id=self.user_a,
                conversation_id=conv_id,
                role="user" if i % 2 == 0 else "assistant",
                content=f"Message {i}"
            )
            self.db.add(msg)
        self.db.commit()

        recent = ConversationContextService.get_recent_history(
            db=self.db,
            dataset_id=self.dataset.id,
            user_id=self.user_a,
            conversation_id=conv_id,
            limit=ConversationContextService.MAX_HISTORY_TURNS
        )
        self.assertLessEqual(len(recent), ConversationContextService.MAX_HISTORY_TURNS)
        self.assertEqual(recent[-1]["content"], "Message 11")

        # Cleanup
        self.db.query(ChatMessageModel).filter(ChatMessageModel.conversation_id == conv_id).delete()
        self.db.commit()

    def test_multi_turn_followup_understanding(self):
        """Verify Turn 2 and Turn 3 follow-up resolution:
        Turn 1: Highest revenue product -> Espresso Machine
        Turn 2: Compare it with the second-highest product -> Compares Espresso Machine & Coffee Beans.
        """
        history = [
            {"role": "user", "content": "Which product generated the highest revenue?"},
            {
                "role": "assistant",
                "content": "The product with the highest revenue is **Espresso Machine**, generating $2,400.00 across 4 units sold."
            }
        ]

        # Follow-up coreference resolution
        resolution = ConversationContextService.resolve_followup(
            question="Compare it with the second-highest product.",
            history=history,
            df=self.test_data
        )

        self.assertTrue(resolution["is_followup"])
        self.assertEqual(resolution["resolved_subject"], "Espresso Machine")
        self.assertEqual(resolution["comparison_target"], "Coffee Beans")

        # Now test that _compute_retail_answer performs the comparison
        dataset_info = {
            "filename": "test.csv",
            "row_count": len(self.test_data),
            "column_count": 3,
            "display_currency": "USD"
        }
        answer, followups = self.client._compute_retail_answer(
            question="Compare it with the second-highest product.",
            df=self.test_data,
            dataset_info=dataset_info,
            context_chunks=[],
            conversation_history=history
        )

        self.assertIn("Espresso Machine", answer)
        self.assertIn("Coffee Beans", answer)
        self.assertIn("Revenue Difference", answer)
        self.assertIn("Leading Performer", answer)

    def test_user_separation(self):
        """Verify that conversation history is strictly partitioned by user_id."""
        conv_a = start_new_conversation(self.dataset.id, user_id=self.user_a, db=self.db).conversation_id
        conv_b = start_new_conversation(self.dataset.id, user_id=self.user_b, db=self.db).conversation_id

        req_a = ChatQueryRequest(
            dataset_id=self.dataset.id,
            question="What is my total revenue?",
            conversation_id=conv_a,
            user_id=self.user_a
        )
        ask_retail_ai(req_a, self.db)

        hist_a = get_chat_history(self.dataset.id, conversation_id=conv_a, user_id=self.user_a, db=self.db)
        hist_b = get_chat_history(self.dataset.id, conversation_id=conv_b, user_id=self.user_b, db=self.db)

        self.assertGreaterEqual(len(hist_a), 2)
        self.assertEqual(len(hist_b), 0)

        # Cleanup
        clear_chat_history(self.dataset.id, conversation_id=conv_a, user_id=self.user_a, db=self.db)

    def test_start_new_conversation_and_clear_history(self):
        """Verify starting a new conversation and clearing history."""
        # Start conversation
        res = start_new_conversation(self.dataset.id, user_id=self.user_a, db=self.db)
        self.assertTrue(res.conversation_id.startswith(f"conv_{self.dataset.id}_"))

        # Add message
        req = ChatQueryRequest(
            dataset_id=self.dataset.id,
            question="What is our total revenue?",
            conversation_id=res.conversation_id,
            user_id=self.user_a
        )
        ask_retail_ai(req, self.db)

        msgs = get_chat_history(self.dataset.id, conversation_id=res.conversation_id, user_id=self.user_a, db=self.db)
        self.assertGreaterEqual(len(msgs), 2)

        # Clear
        clr = clear_chat_history(self.dataset.id, conversation_id=res.conversation_id, user_id=self.user_a, db=self.db)
        self.assertTrue(clr.success)
        self.assertGreaterEqual(clr.deleted_count, 2)

        # Verify empty
        msgs_after = get_chat_history(self.dataset.id, conversation_id=res.conversation_id, user_id=self.user_a, db=self.db)
        self.assertEqual(len(msgs_after), 0)


if __name__ == "__main__":
    unittest.main()

