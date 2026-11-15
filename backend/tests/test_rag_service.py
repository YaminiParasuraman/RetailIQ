"""Retrieval Evaluation Tests for RetailIQ RAG Service.

Evaluates:
1. Document preprocessing and semantic chunking with overlap.
2. Metadata storage (user_id, dataset_id, doc_type).
3. Metadata filtering (dataset isolation, user isolation, doc_type filtering).
4. Semantic search relevance for retail questions and expected relevant documents.
5. Similarity threshold enforcement (rejecting unrelated queries).
6. Graceful handling of empty retrieval results.
"""

import unittest
import pandas as pd
from backend.services.rag_service import RagService


class TestRagService(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.rag = RagService(default_threshold=0.75)
        cls.dataset_id = 999
        cls.user_id = "test_user_42"

        # Construct sample retail dataframe
        data = {
            "order_id": [f"ORD-{i+1}" for i in range(12)],
            "order_date": ["2024-01-10", "2024-01-12", "2024-01-15", "2024-01-18",
                           "2024-02-01", "2024-02-05", "2024-02-10", "2024-02-14",
                           "2024-03-01", "2024-03-05", "2024-03-10", "2024-03-15"],
            "product_name": ["Noise-Cancelling Headphones", "Espresso Machine", "Ceramic Mug",
                             "Mechanical Keyboard", "USB-C Cable", "Smartphone Stand",
                             "Noise-Cancelling Headphones", "Espresso Machine", "Ceramic Mug",
                             "Wireless Mouse", "Gaming Chair", "Desk Lamp"],
            "category": ["Electronics", "Kitchen", "Kitchen",
                         "Electronics", "Accessories", "Accessories",
                         "Electronics", "Kitchen", "Kitchen",
                         "Accessories", "Furniture", "Furniture"],
            "sales_amount": [250.0, 450.0, 25.0, 120.0, 15.0, 30.0, 250.0, 450.0, 25.0, 60.0, 300.0, 80.0],
            "quantity": [1, 1, 2, 1, 3, 2, 1, 1, 2, 2, 1, 1]
        }
        cls.df = pd.DataFrame(data)

        cls.metrics = {
            "kpis": {
                "total_revenue": 2055.0,
                "total_units_sold": 18,
                "total_orders": 12,
                "average_order_value": 171.25,
                "total_products": 8,
                "total_categories": 4,
                "date_range_start": "2024-01-10",
                "date_range_end": "2024-03-15"
            },
            "top_products": [
                {"product": "Espresso Machine", "revenue": 900.0, "units": 2},
                {"product": "Noise-Cancelling Headphones", "revenue": 500.0, "units": 2},
                {"product": "Gaming Chair", "revenue": 300.0, "units": 1}
            ],
            "category_breakdown": [
                {"category": "Kitchen", "revenue": 950.0},
                {"category": "Electronics", "revenue": 620.0},
                {"category": "Furniture", "revenue": 380.0},
                {"category": "Accessories", "revenue": 105.0}
            ],
            "revenue_trend": [
                {"period": "2024-01", "sales": 845.0},
                {"period": "2024-02", "sales": 745.0},
                {"period": "2024-03", "sales": 465.0}
            ]
        }

        # Index into ChromaDB
        cls.rag.index_dataset(
            dataset_id=cls.dataset_id,
            df=cls.df,
            metrics=cls.metrics,
            user_id=cls.user_id,
            chunk_size=5,
            overlap=2
        )

    # -------------------------------------------------------------
    # 1. Preprocessing and Chunking Tests
    # -------------------------------------------------------------
    def test_chunking_with_overlap(self):
        """Verify tabular records are split with row-level overlap."""
        chunks = self.rag.chunk_dataframe_records(self.df, chunk_size=5, overlap=2)
        self.assertGreater(len(chunks), 1)
        # Check first chunk metadata
        first_chunk_text, first_meta = chunks[0]
        self.assertEqual(first_meta["start_row"], 1)
        self.assertEqual(first_meta["end_row"], 5)
        self.assertEqual(first_meta["record_count"], 5)
        self.assertIn("Noise-Cancelling Headphones", first_chunk_text)

        # Check second chunk starts with overlap (step = 5 - 2 = 3, so start = 4)
        _, second_meta = chunks[1]
        self.assertEqual(second_meta["start_row"], 4)

    # -------------------------------------------------------------
    # 2. Metadata Tagging & Multi-Tenancy Tests
    # -------------------------------------------------------------
    def test_metadata_storage_and_filtering(self):
        """Verify user_id and dataset_id metadata tags enable strict tenant isolation."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="dataset overall performance and revenue",
            user_id=self.user_id
        )
        self.assertGreater(len(docs), 0)
        for m in metas:
            self.assertEqual(m["dataset_id"], self.dataset_id)
            self.assertEqual(m["user_id"], self.user_id)

    def test_cross_tenant_isolation(self):
        """Querying with a different user_id or dataset_id must return 0 documents."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="Espresso Machine sales",
            user_id="different_unauthorized_user"
        )
        self.assertEqual(len(docs), 0)

        docs_diff_ds, _ = self.rag.retrieve_relevant_context(
            dataset_id=88888,  # Non-existent dataset
            query="Espresso Machine sales"
        )
        self.assertEqual(len(docs_diff_ds), 0)

    # -------------------------------------------------------------
    # 3. Semantic Search Relevance Tests (Sample Questions vs Expected Docs)
    # -------------------------------------------------------------
    def test_retrieval_kpi_overview_query(self):
        """Question about overall performance should retrieve the 'kpis' summary document."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="What is the overall performance, total orders, and average order value?"
        )
        self.assertGreater(len(docs), 0)
        types = [m.get("type") for m in metas]
        self.assertIn("kpis", types)
        self.assertTrue(any("Total Revenue" in d for d in docs))

    def test_retrieval_top_products_query(self):
        """Question about best-selling products should retrieve the 'top_products' catalog document."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="Which products are top sellers and generated the most revenue?"
        )
        self.assertGreater(len(docs), 0)
        types = [m.get("type") for m in metas]
        self.assertIn("top_products", types)
        self.assertTrue(any("Espresso Machine" in d for d in docs))

    def test_retrieval_category_breakdown_query(self):
        """Question about category sales should retrieve the 'categories' breakdown document."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="What is the sales breakdown by product category and department?"
        )
        self.assertGreater(len(docs), 0)
        types = [m.get("type") for m in metas]
        self.assertIn("categories", types)
        self.assertTrue(any("Kitchen" in d for d in docs))

    def test_retrieval_trends_query(self):
        """Question about trends and monthly timeline should retrieve the 'trends' document."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="Show monthly timeline and sales revenue trends"
        )
        self.assertGreater(len(docs), 0)
        types = [m.get("type") for m in metas]
        self.assertIn("trends", types)

    # -------------------------------------------------------------
    # 4. Doc Type Filter Test
    # -------------------------------------------------------------
    def test_doc_type_filtering(self):
        """Specifying doc_type='categories' must exclusively return category documents."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="category sales breakdown by department",
            doc_type="categories"
        )
        self.assertGreater(len(docs), 0)
        for m in metas:
            self.assertEqual(m.get("type"), "categories")

    # -------------------------------------------------------------
    # 5. Similarity Threshold & Unrelated Document Prevention
    # -------------------------------------------------------------
    def test_unrelated_query_rejected_by_threshold(self):
        """Completely unrelated text must be rejected by similarity threshold and return empty."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="quantum gravity black hole astrophysics telescope galaxy orbit",
            similarity_threshold=0.35  # Strict distance threshold
        )
        self.assertEqual(len(docs), 0)
        self.assertEqual(len(metas), 0)

    # -------------------------------------------------------------
    # 6. Empty Retrieval Handling
    # -------------------------------------------------------------
    def test_empty_retrieval_handling(self):
        """Non-matching queries return empty tuples cleanly without exceptions."""
        docs, metas = self.rag.retrieve_relevant_context(
            dataset_id=self.dataset_id,
            query="",
            similarity_threshold=0.01  # Impossible distance threshold
        )
        self.assertEqual(docs, [])
        self.assertEqual(metas, [])


if __name__ == "__main__":
    unittest.main()
