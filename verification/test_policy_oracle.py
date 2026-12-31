import unittest

from policy_oracle import audit, minimum_repair_cost, repair_is_valid


class OracleTests(unittest.TestCase):
    def test_transient_exposure_remains_blocked(self):
        result = audit([1, 3, 4, 5], [True, False, False], 0)
        self.assertEqual(result.status, "Blocked")
        self.assertEqual(result.exposures, ((1, 2),))
        self.assertEqual(result.visible[-1], (0,))
        self.assertTrue(result.met)

    def test_direct_grants_survive_folder_revocation(self):
        result = audit([6, 3, 4], [True, False, True], 0)
        self.assertEqual(result.visible[-1], (1,))
        self.assertEqual(result.exposures, ((1, 1),))

    def test_reexposure_records_separate_intervals(self):
        result = audit([1, 3, 4, 3], [True, False, False], 0)
        self.assertEqual(result.exposures, ((1, 2), (1, 4)))

    def test_minimum_cost(self):
        self.assertEqual(minimum_repair_cost([1, 3, 4, 5], [True, False, False], 0), 1)
        self.assertEqual(minimum_repair_cost([], [True, False, False], 0), 1)
        self.assertIsNone(minimum_repair_cost([6], [True, False, True], 1))
        self.assertTrue(repair_is_valid([1, 3, 4, 5], [3, 4, 5], [True, False, False], 0, 1))
        self.assertFalse(repair_is_valid([1, 3, 4, 5], [5, 4], [True, False, False], 0, 1))

    def test_invalid_inputs(self):
        for plan, policy, goal in [([99], [True, False, True], 0),
                                   ([True], [True, False, True], 0),
                                   ([0], [True, False, 1], 0),
                                   ([0], [True, False, True], 3),
                                   ([0] * 11, [True, False, True], 0)]:
            with self.subTest(plan=plan, policy=policy, goal=goal):
                with self.assertRaises(ValueError):
                    audit(plan, policy, goal)


if __name__ == "__main__":
    unittest.main()
