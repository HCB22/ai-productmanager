"""python3 -m unittest discover -s rag/practice"""
import json
import unittest
from pathlib import Path

import tfidf_search as t

DOCS = t.load()


class TfidfSearchTest(unittest.TestCase):
    def test_five_questions(self):
        self.assertEqual(len(t.TEST_QUESTIONS), 5)
        for question, role, expected in t.TEST_QUESTIONS:
            with self.subTest(question):
                results = t.index_for(role, DOCS).search(question)
                self.assertEqual(results[0][1]["id"] if results else None, expected)

    def test_scores_are_sorted_and_at_most_three(self):
        scores = [s for s, _ in t.index_for("public", DOCS).search("세탁기 고장", min_score=0)]
        self.assertEqual(len(scores), 3)
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertTrue(all(0 <= s <= 1.000001 for s in scores))

    def test_operator_document_is_hidden_from_public(self):
        question = "AI 진단이 계속 실패할 때 확인 순서"
        hidden = "GCJ-DOC-05#ai-fail-steps"
        self.assertNotIn(hidden, [d["id"] for _, d in t.index_for("public", DOCS).search(question, 99, 0)])
        self.assertEqual(t.index_for("operator", DOCS).search(question)[0][1]["id"], hidden)

    def test_empty_question_has_no_result(self):
        for question in ("", "   ", "?!"):
            self.assertEqual(t.index_for("public", DOCS).search(question), [])

    def test_example_matches_the_real_knowledge_base(self):
        real = json.loads((Path(__file__).parent.parent / "knowledge.json").read_text(encoding="utf-8"))
        chunks = {c["id"]: c for c in real["chunks"]}
        for d in DOCS:
            with self.subTest(d["id"]):
                self.assertEqual((d["title"], d["content"], d["access"], d["version"]),
                                 tuple(chunks[d["id"]][k] for k in ("heading", "content", "access", "version")))


if __name__ == "__main__":
    unittest.main()
