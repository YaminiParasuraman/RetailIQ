"""Enhanced Retrieval-Augmented Generation (RAG) Service for RetailIQ.

Provides:
1. Intelligent document preprocessing with structured domain templates.
2. Semantic chunking with configurable chunk size and overlap.
3. Multi-tenant metadata tagging (user_id, dataset_id, doc_type, record_count).
4. Metadata filtering during retrieval (where dataset_id = X, user_id = Y).
5. Similarity threshold enforcement (rejecting unrelated documents with distance > threshold).
6. Hybrid Gemini API & high-dimensional deterministic local embedding.
7. Graceful empty retrieval handling with strict separation of RAG context vs exact numerical SQL/Pandas aggregation.
"""

from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re
from typing import List, Dict, Any, Tuple, Optional, Union
import pandas as pd
import chromadb
from chromadb.config import Settings
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings

from backend.app.core.config import CHROMA_PERSIST_DIR, GEMINI_API_KEY
from backend.app.utils.data_cleaner import standardize_dataframe


class RetailHybridEmbeddingFunction(EmbeddingFunction):
    """High-dimensional retail semantic embedding function.

    Provides deterministic, zero-latency 256-dimensional embeddings with
    subword n-gram hashing and unit-norm cosine projection. Supports optional
    Google Gemini embeddings when online and configured.
    """

    DIMENSIONS = 256

    def name(self) -> str:
        return "RetailHybridEmbeddingFunction"

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or GEMINI_API_KEY
        self.has_gemini = bool(self.api_key and len(self.api_key.strip()) > 15 and not self.api_key.startswith("AQ."))

    def _local_embed(self, text: str) -> List[float]:
        vec = [0.0] * self.DIMENSIONS
        text_clean = text.lower().strip()
        tokens = re.findall(r"\w+", text_clean)

        # Word-level features
        for token in tokens:
            h = int(hashlib.sha256(token.encode("utf-8")).hexdigest(), 16)
            idx = h % self.DIMENSIONS
            vec[idx] += 1.0

            # Subword character trigrams for typo resilience
            if len(token) >= 3:
                for i in range(len(token) - 2):
                    trigram = token[i : i + 3]
                    th = int(hashlib.md5(trigram.encode("utf-8")).hexdigest(), 16)
                    tidx = th % self.DIMENSIONS
                    vec[tidx] += 0.35

        # Sublinear scaling & L2 unit normalization for cosine similarity
        norm_sq = sum(x * x for x in vec)
        norm = math.sqrt(norm_sq)
        if norm > 0:
            return [x / norm for x in vec]
        return vec

    def __call__(self, input: Documents) -> Embeddings:
        # Check if Gemini remote embeddings should be used
        if self.has_gemini:
            try:
                import google.generativeai as genai
                genai.configure(api_key=self.api_key)
                embeddings = []
                for text in input:
                    res = genai.embed_content(
                        model="models/embedding-001",
                        content=text,
                        task_type="retrieval_document"
                    )
                    embeddings.append(res["embedding"])
                return embeddings
            except Exception:
                # Fallback smoothly to deterministic local embeddings
                pass

        return [self._local_embed(doc) for doc in input]


