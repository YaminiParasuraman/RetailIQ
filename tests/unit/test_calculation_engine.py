"""Unit tests for Retail Analytics Calculation Engine.

All expected values are manually calculated by hand to guarantee mathematical precision
and verify:
1. Total revenue
2. Total cost
3. Total profit
4. Profit margin
5. Average order value (avoiding double-counting multi-item orders)
6. Total quantity sold (accounting for refunds/returns)
7. Best-selling product
8. Lowest-selling product
9. Most profitable product
10. Least profitable product
11. Category-wise sales
12. Monthly sales
13. Daily sales
14. Customer-wise sales
15. Sales growth (MoM percentage change)
"""

import unittest
import pandas as pd
from backend.app.services.calculation_engine import (
    RetailCalculationEngine,
    calculate_total_revenue,
    calculate_total_cost,
    calculate_total_profit,
    calculate_profit_margin,
    calculate_average_order_value,
    calculate_total_quantity_sold,
    calculate_best_selling_product,
    calculate_lowest_selling_product,
    calculate_most_profitable_product,
    calculate_least_profitable_product,
    calculate_category_wise_sales,
    calculate_monthly_sales,
    calculate_daily_sales,
    calculate_customer_wise_sales,
    calculate_sales_growth,
)


class TestRetailCalculationEngine(unittest.TestCase):

    def setUp(self):
        """Construct a retail dataset with multi-item orders, discounts, refunds, and returns."""
        data = {
            "order_id": ["ORD-101", "ORD-101", "ORD-102", "ORD-103", "ORD-104"],
            "order_date": ["2024-01-10", "2024-01-10", "2024-01-15", "2024-02-05", "2024-02-10"],
            "customer_name": ["Alice", "Alice", "Bob", "Charlie", "Bob"],
            "product_name": ["Laptop", "Mouse", "Laptop", "Keyboard", "Mouse"],
            "category": ["Electronics", "Accessories", "Electronics", "Accessories", "Accessories"],
            "unit_price": ["$1,000.00", "50.00", "1200", "100.00", "50.00"],
            "unit_cost": ["600.00", "20.00", "700.00", "40.00", "20.00"],
            "quantity": [1, 2, 1, 3, -1],  # Row 4 is a return of 1 mouse
            "discount": [100.00, 0.00, 0.00, 20.00, 0.00],
            "sales_amount": [900.00, 100.00, 1200.00, 280.00, -50.00],
            "cost_amount": [600.00, 40.00, 700.00, 120.00, -20.00],
            "profit_amount": [300.00, 60.00, 500.00, 160.00, -30.00],
            "status": ["Completed", "Completed", "Completed", "Completed", "Refund"]
        }
        self.df = pd.DataFrame(data)
        self.engine = RetailCalculationEngine(self.df)

    def test_1_total_revenue(self):
        """Manually calculated: 900 + 100 + 1200 + 280 - 50 = 2430.00"""
        self.assertEqual(self.engine.get_total_revenue(), 2430.00)
        self.assertEqual(calculate_total_revenue(self.df), 2430.00)

    def test_2_total_cost(self):
        """Manually calculated: 600 + 40 + 700 + 120 - 20 = 1440.00"""
        self.assertEqual(self.engine.get_total_cost(), 1440.00)
        self.assertEqual(calculate_total_cost(self.df), 1440.00)

    def test_3_total_profit(self):
        """Manually calculated: 300 + 60 + 500 + 160 - 30 = 990.00"""
        self.assertEqual(self.engine.get_total_profit(), 990.00)
        self.assertEqual(calculate_total_profit(self.df), 990.00)

    def test_4_profit_margin(self):
        """Manually calculated: (990.00 / 2430.00) * 100 = 40.74%"""
        self.assertEqual(self.engine.get_profit_margin(), 40.74)
        self.assertEqual(calculate_profit_margin(self.df), 40.74)

    def test_5_average_order_value_avoids_double_counting(self):
        """Manually calculated:
        Total revenue = 2430.00
        Unique orders: ORD-101, ORD-102, ORD-103, ORD-104 = 4 orders.
        AOV = 2430.00 / 4 = 607.50 (NOT 2430 / 5 = 486.00).
        """
        self.assertEqual(self.engine.get_average_order_value(), 607.50)
        self.assertEqual(calculate_average_order_value(self.df), 607.50)

    def test_6_total_quantity_sold(self):
        """Manually calculated: 1 + 2 + 1 + 3 - 1 = 6 net units"""
        self.assertEqual(self.engine.get_total_quantity_sold(), 6)
        self.assertEqual(calculate_total_quantity_sold(self.df), 6)

    def test_7_best_selling_product(self):
        """Manually calculated:
        Laptop: 900 + 1200 = 2100.00 (qty 2)
        Mouse: 100 - 50 = 50.00 (qty 1)
        Keyboard: 280.00 (qty 3)
        Best selling by revenue: Laptop (2100.00)
        Best selling by quantity: Keyboard (3 units)
        """
        best_by_rev = self.engine.get_best_selling_product(by="revenue")
        self.assertEqual(best_by_rev["product"], "Laptop")
        self.assertEqual(best_by_rev["revenue"], 2100.00)
        self.assertEqual(best_by_rev["quantity"], 2)

        best_by_qty = self.engine.get_best_selling_product(by="quantity")
        self.assertEqual(best_by_qty["product"], "Keyboard")
        self.assertEqual(best_by_qty["quantity"], 3)

    def test_8_lowest_selling_product(self):
        """Manually calculated:
        Mouse: 50.00 (qty 1)
        Lowest selling by revenue: Mouse (50.00)
        """
        lowest = self.engine.get_lowest_selling_product(by="revenue")
        self.assertEqual(lowest["product"], "Mouse")
        self.assertEqual(lowest["revenue"], 50.00)
        self.assertEqual(lowest["quantity"], 1)

    def test_9_most_profitable_product(self):
        """Manually calculated:
        Laptop profit = 300 + 500 = 800.00
        Margin = (800 / 2100) * 100 = 38.10%
        """
        most_prof = self.engine.get_most_profitable_product()
        self.assertEqual(most_prof["product"], "Laptop")
        self.assertEqual(most_prof["profit"], 800.00)
        self.assertEqual(most_prof["profit_margin"], 38.10)

    def test_10_least_profitable_product(self):
        """Manually calculated:
        Mouse profit = 60 - 30 = 30.00
        Margin = (30 / 50) * 100 = 60.00%
        """
        least_prof = self.engine.get_least_profitable_product()
        self.assertEqual(least_prof["product"], "Mouse")
        self.assertEqual(least_prof["profit"], 30.00)
        self.assertEqual(least_prof["profit_margin"], 60.00)

    def test_11_category_wise_sales(self):
        """Manually calculated:
        Electronics: revenue = 2100.00, qty = 2, profit = 800.00
        Accessories: revenue = 50 + 280 = 330.00, qty = 1 + 3 = 4, profit = 30 + 160 = 190.00
        """
        cats = self.engine.get_category_wise_sales()
        self.assertEqual(len(cats), 2)
        # Sorted descending by revenue
        self.assertEqual(cats[0]["category"], "Electronics")
        self.assertEqual(cats[0]["revenue"], 2100.00)
        self.assertEqual(cats[0]["quantity"], 2)
        self.assertEqual(cats[0]["profit"], 800.00)

        self.assertEqual(cats[1]["category"], "Accessories")
        self.assertEqual(cats[1]["revenue"], 330.00)
        self.assertEqual(cats[1]["quantity"], 4)
        self.assertEqual(cats[1]["profit"], 190.00)

    def test_12_monthly_sales(self):
        """Manually calculated:
        2024-01: 900 + 100 + 1200 = 2200.00, 2 orders (ORD-101, ORD-102)
        2024-02: 280 - 50 = 230.00, 2 orders (ORD-103, ORD-104)
        """
        months = self.engine.get_monthly_sales()
        self.assertEqual(len(months), 2)
        self.assertEqual(months[0]["period"], "2024-01")
        self.assertEqual(months[0]["revenue"], 2200.00)
        self.assertEqual(months[0]["orders"], 2)

        self.assertEqual(months[1]["period"], "2024-02")
        self.assertEqual(months[1]["revenue"], 230.00)
        self.assertEqual(months[1]["orders"], 2)

    def test_13_daily_sales(self):
        """Manually calculated:
        2024-01-10: 900 + 100 = 1000.00
        2024-01-15: 1200.00
        2024-02-05: 280.00
        2024-02-10: -50.00
        """
        days = self.engine.get_daily_sales()
        self.assertEqual(len(days), 4)
        self.assertEqual(days[0]["date"], "2024-01-10")
        self.assertEqual(days[0]["revenue"], 1000.00)
        self.assertEqual(days[1]["date"], "2024-01-15")
        self.assertEqual(days[1]["revenue"], 1200.00)
        self.assertEqual(days[2]["date"], "2024-02-05")
        self.assertEqual(days[2]["revenue"], 280.00)
        self.assertEqual(days[3]["date"], "2024-02-10")
        self.assertEqual(days[3]["revenue"], -50.00)

    def test_14_customer_wise_sales(self):
        """Manually calculated:
        Bob: 1200 - 50 = 1150.00 (2 orders)
        Alice: 900 + 100 = 1000.00 (1 order: ORD-101)
        Charlie: 280.00 (1 order)
        """
        custs = self.engine.get_customer_wise_sales()
        self.assertEqual(len(custs), 3)
        self.assertEqual(custs[0]["customer"], "Bob")
        self.assertEqual(custs[0]["total_spend"], 1150.00)
        self.assertEqual(custs[0]["order_count"], 2)

        self.assertEqual(custs[1]["customer"], "Alice")
        self.assertEqual(custs[1]["total_spend"], 1000.00)
        self.assertEqual(custs[1]["order_count"], 1)

        self.assertEqual(custs[2]["customer"], "Charlie")
        self.assertEqual(custs[2]["total_spend"], 280.00)
        self.assertEqual(custs[2]["order_count"], 1)

    def test_15_sales_growth(self):
        """Manually calculated:
        2024-01: revenue = 2200.00, growth = 0.0%
        2024-02: revenue = 230.00, growth = ((230 - 2200) / 2200) * 100 = -89.55%
        """
        growth = self.engine.get_sales_growth(period="monthly")
        self.assertEqual(len(growth), 2)
        self.assertEqual(growth[0]["period"], "2024-01")
        self.assertEqual(growth[0]["growth_percentage"], 0.0)

        self.assertEqual(growth[1]["period"], "2024-02")
        self.assertEqual(growth[1]["growth_percentage"], -89.55)

    def test_missing_values_and_computed_sales_safety(self):
        """Test dataset without sales column (computed from price * qty - discount + tax) with nulls."""
        data_missing = {
            "item": ["Apple", "Banana", "Orange", None],
            "price": ["$2.50", "1.00", None, "5.00"],
            "qty": [4, None, 2, 0],
            "discount": [1.00, 0, None, 0]
        }
        df_missing = pd.DataFrame(data_missing)
        eng = RetailCalculationEngine(df_missing)
        # Apple: (2.50 * 4) - 1.00 = 9.00
        # Banana: 1.00 * 0 = 0.00
        # Orange: 0.00 * 2 = 0.00
        # Row 3: 5.00 * 0 = 0.00
        # Total revenue = 9.00
        self.assertEqual(eng.get_total_revenue(), 9.00)
        self.assertEqual(eng.get_total_quantity_sold(), 6)


if __name__ == "__main__":
    unittest.main()

