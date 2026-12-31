"""TF-IDF 검색 실습. 파이썬 기본 기능만 써서 설치할 것이 없어요.

  python3 rag/practice/tfidf_search.py                      질문 5개로 시험
  python3 rag/practice/tfidf_search.py "OE가 떠요"          직접 질문
  python3 rag/practice/tfidf_search.py --role operator "..."  운영자 문서까지 검색
"""
import argparse
import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

KNOWLEDGE = Path(__file__).with_name("knowledge.json")
TOP_K = 3
MIN_SCORE = 0.10  # 이보다 낮으면 "결과 없음". 아래 질문들의 점수를 보고 정한 실습용 값이에요

# (질문, 역할, 1위로 나와야 하는 문서 ID). None이면 결과가 없어야 해요
TEST_QUESTIONS = [
    ("LG 세탁기에 OE가 떠요", "public", "GCJ-DOC-06#lg-washer-oe"),
    ("산 지 8개월 된 세탁기인데 무료로 고칠 수 있어요?", "public", "GCJ-DOC-07#warranty-period"),
    ("월세 집에 있던 세탁기가 고장 났는데 제가 고쳐야 해요?", "public", "GCJ-DOC-07#rent-option"),
    ("10년 된 냉장고인데 부품이 아직 있을까요?", "public", "GCJ-DOC-07#parts-keep"),
    ("오늘 점심 뭐 먹을까요?", "public", None),
]


def tokenize(text):
    """영어·숫자는 통째로(OE, 4C), 한글은 두 글자씩 잘라요. '세탁기가'와 '세탁기'가 서로 만나게 하려고요."""
    tokens = []
    for word in re.findall(r"[가-힣]+|[a-z0-9]+", unicodedata.normalize("NFC", text).lower()):
        if "가" <= word[0] <= "힣" and len(word) > 1:
            tokens += [word[i:i + 2] for i in range(len(word) - 1)]
        else:
            tokens.append(word)
    return tokens


def load(path=KNOWLEDGE):
    return json.loads(Path(path).read_text(encoding="utf-8"))["documents"]


class TfidfIndex:
    def __init__(self, documents):
        self.documents = documents
        counts = [Counter(tokenize(" ".join([d["title"], *d["tags"], d["content"]]))) for d in documents]
        seen_in = Counter(token for c in counts for token in c)  # 낱말이 나온 문서 수
        # 여러 문서에 흔한 낱말일수록 점수가 작아요
        self.idf = {t: math.log((1 + len(documents)) / (1 + n)) + 1 for t, n in seen_in.items()}
        self.vectors = [self._vector(c) for c in counts]

    def _vector(self, counts):
        # 문서에 없는 낱말도 질문의 길이에는 넣어요. 빼면 우연히 한 낱말만 겹쳐도 점수가 커져요
        unknown = math.log(1 + len(self.documents)) + 1
        weights = {t: (1 + math.log(n)) * self.idf.get(t, unknown) for t, n in counts.items()}
        length = math.sqrt(sum(w * w for w in weights.values())) or 1.0
        return {t: w / length for t, w in weights.items()}

    def search(self, question, top_k=TOP_K, min_score=MIN_SCORE):
        """[(점수, 문서)]를 점수가 높은 순서로 돌려줘요. 맞는 문서가 없으면 빈 목록이에요."""
        query = self._vector(Counter(tokenize(question)))
        scored = [(sum(w * v.get(t, 0.0) for t, w in query.items()), d) for v, d in zip(self.vectors, self.documents)]
        scored = [s for s in scored if s[0] >= min_score]
        return sorted(scored, key=lambda s: (-s[0], s[1]["id"]))[:top_k]


def index_for(role, documents):
    """권한은 검색한 뒤가 아니라 색인을 만들기 전에 걸러요. 그래야 못 볼 문서가 점수에도 영향을 주지 않아요."""
    allowed = {"public": {"public"}, "operator": {"public", "operator"}}[role]
    return TfidfIndex([d for d in documents if d["access"] in allowed])


def show(question, results):
    print(f"\n질문: {question}")
    if not results:
        print("  결과 없음: 자료에서 확인할 수 없어요.")
    for rank, (score, d) in enumerate(results, 1):
        print(f"  {rank}위  점수 {score:.3f}  {d['id']}  {d['title']}")
        print(f"        출처: {', '.join(s.get('url') or s['path'] for s in d['sources'])} (확인일 {d['checkedAt']})")
        for note in d["needsCheck"]:
            print(f"        확인 필요: {note}")


def main():
    parser = argparse.ArgumentParser(description="고칠지도 TF-IDF 검색 실습")
    parser.add_argument("question", nargs="?", help="비워 두면 질문 5개로 시험해요")
    parser.add_argument("--role", choices=["public", "operator"], default="public")
    args = parser.parse_args()
    documents = load()
    if args.question is not None:
        show(args.question, index_for(args.role, documents).search(args.question))
        return 0
    passed = 0
    for question, role, expected in TEST_QUESTIONS:
        results = index_for(role, documents).search(question)
        show(question, results)
        ok = (results[0][1]["id"] if results else None) == expected
        passed += ok
        print(f"  => {'통과' if ok else '실패'} (기대: {expected or '결과 없음'})")
    print(f"\n{len(TEST_QUESTIONS)}개 가운데 {passed}개 통과")
    return 0 if passed == len(TEST_QUESTIONS) else 1


if __name__ == "__main__":
    raise SystemExit(main())