class RagService:
    """Robust RAG pipeline for retail business intelligence."""

    def __init__(self, default_threshold: float = 0.70):
        self.embedding_fn = RetailHybridEmbeddingFunction()
        self.default_threshold = default_threshold

        # Initialize persistent ChromaDB client
        chroma_settings = Settings(
            anonymized_telemetry=False,
            is_persistent=True,
            persist_directory=str(CHROMA_PERSIST_DIR)
        )
        self.client = chromadb.Client(chroma_settings)

    def get_collection_name(self, dataset_id: Union[int, str]) -> str:
        return f"retail_dataset_{dataset_id}"

    # ------------------------------------------------------------------
    # 1. Document Preprocessing & Chunking
    # ------------------------------------------------------------------
    @staticmethod
    def _format_transaction_row(row: pd.Series) -> str:
        """Format a single dataframe row into a readable domain passage."""
        parts = []
        for col, val in row.items():
            if pd.notna(val) and str(val).strip() != "":
                col_name = str(col).replace("_", " ").title()
                val_str = str(val).strip()
                parts.append(f"{col_name}: {val_str}")
        return " | ".join(parts)

    def chunk_dataframe_records(
        self,
        df: pd.DataFrame,
        chunk_size: int = 10,
        overlap: int = 2
    ) -> List[Tuple[str, Dict[str, Any]]]:
        """Split tabular records into semantic chunks with row-level overlap."""
        if df.empty:
            return []

        chunks: List[Tuple[str, Dict[str, Any]]] = []
        step = max(1, chunk_size - overlap)
        total_rows = len(df)

        for start_idx in range(0, total_rows, step):
            end_idx = min(start_idx + chunk_size, total_rows)
            slice_df = df.iloc[start_idx:end_idx]

            formatted_rows = [self._format_transaction_row(row) for _, row in slice_df.iterrows()]
            chunk_text = (
                f"Transaction Records Batch (Rows {start_idx + 1} to {end_idx} of {total_rows}):\n"
                + "\n".join(f"• {r}" for r in formatted_rows)
            )

            metadata = {
                "start_row": start_idx + 1,
                "end_row": end_idx,
                "record_count": len(slice_df),
                "type": "transactions"
            }
            chunks.append((chunk_text, metadata))

            if end_idx >= total_rows:
                break

        return chunks

    # ------------------------------------------------------------------
    # 2. Index Dataset
    # ------------------------------------------------------------------
    def index_dataset(
        self,
        dataset_id: int,
        df: pd.DataFrame,
        metrics: Dict[str, Any],
        user_id: Union[int, str] = 1,
        chunk_size: int = 10,
        overlap: int = 2
    ):
        """Preprocess, chunk, and index dataset documents and metadata into ChromaDB."""
        collection_name = self.get_collection_name(dataset_id)

        # Reset existing collection for idempotent re-indexing
        try:
            self.client.delete_collection(collection_name)
        except Exception:
            pass

        collection = self.client.create_collection(
            name=collection_name,
            embedding_function=self.embedding_fn,
            metadata={"hnsw:space": "cosine", "dataset_id": dataset_id, "user_id": str(user_id)}
        )

        documents: List[str] = []
        metadatas: List[Dict[str, Any]] = []
        ids: List[str] = []

        now_str = datetime.now(timezone.utc).isoformat()

        # Document 1: KPI Overview
        kpis = metrics.get("kpis", {})
        kpi_doc = (
            f"Overall Dataset Performance & Financial Summary:\n"
            f"- Total Revenue: ${kpis.get('total_revenue', 0):,.2f}\n"
            f"- Total Units Sold: {kpis.get('total_units_sold', 0):,}\n"
            f"- Total Orders: {kpis.get('total_orders', 0):,}\n"
            f"- Average Order Value (AOV): ${kpis.get('average_order_value', 0):,.2f}\n"
            f"- Total Products: {kpis.get('total_products', 0)}\n"
            f"- Total Categories: {kpis.get('total_categories', 0)}\n"
            f"- Date Span: {kpis.get('date_range_start', 'N/A')} to {kpis.get('date_range_end', 'N/A')}"
        )
        documents.append(kpi_doc)
        metadatas.append({
            "type": "kpis",
            "dataset_id": dataset_id,
            "user_id": str(user_id),
            "created_at": now_str,
            "category": "summary"
        })
        ids.append(f"doc_{dataset_id}_kpis")

        # Document 2: Product Performance Catalog
        top_prods = metrics.get("top_products", [])
        if top_prods:
            prod_lines = [
                f"{i+1}. Product: {p.get('product')} | Revenue: ${p.get('revenue', 0):,.2f} | Units Sold: {p.get('units', 0)}"
                for i, p in enumerate(top_prods)
            ]
            prod_doc = "Product Performance & Top Sellers Catalog:\n" + "\n".join(prod_lines)
            documents.append(prod_doc)
            metadatas.append({
                "type": "top_products",
                "dataset_id": dataset_id,
                "user_id": str(user_id),
                "created_at": now_str,
                "category": "products"
            })
            ids.append(f"doc_{dataset_id}_products")

        # Document 3: Category Breakdown
        cats = metrics.get("category_breakdown", [])
        if cats:
            cat_lines = [
                f"- Category: {c.get('category')} | Revenue: ${c.get('revenue', 0):,.2f}"
                for c in cats
            ]
            cat_doc = "Category Breakdown & Department Sales Distribution:\n" + "\n".join(cat_lines)
            documents.append(cat_doc)
            metadatas.append({
                "type": "categories",
                "dataset_id": dataset_id,
                "user_id": str(user_id),
                "created_at": now_str,
                "category": "categories"
            })
            ids.append(f"doc_{dataset_id}_categories")

        # Document 4: Revenue Trend & Timeline
        trends = metrics.get("revenue_trend", [])
        if trends:
            trend_lines = [
                f"- Period: {t.get('period')} | Revenue: ${t.get('sales', 0):,.2f}"
                for t in trends
            ]
            trend_doc = "Sales Timeline, Seasonality & Monthly Revenue Trends:\n" + "\n".join(trend_lines)
            documents.append(trend_doc)
            metadatas.append({
                "type": "trends",
                "dataset_id": dataset_id,
                "user_id": str(user_id),
                "created_at": now_str,
                "category": "timeline"
            })
            ids.append(f"doc_{dataset_id}_trends")

        # Document 5+: Structured Transaction Batches with Overlap
        df_clean = standardize_dataframe(df)
        sample_size = min(100, len(df_clean))
        sample_df = df_clean.head(sample_size)
        tx_chunks = self.chunk_dataframe_records(sample_df, chunk_size=chunk_size, overlap=overlap)

        for idx, (chunk_text, chunk_meta) in enumerate(tx_chunks):
            documents.append(chunk_text)
            metadatas.append({
                "type": "transactions",
                "dataset_id": dataset_id,
                "user_id": str(user_id),
                "batch_id": idx + 1,
                "record_count": chunk_meta["record_count"],
                "created_at": now_str,
                "category": "transactions"
            })
            ids.append(f"doc_{dataset_id}_tx_{idx + 1}")

        # Add to ChromaDB
        if documents:
            collection.add(
                documents=documents,
                metadatas=metadatas,
                ids=ids
            )

    # ------------------------------------------------------------------
    # 3. Filtered Semantic Retrieval with Distance Threshold
    # ------------------------------------------------------------------
    def retrieve_relevant_context(
        self,
        dataset_id: int,
        query: str,
        n_results: int = 4,
        user_id: Optional[Union[int, str]] = None,
        doc_type: Optional[str] = None,
        similarity_threshold: Optional[float] = None
    ) -> Tuple[List[str], List[Dict[str, Any]]]:
        """Retrieve relevant context chunks with metadata filtering and similarity thresholding.

        Returns:
            Tuple of (relevant_document_texts, metadata_list).
            If no documents pass the threshold, returns ([], []).
        """
        threshold = similarity_threshold if similarity_threshold is not None else self.default_threshold
        collection_name = self.get_collection_name(dataset_id)

        try:
            collection = self.client.get_collection(
                name=collection_name,
                embedding_function=self.embedding_fn
            )

            # Build metadata filter
            where_conditions = [{"dataset_id": dataset_id}]
            if user_id is not None:
                where_conditions.append({"user_id": str(user_id)})
            if doc_type is not None:
                where_conditions.append({"type": doc_type})

            if len(where_conditions) == 1:
                where_clause = where_conditions[0]
            else:
                where_clause = {"$and": where_conditions}

            results = collection.query(
                query_texts=[query],
                n_results=n_results,
                where=where_clause
            )

            docs = results.get("documents", [[]])[0]
            metas = results.get("metadatas", [[]])[0]
            distances = results.get("distances", [[]])[0] if "distances" in results else []

            relevant_docs: List[str] = []
            relevant_metas: List[Dict[str, Any]] = []

            for i, doc in enumerate(docs):
                dist = distances[i] if i < len(distances) else 0.0
                # Filter out unrelated documents whose distance exceeds threshold
                if dist <= threshold:
                    meta = metas[i] if i < len(metas) else {}
                    meta["similarity_distance"] = round(dist, 4)
                    relevant_docs.append(doc)
                    relevant_metas.append(meta)

            return relevant_docs, relevant_metas

        except Exception as e:
            # Handle empty collection or missing dataset gracefully
            return [], []
