"""Unit tests for RetailIQ Question Intent Understanding and Routing System.

Tests cover:
1. Intent classification across all 12 categories.
2. User prompt examples (Revenue analysis, Product profit analysis, Date comparison, Category analysis).
3. Entity extraction (products, categories, dates).
4. Required column identification.
5. Ambiguous question detection and clarification prompts.
6. Routing destination (Python/SQL, RAG, Clarification, General AI, Unsupported).
"""

import unittest
import pandas as pd
from backend.app.ai.intent_classifier import (
    IntentClassifier,
    IntentCategory,
    RoutingDestination,
    IntentAnalysisResult
)


class TestIntentClassifier(unittest.TestCase):

    def setUp(self):
        # Mock dataframe with standard retail columns
        data = {
            "order_id": ["ORD-1", "ORD-2"],
            "order_date": ["2024-01-15", "2024-02-10"],
            "product_name": ["Wireless Headphones", "Espresso Machine"],
            "category": ["Electronics", "Appliances"],
            "sales_amount": [150.00, 450.00],
            "profit": [40.00, 120.00],
            "customer_name": ["Alice", "Bob"]
        }
        self.df = pd.DataFrame(data)

    # -------------------------------------------------------------
    # 1. User Prompt Explicit Examples
    # -------------------------------------------------------------
    def test_example_1_revenue_analysis(self):
        """User Example: 'What is my total revenue?' -> Intent: Revenue analysis"""
        result = IntentClassifier.classify("What is my total revenue?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.REVENUE_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertTrue(any("sales" in c or "revenue" in c or "order" in c for c in result.required_columns))

    def test_example_2_product_profit_analysis(self):
        """User Example: 'Which product is most profitable?' -> Intent: Product profit analysis"""
        result = IntentClassifier.classify("Which product is most profitable?", df=self.df)
        self.assertIn("profit", result.intent.lower())
        self.assertIn("product", result.intent.lower())
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertIn("profit", result.required_columns)
        self.assertIn("product_name", result.required_columns)

    def test_example_3_date_comparison(self):
        """User Example: 'Compare January and February sales.' -> Intent: Date comparison"""
        result = IntentClassifier.classify("Compare January and February sales.", df=self.df)
        self.assertIn("comparison", result.intent.lower())
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertIn("January", result.extracted_entities.date_ranges)
        self.assertIn("February", result.extracted_entities.date_ranges)

    def test_example_4_category_analysis(self):
        """User Example: 'Which category performs best?' -> Intent: Category analysis"""
        result = IntentClassifier.classify("Which category performs best?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.CATEGORY_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertIn("category", result.required_columns)

    # -------------------------------------------------------------
    # 2. All 12 Intent Categories Coverage
    # -------------------------------------------------------------
    def test_intent_profit_analysis(self):
        result = IntentClassifier.classify("What is our overall net profit and profit margin?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.PROFIT_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)

    def test_intent_product_analysis(self):
        result = IntentClassifier.classify("What are the best selling products by volume?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.PRODUCT_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)

    def test_intent_customer_analysis(self):
        result = IntentClassifier.classify("Who are our top customers and repeat shoppers?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.CUSTOMER_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertIn("customer_name", result.required_columns)

    def test_intent_date_based_analysis(self):
        result = IntentClassifier.classify("Show me daily sales and monthly breakdowns", df=self.df)
        self.assertEqual(result.intent, IntentCategory.DATE_BASED_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertIn("order_date", result.required_columns)

    def test_intent_trend_analysis(self):
        result = IntentClassifier.classify("Are there any seasonal sales trends or spikes over time?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.TREND_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)

    def test_intent_inventory_analysis(self):
        result = IntentClassifier.classify("What is our current inventory and out of stock risk?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.INVENTORY_ANALYSIS.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)
        self.assertIn("quantity", result.required_columns)

    def test_intent_dataset_information(self):
        result = IntentClassifier.classify("How many rows and columns are in this dataset?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.DATASET_INFORMATION.value)
        self.assertEqual(result.routing_destination, RoutingDestination.PYTHON_SQL.value)

    def test_intent_general_retail_explanation(self):
        result = IntentClassifier.classify("What is FIFO and how does it differ from LIFO?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.GENERAL_RETAIL_EXPLANATION.value)
        self.assertEqual(result.routing_destination, RoutingDestination.GENERAL_AI.value)

    def test_intent_unsupported_questions(self):
        result = IntentClassifier.classify("What is the capital of France and who won the soccer match?", df=self.df)
        self.assertEqual(result.intent, IntentCategory.UNSUPPORTED.value)
        self.assertEqual(result.routing_destination, RoutingDestination.UNSUPPORTED.value)

    # -------------------------------------------------------------
    # 3. Ambiguity Detection & Clarification
    # -------------------------------------------------------------
    def test_ambiguity_detection_vague_pronouns(self):
        result = IntentClassifier.classify("How is it doing?", df=self.df)
        self.assertTrue(result.is_ambiguous)
        self.assertEqual(result.routing_destination, RoutingDestination.CLARIFICATION.value)
        self.assertIsNotNone(result.clarification_prompt)
        self.assertIn("referring to", result.clarification_prompt.lower())

    def test_ambiguity_detection_unspecified_metric(self):
        result = IntentClassifier.classify("Tell me about sales", df=self.df)
        self.assertTrue(result.is_ambiguous)
        self.assertEqual(result.routing_destination, RoutingDestination.CLARIFICATION.value)
        self.assertIn("clarify", result.clarification_prompt.lower())

    # -------------------------------------------------------------
    # 4. Entity Extraction
    # -------------------------------------------------------------
    def test_extract_dataset_entities(self):
        question = "How much revenue did Wireless Headphones generate in Electronics during January?"
        result = IntentClassifier.classify(question, df=self.df)
        self.assertIn("Wireless Headphones", result.extracted_entities.products)
        self.assertIn("Electronics", result.extracted_entities.categories)
        self.assertIn("January", result.extracted_entities.date_ranges)
        self.assertIn("revenue", result.extracted_entities.metrics)


if __name__ == "__main__":
    unittest.main()

