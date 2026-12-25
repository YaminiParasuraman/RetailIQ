import unittest
import pandas as pd
from backend.app.services.validation_service import generate_validation_report

class TestValidationService(unittest.TestCase):
    def test_validation_report(self):
        data = {
            "order_id": [1, 2, 2, 4],
            "order_date": ["2021-01-01", "2021-02-30", "2021-02-30", None],
            "price": ["$10.00", "invalid", "invalid", "30"],
            "quantity": [1, 2, 2, -1],
        }
        df = pd.DataFrame(data)
        report = generate_validation_report(df)
        self.assertEqual(report.original_record_count, 4)
        self.assertEqual(report.duplicate_record_count, 1)
        self.assertEqual(report.missing_value_count, 1)
        self.assertTrue(any("invalid date" in a.lower() for a in report.cleaning_actions))
        self.assertTrue(any("invalid numeric" in a.lower() for a in report.cleaning_actions))
        self.assertTrue(any("negative values" in a.lower() for a in report.cleaning_actions))
        self.assertGreaterEqual(report.valid_record_count, 0)

if __name__ == "__main__":
    unittest.main()

