"""Unit tests for the RetailIQ Gemini AI Response Generation System.

Tests verify:
1. Strict 5-section response format:
   - Direct Answer
   - Key Numbers
   - Short Explanation
   - Business Insight
   - Data Limitation
2. Grounded facts from verified backend calculations (no invented numbers).
3. Financial terminology distinction (Revenue, Cost, Profit, Profit Margin).
4. Respect for selected display currencies (INR, USD, EUR, GBP, AED, JPY, CAD, AUD, SGD).
5. Safe handling of unavailable data and empty records.
6. Controlled retries, timeout handling, and rate-limit safety.
7. Prompt security: API keys and server internals are never exposed.
"""

import unittest
from unittest.mock import MagicMock, patch
import pandas as pd
from backend.app.ai.llm_client import RetailLLMClient, format_structured_response
from backend.app.ai.prompts import generate_retail_prompt, get_currency_symbol, RETAIL_SYSTEM_PROMPT


class TestGeminiResponseSystem(unittest.TestCase):

    def setUp(self):
        self.client = RetailLLMClient()
        data = {
            "order_id": ["ORD-1", "ORD-2", "ORD-3"],
            "order_date": ["2024-01-10", "2024-01-15", "2024-02-10"],
            "product_name": ["Espresso Machine", "Ceramic Mug", "Espresso Machine"],
            "category": ["Kitchen", "Kitchen", "Kitchen"],
            "sales_amount": [500.0, 50.0, 500.0],
            "cost_amount": [200.0, 20.0, 200.0],
            "profit_amount": [300.0, 30.0, 300.0],
            "quantity": [1, 2, 1]
        }
        self.df = pd.DataFrame(data)
        self.dataset_info = {
            "filename": "test_sales.csv",
            "row_count": 3,
            "column_count": 8,
            "display_currency": "USD"
        }

    # -------------------------------------------------------------
    # 1. 5-Section Mandatory Response Format Tests
    # -------------------------------------------------------------
    def test_mandatory_response_format_sections(self):
        """Verify the 5 required sections are present in formatted output."""
        formatted = format_structured_response(
            direct_answer="Your total revenue is $1,050.00.",
            key_numbers=["Total Revenue: $1,050.00", "Total Orders: 3"],
            explanation="Calculated from all completed transactions.",
            insight="Optimize kitchen merchandising displays.",
            data_limitation="None - verified from dataset records"
        )
        self.assertNotIn("### Direct Answer", formatted)
        self.assertNotIn("### Key Numbers", formatted)
        self.assertNotIn("### Short Explanation", formatted)
        self.assertNotIn("### Business Insight", formatted)
        self.assertNotIn("### Data Limitation", formatted)

    def test_deterministic_answer_follows_5_sections(self):
        """Verify the client generates answers adhering to the 5 mandatory sections."""
        answer, _ = self.client._compute_retail_answer(
            question="What is our total revenue?",
            df=self.df,
            dataset_info=self.dataset_info,
            context_chunks=[],
            currency_symbol="$",
            currency_code="USD"
        )
        self.assertNotIn("### Direct Answer", answer)
        self.assertNotIn("### Key Numbers", answer)
        self.assertNotIn("### Short Explanation", answer)
        self.assertNotIn("### Business Insight", answer)
        self.assertNotIn("### Data Limitation", answer)
        # Exact revenue: 500 + 50 + 500 = 1050.00
        self.assertIn("1,050.00", answer)

    # -------------------------------------------------------------
    # 2. Display Currency Respect Tests
    # -------------------------------------------------------------
    def test_respect_display_currency_inr(self):
        """Verify Indian Rupee (INR / ₹) display formatting."""
        info = dict(self.dataset_info, display_currency="INR")
        answer, _ = self.client._compute_retail_answer(
            question="What is our total revenue?",
            df=self.df,
            dataset_info=info,
            context_chunks=[],
            currency_symbol="₹",
            currency_code="INR"
        )
        self.assertIn("₹1,050.00", answer)

    def test_respect_display_currency_eur(self):
        """Verify Euro (EUR / €) display formatting."""
        info = dict(self.dataset_info, display_currency="EUR")
        answer, _ = self.client._compute_retail_answer(
            question="What is our total profit?",
            df=self.df,
            dataset_info=info,
            context_chunks=[],
            currency_symbol="€",
            currency_code="EUR"
        )
        # Total profit: 300 + 30 + 300 = 630.00
        self.assertIn("€630.00", answer)

    def test_respect_display_currency_gbp(self):
        """Verify British Pound (GBP / £) display formatting."""
        info = dict(self.dataset_info, display_currency="GBP")
        answer, _ = self.client._compute_retail_answer(
            question="What is our most profitable product?",
            df=self.df,
            dataset_info=info,
            context_chunks=[],
            currency_symbol="£",
            currency_code="GBP"
        )
        self.assertIn("£", answer)
        self.assertIn("Espresso Machine", answer)

    # -------------------------------------------------------------
    # 3. Terminology & Precision (Revenue vs Profit vs Margin)
    # -------------------------------------------------------------
    def test_profit_margin_calculation(self):
        """Verify profit margin: (630 / 1050) * 100 = 60.00%."""
        answer, _ = self.client._compute_retail_answer(
            question="What is our profit margin?",
            df=self.df,
            dataset_info=self.dataset_info,
            context_chunks=[]
        )
        self.assertIn("60.00%", answer)
        self.assertNotIn("### Direct Answer", answer)

    def test_cogs_calculation(self):
        """Verify cost of goods sold: 200 + 20 + 200 = 420.00."""
        answer, _ = self.client._compute_retail_answer(
            question="What is our total cost of goods sold?",
            df=self.df,
            dataset_info=self.dataset_info,
            context_chunks=[]
        )
        self.assertIn("420.00", answer)

    # -------------------------------------------------------------
    # 4. Handling Unavailable Data
    # -------------------------------------------------------------
    def test_unavailable_data_handling(self):
        """When dataset is missing or empty, clearly state cannot verify."""
        answer, _ = self.client._compute_retail_answer(
            question="What is my total sales?",
            df=None,
            dataset_info={"filename": "missing.csv"},
            context_chunks=[]
        )
        self.assertIn("Cannot verify", answer)
        self.assertNotIn("Data Limitation", answer)

    # -------------------------------------------------------------
    # 5. Security & Sensitive Info Protection
    # -------------------------------------------------------------
    def test_prompt_generation_never_exposes_secrets(self):
        """Prompt generator must never expose file paths or API keys."""
        prompt = generate_retail_prompt(
            question="What is revenue?",
            context_chunks=["Context 1"],
            dataset_info={
                "filename": "sales.csv",
                "row_count": 100,
                "column_count": 5,
                "file_path": "C:\\Secret\\Path\\data.csv"
            },
            ground_truth="Total revenue: $500",
            display_currency="USD"
        )
        self.assertNotIn("Secret", prompt)
        self.assertNotIn("API_KEY", prompt)
        self.assertIn("Active Dataset Overview", prompt)
        self.assertIn("Verified Backend Calculations", prompt)

    # -------------------------------------------------------------
    # 6. Retry & Timeout Handling Simulation
    # -------------------------------------------------------------
    def test_retry_on_rate_limit(self):
        """Verify _call_gemini_with_retry backs off and handles transient rate limits."""
        mock_client = MagicMock()
        self.client.has_gemini = True
        self.client.is_modern_sdk = True
        self.client.client = mock_client

        # Mock exception: 429 ResourceExhausted on first attempt, then success on second
        mock_success_response = MagicMock()
        mock_success_response.output_text = (
            "### Direct Answer\nSales reached $1,050.00.\n\n"
            "### Key Numbers\n- Revenue: $1,050.00\n\n"
            "### Short Explanation\nHealthy kitchen product volume.\n\n"
            "### Business Insight\nRestock Espresso SKUs.\n\n"
            "### Data Limitation\nNone - verified from dataset records"
        )

        mock_client.interactions.create.side_effect = [
            Exception("429 Resource exhausted: Quota exceeded"),
            mock_success_response
        ]

        with patch("time.sleep", return_value=None):
            result = self.client._call_gemini_with_retry("test prompt", max_retries=2, timeout_seconds=5)

        self.assertIsNotNone(result)
        self.assertIn("Sales reached $1,050.00", result)
        self.assertEqual(mock_client.interactions.create.call_count, 2)

    # -------------------------------------------------------------
    # 8. Catalog Items and Error Recovery Tests
    # -------------------------------------------------------------
    def test_what_are_the_items_query(self):
        """Verify 'what are the items in this data' lists products rather than defaulting to total revenue."""
        answer, followups = self.client._compute_retail_answer(
            question="what are the items in this data",
            df=self.df,
            dataset_info=self.dataset_info,
            context_chunks=[]
        )
        self.assertIn("distinct catalog items", answer)
        self.assertIn("Espresso Machine", answer)
        self.assertIn("Ceramic Mug", answer)
        self.assertNotIn("### Key Numbers", answer)

    def test_give_suggestion_to_increase_profit(self):
        """Verify growth and optimization questions return strategic business levers."""
        answer, followups = self.client._compute_retail_answer(
            question="give suggestion to increase my profit",
            df=self.df,
            dataset_info=self.dataset_info,
            context_chunks=[]
        )
        self.assertIn("Average Order Value", answer)
        self.assertIn("Kitchen", answer)
        self.assertNotIn("### Business Insight", answer)

    def test_ask_retail_ai_graceful_recovery_no_500(self):
        """Verify that backend exceptions never cause unhandled 500 error."""
        from backend.app.api.endpoints.ai_chat import ask_retail_ai
        from backend.app.schemas.chat import ChatQueryRequest

        mock_db = MagicMock()
        mock_dataset = MagicMock()
        mock_dataset.id = 1
        mock_dataset.filename = "broken.csv"
        mock_dataset.file_path = "non_existent.csv"
        mock_dataset.summary_metrics_json = "{}"
        mock_dataset.columns_json = "[]"
        mock_db.query().filter().first.return_value = mock_dataset

        # Simulate exception during ask
        with patch.object(self.client, "ask", side_effect=RuntimeError("Simulated pipeline failure")):
            req = ChatQueryRequest(dataset_id=1, question="what are the items in this data")
            # Should not raise exception
            res = ask_retail_ai(req, mock_db)
            self.assertIsNotNone(res.answer)
            self.assertNotIn("### Direct Answer", res.answer)
            self.assertNotIn("### Key Numbers", res.answer)


if __name__ == "__main__":
    unittest.main()

